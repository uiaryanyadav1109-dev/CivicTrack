import { Router } from 'express';
import { getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { requireAuth, type AuthenticatedRequest } from '../authMiddleware';
import { fetchDocRest, resolveActorRoleFromToken } from '../firestorePublicReader';
import { requireActiveAccount } from '../middleware/accountGuard';
import { authRateLimiter } from '../middleware/rateLimiters';
import { logEvent } from '../services/logger';
import { isValidIndianMobile } from '../../src/utils/indiaGeo';

export function resolveDashboardRouteForRole(role: string, authorityLevel?: string | null): string {
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'authority') {
    if (authorityLevel === 'field_officer') return '/field-officer/dashboard';
    if (authorityLevel === 'department_head') return '/department/dashboard';
    return '/authority/dashboard';
  }
  return '/citizen/dashboard';
}

export function createAuthRouter(): Router {
  const router = Router();

  router.get('/auth/me', authRateLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const idToken = (req.headers.authorization || '').slice('Bearer '.length).trim();
      const actor = await resolveActorRoleFromToken({
        uid: req.authUser!.uid,
        email: req.authUser!.email ?? undefined,
        emailVerified: req.authUser!.emailVerified,
        idToken,
      });
      res.json({
        user: req.authUser,
        role: actor.role,
        departmentId: actor.departmentId,
        organizationId: actor.organizationId ?? null,
        organizationName: actor.organizationName ?? null,
        authorityLevel: actor.authorityLevel,
        isActive: actor.isActive !== false,
        dashboardRoute: resolveDashboardRouteForRole(actor.role, actor.authorityLevel),
      });
    } catch {
      res.json({
        user: req.authUser,
        role: 'citizen',
        isActive: true,
        dashboardRoute: '/citizen/dashboard',
      });
    }
  });

  router.get(
    '/auth/account-status',
    authRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      const uid = req.authUser!.uid;
      const idToken = (req.headers.authorization || '').slice('Bearer '.length).trim();
      try {
        const [actor, settingsDoc] = await Promise.all([
          resolveActorRoleFromToken({
            uid,
            email: req.authUser!.email ?? undefined,
            emailVerified: req.authUser!.emailVerified,
            idToken,
          }),
          fetchDocRest(`users/${encodeURIComponent(uid)}/private/settings`, idToken),
        ]);

        const deletionRequestedAt =
          settingsDoc && typeof settingsDoc.deletionRequestedAt === 'string'
            ? settingsDoc.deletionRequestedAt
            : null;
        const status = deletionRequestedAt
          ? 'deletion_requested'
          : actor.isActive === false
            ? 'deactivated'
            : !req.authUser!.emailVerified
              ? 'unverified'
              : 'active';

        res.json({
          uid,
          status,
          emailVerified: req.authUser!.emailVerified,
          isActive: actor.isActive !== false,
          deletionRequestedAt,
          role: actor.role,
          authorityLevel: actor.authorityLevel ?? null,
          organizationName: actor.organizationName ?? null,
          dashboardRoute: resolveDashboardRouteForRole(actor.role, actor.authorityLevel),
        });
      } catch {
        res.json({
          uid,
          status: req.authUser!.emailVerified ? 'active' : 'unverified',
          emailVerified: req.authUser!.emailVerified,
          isActive: true,
          deletionRequestedAt: null,
          role: 'citizen',
          authorityLevel: null,
          organizationName: null,
          dashboardRoute: '/citizen/dashboard',
        });
      }
    }
  );

  router.post('/auth/registration-check', authRateLimiter, (req, res) => {
    const body =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const acceptedTerms = body.acceptedTerms === true;

    if (fullName.length < 2 || fullName.length > 120) {
      res.status(400).json({ error: 'Full name must be between 2 and 120 characters.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (phone && !isValidIndianMobile(phone)) {
      res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number (+91).' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }
    if (!acceptedTerms) {
      res.status(400).json({ error: 'You must accept the Terms of Service and Privacy Policy.' });
      return;
    }

    // Never allow client-supplied roles during public registration
    res.json({
      valid: true,
      assignedRole: 'citizen',
    });
  });

  router.post('/auth/password-reset-request', authRateLimiter, (req, res) => {
    const body =
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    logEvent('info', 'Password reset requested', { emailDomain: email.split('@')[1] || 'unknown' });
    // Always return a generic, non-enumerating response
    res.json({
      accepted: true,
      message:
        'If an account is registered with that email address, password reset instructions will be sent.',
    });
  });

  router.post(
    '/auth/role-change-request',
    authRateLimiter,
    requireAuth,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const uid = req.authUser!.uid;
      const idToken = (req.headers.authorization || '').slice('Bearer '.length).trim();
      const body =
        req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const requestedRole =
        typeof body.requestedRole === 'string' ? body.requestedRole.trim() : '';
      const justification =
        typeof body.justification === 'string' ? body.justification.trim().slice(0, 500) : '';

      if (
        requestedRole === 'admin' ||
        requestedRole === 'field_officer' ||
        requestedRole === 'department_head'
      ) {
        logEvent('warn', 'Blocked self-service privileged role change attempt', {
          uid,
          requestedRole,
        });
        res.status(403).json({
          error:
            'Privileged roles cannot be self-assigned. Field officers and department heads require an organization invitation; platform administrators are provisioned internally.',
        });
        return;
      }

      if (requestedRole !== 'authority_onboarding') {
        res.status(400).json({ error: 'Invalid role-change request type.' });
        return;
      }

      const actor = await resolveActorRoleFromToken({
        uid,
        email: req.authUser!.email ?? undefined,
        emailVerified: req.authUser!.emailVerified,
        idToken,
      });

      if (actor.role !== 'citizen') {
        res.status(400).json({
          error: `Current role (${actor.role}) is not eligible for citizen-to-authority onboarding request.`,
        });
        return;
      }

      logEvent('info', 'Citizen requested authority onboarding', {
        uid,
        hasJustification: justification.length > 0,
      });

      res.json({
        accepted: true,
        status: 'pending_verification',
        currentRole: actor.role,
        message:
          'Your Authority Onboarding request has been logged. Submit your organization verification details for administrator review before authority access is granted.',
      });
    }
  );

  router.post(
    '/auth/logout',
    authRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      const uid = req.authUser!.uid;
      let revokedRefreshTokens = false;

      const apps = getApps();
      if (apps.length > 0 && process.env.GOOGLE_APPLICATION_CREDENTIALS) {
        try {
          await getAuth(apps[0]).revokeRefreshTokens(uid);
          revokedRefreshTokens = true;
        } catch {
          revokedRefreshTokens = false;
        }
      }

      res.clearCookie('__session', {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
      });

      logEvent('info', 'User signed out via backend logout endpoint', {
        uid,
        revokedRefreshTokens,
      });

      res.json({
        loggedOut: true,
        revokedRefreshTokens,
        clearedAt: new Date().toISOString(),
      });
    }
  );

  return router;
}
