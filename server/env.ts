import fs from 'fs';
import path from 'path';

const PRIVATE_SECRET_PATTERNS = [
  'GEMINI_API_KEY',
  'GENIFFY_API_KEY',
  'SLA_CRON_SECRET',
  'GOOGLE_APPLICATION_CREDENTIALS',
  'RESEND_API_KEY',
  'SENDGRID_API_KEY',
  'FIREBASE_ADMIN',
  'SERVICE_ACCOUNT',
  'PRIVATE_KEY',
  'JWT_SECRET',
  'DATABASE_URL',
  'DB_PASSWORD',
  'CLIENT_SECRET',
];

const PLACEHOLDER_VALUES = new Set([
  '',
  'MY_GEMINI_API_KEY',
  'MY_APP_URL',
  'your-api-key',
  'changeme',
  'replace-me',
]);

export interface EnvValidationReport {
  valid: boolean;
  errors: string[];
  warnings: string[];
  nodeEnv: string;
  firebaseProjectId: string | null;
  geminiConfigured: boolean;
  emailProvider: 'resend' | 'sendgrid' | 'none';
  emailConfigured: boolean;
  allowedOrigins: string[];
}

export function isConfiguredValue(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && !PLACEHOLDER_VALUES.has(trimmed);
}

/**
 * Detects private secret names accidentally prefixed with VITE_ or NEXT_PUBLIC_,
 * which would expose them to browser bundles.
 */
export function detectUnsafeViteSecrets(env: Record<string, string | undefined>): string[] {
  const unsafe: string[] = [];
  for (const [key, val] of Object.entries(env)) {
    if (!key.startsWith('VITE_') && !key.startsWith('NEXT_PUBLIC_')) continue;
    if (!isConfiguredValue(val)) continue;
    const upper = key.toUpperCase();
    if (PRIVATE_SECRET_PATTERNS.some((pattern) => upper.includes(pattern))) {
      unsafe.push(key);
    }
  }
  return unsafe;
}

export function resolveAllowedCorsOrigins(env: Record<string, string | undefined>): string[] {
  const isProd = env.NODE_ENV === 'production';
  const origins = new Set<string>();

  if (!isProd) {
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
  }

  if (isConfiguredValue(env.APP_URL)) {
    try {
      origins.add(new URL(env.APP_URL!.trim()).origin);
    } catch {
      // Captured in validation warnings
    }
  }

  if (isConfiguredValue(env.CORS_ALLOWED_ORIGINS)) {
    for (const entry of env.CORS_ALLOWED_ORIGINS!.split(',')) {
      const trimmed = entry.trim();
      if (!trimmed) continue;
      try {
        origins.add(new URL(trimmed).origin);
      } catch {
        // Ignore malformed entry; logged in warnings
      }
    }
  }

  return Array.from(origins);
}

export function isOriginAllowed(
  origin: string | undefined,
  allowedOrigins: string[],
  nodeEnv: string | undefined
): boolean {
  // Non-browser / same-origin server requests without Origin header are evaluated per endpoint auth.
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;

  // In non-production preview environments, allow explicit localhost origins on alternate Vite ports only
  if (nodeEnv !== 'production') {
    try {
      const parsed = new URL(origin);
      if (
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
        (parsed.protocol === 'http:' || parsed.protocol === 'https:')
      ) {
        return true;
      }
    } catch {
      return false;
    }
  }

  return false;
}

export function readFirebaseProjectIdFromDisk(): string | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: string };
    if (
      raw.projectId &&
      raw.projectId !== 'remixed-project-id' &&
      raw.projectId.trim().length > 0
    ) {
      return raw.projectId.trim();
    }
  } catch {
    return null;
  }
  return null;
}

