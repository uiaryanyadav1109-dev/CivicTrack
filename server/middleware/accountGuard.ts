import type express from 'express';
import {
  verifyFirebaseIdToken,
  type AuthenticatedRequest,
} from '../authMiddleware';
import { resolveActorRoleFromToken } from '../firestorePublicReader';
import type { AuthorityActorContext } from '../authorityOps';
import { SpatialQueryError } from '../geoSpatial';

export async function requireActiveAccount(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  try {
    const idToken = (req.headers.authorization || '').slice('Bearer '.length).trim();
    const actor = await resolveActorRoleFromToken({
      uid: req.authUser!.uid,
      email: req.authUser!.email ?? undefined,
      emailVerified: req.authUser!.emailVerified,
      idToken,
    });
    if (actor.isActive === false) {
      res.status(403).json({ error: 'Account is deactivated. Contact an administrator.' });
      return;
    }
    next();
  } catch {
    res.status(403).json({ error: 'Unable to verify active account status.' });
  }
}

export async function resolveAuthorityActor(req: AuthenticatedRequest): Promise<{
  actor: AuthorityActorContext;
  idToken: string;
}> {
  const idToken = (req.headers.authorization || '').slice('Bearer '.length).trim();
  const roleInfo = await resolveActorRoleFromToken({
    uid: req.authUser!.uid,
    email: req.authUser!.email ?? undefined,
    emailVerified: req.authUser!.emailVerified,
    idToken,
  });
  return {
    idToken,
    actor: {
      uid: req.authUser!.uid,
      role: roleInfo.role,
      organizationId: roleInfo.organizationId,
      organizationVerified: roleInfo.organizationVerified,
      departmentId: roleInfo.departmentId,
      authorityLevel: roleInfo.authorityLevel,
      isActive: roleInfo.isActive,
    },
  };
}

export async function resolveOptionalAuthorityContext(req: express.Request): Promise<{
  mode: 'public' | 'authority';
  departmentId?: string;
}> {
  if (req.query.mode !== 'authority') {
    return { mode: 'public' };
  }
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new SpatialQueryError(
      'Authority map mode requires a valid Authorization Bearer token.',
      401
    );
  }
  const idToken = header.slice('Bearer '.length).trim();
  const decoded = await verifyFirebaseIdToken(idToken);
  const roleInfo = await resolveActorRoleFromToken({
    uid: decoded.uid,
    email: decoded.email ?? undefined,
    emailVerified: decoded.emailVerified,
    idToken,
  });
  if (roleInfo.role !== 'authority' && roleInfo.role !== 'admin') {
    throw new SpatialQueryError(
      'Authority or Administrator role required for Authority Map Mode.',
      403
    );
  }
  return {
    mode: 'authority',
    departmentId: roleInfo.role === 'authority' ? roleInfo.departmentId : undefined,
  };
}

export async function resolveOptionalAnalyticsActor(req: express.Request) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return undefined;
  }
  const idToken = header.slice('Bearer '.length).trim();
  if (!idToken) return undefined;
  const decoded = await verifyFirebaseIdToken(idToken);
  return resolveActorRoleFromToken({
    uid: decoded.uid,
    email: decoded.email ?? undefined,
    emailVerified: decoded.emailVerified,
    idToken,
  });
}
