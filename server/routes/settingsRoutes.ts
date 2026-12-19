import { Router } from 'express';
import { getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { requireAuth, type AuthenticatedRequest } from '../authMiddleware';
import {
  fetchCollectionRest,
  fetchDocRest,
  resolveActorRoleFromToken,
} from '../firestorePublicReader';
import { requireActiveAccount } from '../middleware/accountGuard';
import { authRateLimiter } from '../middleware/rateLimiters';
import { logEvent } from '../services/logger';
import {
  buildUserIssuesCsv,
  getConnectedServicesStatus,
  getDefaultUserSettings,
  sanitizeUserSettingsPayload,
} from '../services/settingsService';
import type { UserSessionSummary } from '../../src/types/civic';

function parseJwtClaimsUnsafe(token: string): Record<string, unknown> {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return {};
    const payload = Buffer.from(parts[1], 'base64url').toString('utf8');
    return JSON.parse(payload) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function createSettingsRouter(): Router {
  const router = Router();

  router.get(
    '/settings/me',
    authRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      const uid = req.authUser!.uid;
      const idToken = (req.headers.authorization || '').slice('Bearer '.length).trim();
      const claims = parseJwtClaimsUnsafe(idToken);
      const firebaseMeta = (claims.firebase as Record<string, unknown> | undefined) ?? {};

      const session: UserSessionSummary = {
        uid,
        email: req.authUser!.email,
        emailVerified: req.authUser!.emailVerified,
        signInProvider:
          typeof firebaseMeta.sign_in_provider === 'string'
            ? firebaseMeta.sign_in_provider
            : 'firebase',
        authTime:
          typeof claims.auth_time === 'number'
            ? new Date(claims.auth_time * 1000).toISOString()
            : null,
        tokenIssuedAt:
          typeof claims.iat === 'number' ? new Date(claims.iat * 1000).toISOString() : null,
        tokenExpiresAt:
          typeof claims.exp === 'number' ? new Date(claims.exp * 1000).toISOString() : null,
        userAgent: String(req.headers['user-agent'] || 'Browser Session').slice(0, 180),
      };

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

        const settings = settingsDoc
          ? sanitizeUserSettingsPayload(uid, settingsDoc)
          : getDefaultUserSettings(uid);

        res.json({
          settings,
          source: settingsDoc ? 'firestore' : 'default',
          actor: {
            role: actor.role,
            authorityLevel: actor.authorityLevel ?? null,
            organizationId: actor.organizationId ?? null,
            organizationName: actor.organizationName ?? null,
            departmentId: actor.departmentId ?? null,
            isActive: actor.isActive !== false,
          },
          session,
        });
      } catch {
        res.json({
          settings: getDefaultUserSettings(uid),
          source: 'default',
          actor: {
            role: 'citizen',
            authorityLevel: null,
            organizationId: null,
            organizationName: null,
            departmentId: null,
            isActive: true,
          },
          session,
        });
      }
    }
  );

  router.put(
    '/settings/me',
    authRateLimiter,
    requireAuth,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const uid = req.authUser!.uid;
      const body =
        req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const settings = sanitizeUserSettingsPayload(uid, body);
      logEvent('info', 'User settings validated', { uid, theme: settings.colorTheme, lang: settings.language });
      res.json({ valid: true, settings });
    }
  );

  router.get(
    '/settings/connected-services',
    authRateLimiter,
    requireAuth,
    (_req: AuthenticatedRequest, res) => {
      res.json({
        services: getConnectedServicesStatus(),
        checkedAt: new Date().toISOString(),
      });
    }
  );

  router.get(
    '/settings/export',
    authRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      const uid = req.authUser!.uid;
      const idToken = (req.headers.authorization || '').slice('Bearer '.length).trim();
      const format = req.query.format === 'csv' ? 'csv' : 'json';

      const [profileDoc, privateDoc, settingsDoc, notifPrefsDoc, allIssues] = await Promise.all([
        fetchDocRest(`users/${encodeURIComponent(uid)}`, idToken),
        fetchDocRest(`users/${encodeURIComponent(uid)}/private/info`, idToken),
        fetchDocRest(`users/${encodeURIComponent(uid)}/private/settings`, idToken),
        fetchDocRest(`notification_preferences/${encodeURIComponent(uid)}`, idToken),
        fetchCollectionRest('issues', idToken, 250).catch(() => []),
      ]);

      const myIssues = allIssues.filter((issue) => issue.citizenId === uid);

      if (format === 'csv') {
        const csv = buildUserIssuesCsv(myIssues);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="civictrack-complaints-${uid.slice(0, 8)}.csv"`
        );
        res.send(csv);
        return;
      }

      const payload = {
        exportedAt: new Date().toISOString(),
        uid,
        retentionNotice:
          'CivicTrack retains submitted complaint evidence and municipal audit trails as required for civic accountability.',
        profile: profileDoc ?? null,
        privateInfo: privateDoc ?? null,
        settings: settingsDoc
          ? sanitizeUserSettingsPayload(uid, settingsDoc)
          : getDefaultUserSettings(uid),
        notificationPreferences: notifPrefsDoc ?? null,
        submittedComplaintsCount: myIssues.length,
        submittedComplaints: myIssues,
      };

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="civictrack-personal-data-${uid.slice(0, 8)}.json"`
      );
      res.json(payload);
    }
  );

  router.post(
    '/settings/deletion-request',
    authRateLimiter,
    requireAuth,
    requireActiveAccount,
    (req: AuthenticatedRequest, res) => {
      const uid = req.authUser!.uid;
      const body =
        req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const confirmation = typeof body.confirmation === 'string' ? body.confirmation.trim() : '';
      const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) : '';

      if (confirmation !== 'DELETE MY ACCOUNT') {
        res.status(400).json({
          error: 'Confirmation phrase must match "DELETE MY ACCOUNT" exactly.',
        });
        return;
      }

      const requestedAt = new Date().toISOString();
      logEvent('warn', 'Account deletion request submitted', { uid, requestedAt });
      res.json({
        accepted: true,
        uid,
        requestedAt,
        reason,
        retentionNotice:
          'Your account access will be suspended immediately upon deactivation. Publicly submitted complaint records and official municipal audit logs are retained in anonymized/archived form per civic retention policy.',
      });
    }
  );

  router.post(
    '/settings/revoke-sessions',
    authRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      const uid = req.authUser!.uid;
      const apps = getApps();
      if (apps.length > 0 && process.env.GOOGLE_APPLICATION_CREDENTIALS) {
        try {
          await getAuth(apps[0]).revokeRefreshTokens(uid);
          res.json({
            revoked: true,
            mode: 'firebase_admin_revoked',
            message: 'All other refresh tokens have been revoked.',
          });
          return;
        } catch {
          // Fall through to honest token-verifier notice
        }
      }

      res.json({
        revoked: false,
        mode: 'client_signout_required',
        message:
          'Server-side refresh-token revocation requires Firebase Admin service-account credentials. Signing out on this device clears your local session.',
      });
    }
  );

  return router;
}
