import fs from 'fs';
import { cert, getApps, initializeApp, applicationDefault, type ServiceAccount } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { getConfiguredProjectId } from '../authMiddleware';
import { getDatabaseId } from '../firestorePublicReader';

const ADMIN_WRITE_APP_NAME = 'civictrack-admin-firestore';

let cachedDb: Firestore | null | undefined;

function parseServiceAccountJson(raw: string): ServiceAccount | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = JSON.parse(trimmed) as ServiceAccount;
    if (parsed && typeof parsed === 'object' && 'private_key' in parsed && 'client_email' in parsed) {
      return parsed;
    }
  } catch {
    // Support base64-encoded service account JSON in hosting env vars
    try {
      const decoded = Buffer.from(trimmed, 'base64').toString('utf8');
      const parsed = JSON.parse(decoded) as ServiceAccount;
      if (parsed && typeof parsed === 'object' && 'private_key' in parsed && 'client_email' in parsed) {
        return parsed;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function isAdminFirestoreConfigured(): boolean {
  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()) {
    return Boolean(parseServiceAccountJson(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
  }
  const gac = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  return Boolean(gac && fs.existsSync(gac));
}

export function getAdminFirestore(): Firestore | null {
  if (cachedDb !== undefined) return cachedDb;

  const projectId = getConfiguredProjectId();
  const databaseId = getDatabaseId();
  if (!projectId) {
    cachedDb = null;
    return null;
  }

  const existing = getApps().find((a) => a.name === ADMIN_WRITE_APP_NAME);
  if (existing) {
    cachedDb = getFirestore(existing, databaseId);
    return cachedDb;
  }

  const saRaw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (saRaw?.trim()) {
    const sa = parseServiceAccountJson(saRaw);
    if (!sa) {
      cachedDb = null;
      return null;
    }
    const app = initializeApp({ credential: cert(sa), projectId }, ADMIN_WRITE_APP_NAME);
    cachedDb = getFirestore(app, databaseId);
    return cachedDb;
  }

  const gac = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  if (gac && fs.existsSync(gac)) {
    const app = initializeApp(
      { credential: applicationDefault(), projectId },
      ADMIN_WRITE_APP_NAME
    );
    cachedDb = getFirestore(app, databaseId);
    return cachedDb;
  }

  cachedDb = null;
  return null;
}

export function resetAdminFirestoreCacheForTests(): void {
  cachedDb = undefined;
}

export function getAdminStorageBucket() {
  const bucketName = (process.env.FIREBASE_STORAGE_BUCKET || '').trim();
  if (!bucketName) return null;
  getAdminFirestore();
  const app = getApps().find((a) => a.name === ADMIN_WRITE_APP_NAME);
  if (!app) return null;
  try {
    return getStorage(app).bucket(bucketName);
  } catch {
    return null;
  }
}
