import fs from 'fs';
import path from 'path';
import type { Request, Response, NextFunction } from 'express';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

interface FirebaseAppletConfig {
  projectId: string;
}

function loadProjectId(): string {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const content = fs.readFileSync(configPath, 'utf-8').trim();
      if (content) {
        const raw = JSON.parse(content) as FirebaseAppletConfig;
        if (raw.projectId && raw.projectId !== 'remixed-project-id') {
          return raw.projectId;
        }
      }
    }
  } catch {
    // Fall back to environment configuration when config file is empty or unreadable
  }
  return process.env.FIREBASE_PROJECT_ID || '';
}

const projectId = loadProjectId();

// Verifying Firebase ID tokens requires only projectId (no IAM roles needed).
const adminApp = projectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId })
  : null;

export interface AuthenticatedUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedUser;
}

export class AuthTokenError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = 'AuthTokenError';
    this.statusCode = statusCode;
  }
}

export async function verifyFirebaseIdToken(token: string): Promise<AuthenticatedUser> {
  if (!adminApp) {
    throw new AuthTokenError(
      'Firebase project configuration is missing. Complete Firebase setup before calling protected endpoints.',
      503
    );
  }
  const trimmed = token.trim();
  if (!trimmed) {
    throw new AuthTokenError('Empty Authorization Bearer token.', 401);
  }
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(trimmed);
    return {
      uid: decoded.uid,
      email: decoded.email ?? null,
      emailVerified: Boolean(decoded.email_verified),
      name: typeof decoded.name === 'string' ? decoded.name : null,
    };
  } catch {
    throw new AuthTokenError('Invalid or expired authentication token.', 401);
  }
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!adminApp) {
    res.status(503).json({
      error: 'Firebase project configuration is missing. Complete Firebase setup before calling protected endpoints.',
    });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Empty Authorization Bearer token.' });
    return;
  }

  try {
    req.authUser = await verifyFirebaseIdToken(token);
    next();
  } catch (error) {
    const status = error instanceof AuthTokenError ? error.statusCode : 401;
    res.status(status).json({
      error: error instanceof Error ? error.message : 'Invalid or expired authentication token.',
    });
  }
}

export function requireVerifiedEmail(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!req.authUser.emailVerified) {
    res.status(403).json({
      error: 'Email verification required before performing this action.',
    });
    return;
  }
  next();
}

export function getConfiguredProjectId(): string {
  return projectId;
}