export function validateServerEnv(
  env: Record<string, string | undefined> = process.env,
  firebaseProjectOverride?: string | null
): EnvValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const nodeEnv = env.NODE_ENV || 'development';

  const unsafeViteKeys = detectUnsafeViteSecrets(env);
  if (unsafeViteKeys.length > 0) {
    errors.push(
      `Refusing startup: sensitive keys must not use client-exposed prefixes (${unsafeViteKeys.join(', ')}).`
    );
  }

  const firebaseProjectId =
    firebaseProjectOverride !== undefined
      ? firebaseProjectOverride
      : readFirebaseProjectIdFromDisk() ||
        (isConfiguredValue(env.FIREBASE_PROJECT_ID) ? env.FIREBASE_PROJECT_ID!.trim() : null);

  if (!firebaseProjectId) {
    const msg =
      'Firebase project ID is missing or still set to a placeholder. Complete Firebase provisioning or set FIREBASE_PROJECT_ID.';
    if (nodeEnv === 'production') {
      errors.push(msg);
    } else {
      warnings.push(msg);
    }
  }

  if (env.APP_URL && env.APP_URL !== 'MY_APP_URL') {
    try {
      const parsed = new URL(env.APP_URL.trim());
      if (nodeEnv === 'production' && parsed.protocol !== 'https:') {
        warnings.push('APP_URL in production should use HTTPS.');
      }
    } catch {
      errors.push('APP_URL is not a valid URL.');
    }
  } else if (nodeEnv === 'production') {
    warnings.push('APP_URL is not set; explicit CORS origin allowlist only permits CORS_ALLOWED_ORIGINS.');
  }

  if (isConfiguredValue(env.CORS_ALLOWED_ORIGINS)) {
    for (const entry of env.CORS_ALLOWED_ORIGINS!.split(',')) {
      const trimmed = entry.trim();
      if (!trimmed) continue;
      if (trimmed === '*') {
        errors.push('CORS_ALLOWED_ORIGINS must not contain wildcard "*".');
        continue;
      }
      try {
        new URL(trimmed);
      } catch {
        errors.push(`Invalid origin in CORS_ALLOWED_ORIGINS: ${trimmed}`);
      }
    }
  }

  const geminiConfigured = isConfiguredValue(env.GEMINI_API_KEY);
  if (!geminiConfigured) {
    warnings.push(
      'GEMINI_API_KEY is not configured; AI triage and insights endpoints will return 503 until configured.'
    );
  }

  const rawProvider = (env.EMAIL_PROVIDER || '').trim().toLowerCase();
  let emailProvider: 'resend' | 'sendgrid' | 'none' = 'none';
  if (rawProvider === 'resend' || rawProvider === 'sendgrid') {
    emailProvider = rawProvider;
  } else if (rawProvider.length > 0) {
    warnings.push(`Unsupported EMAIL_PROVIDER value "${rawProvider}". Supported: resend, sendgrid.`);
  }

  const emailFromConfigured = isConfiguredValue(env.EMAIL_FROM);
  const resendConfigured = isConfiguredValue(env.RESEND_API_KEY);
  const sendgridConfigured = isConfiguredValue(env.SENDGRID_API_KEY);
  const emailConfigured =
    (emailProvider === 'resend' && resendConfigured && emailFromConfigured) ||
    (emailProvider === 'sendgrid' && sendgridConfigured && emailFromConfigured);

  if (emailProvider !== 'none' && !emailConfigured) {
    warnings.push(
      `EMAIL_PROVIDER is "${emailProvider}" but required sender address or API key is missing.`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    nodeEnv,
    firebaseProjectId,
    geminiConfigured,
    emailProvider,
    emailConfigured,
    allowedOrigins: resolveAllowedCorsOrigins(env),
  };
}

export function getSafeEnvDiagnostics(report: EnvValidationReport) {
  return {
    nodeEnv: report.nodeEnv,
    firebaseConfigured: Boolean(report.firebaseProjectId),
    geminiConfigured: report.geminiConfigured,
    emailProvider: report.emailProvider,
    emailConfigured: report.emailConfigured,
    allowedOriginCount: report.allowedOrigins.length,
  };
}
