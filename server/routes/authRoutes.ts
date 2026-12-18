import { Router } from 'express';
import { requireAuth, type AuthenticatedRequest } from '../authMiddleware';
import { resolveActorRoleFromToken } from '../firestorePublicReader';
import { authRateLimiter } from '../middleware/rateLimiters';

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
        authorityLevel: actor.authorityLevel,
        isActive: actor.isActive !== false,
      });
    } catch {
      res.json({ user: req.authUser, role: 'citizen', isActive: true });
    }
  });

  return router;
}
