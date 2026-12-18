export type AllowedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export interface ImageValidationResult {
  valid: boolean;
  detectedMime?: AllowedImageMime;
  extension?: 'jpg' | 'png' | 'webp';
  error?: string;
}

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const FORBIDDEN_DECLARED_MIMES = new Set([
  'image/svg+xml',
  'text/html',
  'application/xhtml+xml',
  'application/javascript',
  'text/javascript',
  'application/x-msdownload',
  'application/x-sh',
  'application/pdf',
]);

/**
 * Verifies real binary magic bytes rather than trusting client-supplied file extensions or headers,
 * and rejects SVG/script/executable payloads.
 */
export function validateImageBuffer(
  buffer: Buffer,
  declaredMime?: string
): ImageValidationResult {
  if (!buffer || buffer.length === 0) {
    return { valid: false, error: 'Uploaded file is empty.' };
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return { valid: false, error: 'Image exceeds the 5 MB maximum upload size.' };
  }
  if (buffer.length < 12) {
    return { valid: false, error: 'File is too small to be a valid image.' };
  }

  const normalizedMime = declaredMime?.toLowerCase().split(';')[0].trim();
  if (normalizedMime && FORBIDDEN_DECLARED_MIMES.has(normalizedMime)) {
    return {
      valid: false,
      error: `Forbidden file type (${normalizedMime}). Only JPEG, PNG, and WebP photographs are allowed.`,
    };
  }

  // Reject text/script/executable headers early (SVG, HTML, PHP, shell scripts, Windows PE, ELF)
  const headText = buffer.subarray(0, 64).toString('utf8').trimStart().toLowerCase();
  if (
    headText.startsWith('<svg') ||
    headText.startsWith('<?xml') ||
    headText.startsWith('<!doctype') ||
    headText.startsWith('<html') ||
    headText.startsWith('<script') ||
    headText.startsWith('<?php') ||
    headText.startsWith('#!') ||
    (buffer[0] === 0x4d && buffer[1] === 0x5a) || // MZ executable
    (buffer[0] === 0x7f && buffer[1] === 0x45 && buffer[2] === 0x4c && buffer[3] === 0x46) // ELF
  ) {
    return {
      valid: false,
      error: 'Executable, markup, or SVG payloads are strictly prohibited.',
    };
  }

  let detectedMime: AllowedImageMime | undefined;
  let extension: 'jpg' | 'png' | 'webp' | undefined;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    detectedMime = 'image/jpeg';
    extension = 'jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  else if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    detectedMime = 'image/png';
    extension = 'png';
  }
  // WebP: RIFF....WEBP
  else if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    detectedMime = 'image/webp';
    extension = 'webp';
  }

  if (!detectedMime || !extension) {
    return {
      valid: false,
      error: 'Unsupported file format. Only valid JPEG, PNG, and WebP images are permitted.',
    };
  }

  if (
    normalizedMime &&
    normalizedMime !== 'application/octet-stream' &&
    normalizedMime !== detectedMime &&
    !(normalizedMime === 'image/jpg' && detectedMime === 'image/jpeg')
  ) {
    return {
      valid: false,
      error: `MIME mismatch: file header indicates ${detectedMime} but ${normalizedMime} was declared.`,
    };
  }

  return { valid: true, detectedMime, extension };
}

/**
 * Strips control characters and normalizes whitespace safely.
 */
export function sanitizePlainText(input: unknown, maxLength = 2000): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function isValidFirestoreDocId(id: unknown): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

export function isSafeUploadFilename(filename: string): boolean {
  return /^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(filename);
}

export function getMimeForSafeFilename(filename: string): AllowedImageMime | null {
  if (!isSafeUploadFilename(filename)) return null;
  if (filename.endsWith('.jpg')) return 'image/jpeg';
  if (filename.endsWith('.png')) return 'image/png';
  if (filename.endsWith('.webp')) return 'image/webp';
  return null;
}

export function isSafeMediaUrl(url: unknown): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 512) return false;
  if (/^\/api\/uploads\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(trimmed)) return true;
  if (/^\/src\/assets\/images\/[a-zA-Z0-9_.-]+\.(jpg|jpeg|png|webp)$/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    return !parsed.pathname.toLowerCase().endsWith('.svg');
  } catch {
    return false;
  }
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SENSITIVE_KEY_PATTERN = /(authorization|token|apikey|api_key|secret|password|email|phone|cookie|bearer)/i;
const SECRET_VALUE_REGEX =
  /(Bearer\s+[A-Za-z0-9\-._~+/]+=*|AIza[0-9A-Za-z\-_]{20,}|sk-[A-Za-z0-9\-_]{16,}|SG\.[A-Za-z0-9\-_.]{16,}|re_[A-Za-z0-9\-_]{16,})/gi;

export function redactSensitiveText(input: string): string {
  return input
    .replace(SECRET_VALUE_REGEX, '[REDACTED_SECRET]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]');
}

export function redactSensitiveData(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[TRUNCATED]';
  if (typeof value === 'string') return redactSensitiveText(value);
  if (Array.isArray(value)) return value.map((v) => redactSensitiveData(v, depth + 1));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactSensitiveData(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export function sanitizeInternalErrorMessage(error: unknown, fallback: string, nodeEnv?: string): string {
  if (nodeEnv === 'production') {
    return fallback;
  }
  const msg = error instanceof Error ? error.message : fallback;
  return redactSensitiveText(msg).slice(0, 300);
}

export function buildOpenApiSpec(serverUrl: string) {
  return {
    openapi: '3.1.0',
    info: {
      title: 'CivicTrack API',
      version: '1.0.0',
      description:
        'CivicTrack hybrid backend API providing Firebase ID token verification, secure image upload validation, and Gemini-powered civic issue triage & insight generation. Persistent entity CRUD and RBAC are enforced via Cloud Firestore and hardened firestore.rules.',
    },
    servers: [{ url: serverUrl || 'http://localhost:3000' }],
    components: {
      securitySchemes: {
        FirebaseBearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Firebase Authentication ID token obtained via getIdToken().',
        },
      },
    },
    paths: {
      '/api/health': {
        get: {
          summary: 'Service health and integration status (non-secret booleans only)',
          responses: {
            '200': { description: 'Backend operational status' },
          },
        },
      },
      '/api/auth/me': {
        get: {
          summary: 'Verify Firebase ID token and return authenticated claims',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Authenticated user claims' },
            '401': { description: 'Missing or invalid Bearer token' },
          },
        },
      },
      '/api/uploads/image': {
        post: {
          summary: 'Validate and store civic issue or resolution photograph (JPEG/PNG/WebP, max 5MB, verified active users only)',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '201': { description: 'Validated image stored and URL returned' },
            '400': { description: 'Invalid image signature or oversized file' },
            '401': { description: 'Unauthorized' },
            '403': { description: 'Email verification or active account required' },
          },
        },
      },
      '/api/map/issues': {
        get: {
          summary: 'Query public or authority-scoped civic issues with spatial and status filters',
          responses: {
            '200': { description: 'Paginated spatial issue list and heatmap density points' },
            '400': { description: 'Invalid geographic parameters' },
          },
        },
      },
      '/api/map/issues/bounds': {
        get: {
          summary: 'Query civic issues within map viewport north/south/east/west bounds',
          responses: {
            '200': { description: 'Viewport-bounded issues and pagination metadata' },
          },
        },
      },
      '/api/map/issues/nearby': {
        get: {
          summary: 'Query civic issues within a radius (km) around lat/lng coordinates',
          responses: {
            '200': { description: 'Radius-filtered civic issues' },
          },
        },
      },
      '/api/map/areas/summary': {
        get: {
          summary: 'Area-wise civic density, resolution rates, and reporting-bias disclaimer',
          responses: {
            '200': { description: 'Area analytics summary' },
          },
        },
      },
      '/api/map/heatmap': {
        get: {
          summary: 'Weighted spatial density grid points for map heatmap visualization',
          responses: {
            '200': { description: 'Heatmap cells' },
          },
        },
      },
      '/api/map/geocode': {
        get: {
          summary: 'Cached, rate-limited OpenStreetMap Nominatim forward address geocoding proxy',
          responses: {
            '200': { description: 'Matching address coordinates' },
          },
        },
      },
      '/api/map/reverse': {
        get: {
          summary: 'Cached, rate-limited OpenStreetMap Nominatim reverse geocoding proxy',
          responses: {
            '200': { description: 'Resolved street address and ward/district suggestion' },
          },
        },
      },
      '/api/ai/categorize': {
        post: {
          summary: 'AI-assisted issue categorization using Gemini Interactions API',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Explainable category suggestion with confidence and review flag' },
            '503': { description: 'Gemini API key not configured' },
          },
        },
      },
      '/api/ai/analyze': {
        post: {
          summary: 'Comprehensive AI issue triage: category, severity recommendation, summary, and hybrid spatial duplicate scan',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Explainable AI triage report' },
          },
        },
      },
      '/api/ai/similar': {
        post: {
          summary: 'Hybrid geospatial + Gemini semantic detection of similar active civic reports',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Ranked similar issue candidates with distance and rationale' },
          },
        },
      },
      '/api/ai/priority': {
        post: {
          summary: 'Explainable AI severity/priority recommendation with human review flag',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Advisory priority recommendation' },
          },
        },
      },
      '/api/ai/summarize': {
        post: {
          summary: 'On-demand neutral AI summary of a civic complaint and official remarks',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Concise complaint summary and key facts' },
          },
        },
      },
      '/api/ai/insights': {
        post: {
          summary: 'Summarize recurring civic problems and generate actionable insights for authorities',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Executive municipal briefing and hotspot recommendations' },
          },
        },
      },
      '/api/ai/assistant': {
        post: {
          summary: 'Department-scoped Authority AI Assistant grounded strictly in verified complaint records',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Grounded operational answer with complaint references' },
            '403': { description: 'Authority or Admin role required' },
          },
        },
      },
      '/api/ai/assist-writing': {
        post: {
          summary: 'Clarify, structure, or translate citizen complaint drafts into English or Hindi without inventing facts',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Advisory title, description improvement, missing details, and category suggestion' },
            '503': { description: 'Gemini API key not configured' },
          },
        },
      },
      '/api/help/ask': {
        post: {
          summary: 'Public CivicTrack India Citizen Help & Workflow Assistant with emergency service disclaimers',
          responses: {
            '200': { description: 'Grounded workflow guidance, step list, and verified route links' },
            '503': { description: 'Gemini API key not configured' },
          },
        },
      },
      '/api/authority/workspace': {
        get: {
          summary: 'Return department-isolated operational metrics, escalation triggers, and queue summary for authorities or admins',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Scoped authority operational workspace summary' },
            '401': { description: 'Unauthorized' },
            '403': { description: 'Authority or Administrator role required' },
          },
        },
      },
      '/api/authority/issues/{id}/assign': {
        post: {
          summary: 'Validate officer assignment within authorized department (Department Head or Admin)',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Assignment validated with department and officer checks' },
            '403': { description: 'Department isolation or authority level violation' },
          },
        },
      },
      '/api/authority/issues/{id}/status': {
        post: {
          summary: 'Validate complaint status transition and official priority override justification',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Status and priority update validated' },
            '400': { description: 'Missing priority justification or invalid transition' },
          },
        },
      },
      '/api/authority/issues/{id}/inspect': {
        post: {
          summary: 'Validate field inspection scheduling or findings (never marks complaint Resolved)',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Inspection validated' },
          },
        },
      },
      '/api/authority/issues/{id}/notes': {
        post: {
          summary: 'Validate private internal authority note restricted to department staff',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Internal note validated' },
          },
        },
      },
      '/api/authority/issues/{id}/escalate': {
        post: {
          summary: 'Validate complaint SLA or operational escalation',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Escalation validated' },
          },
        },
      },
      '/api/authority/issues/{id}/resolve': {
        post: {
          summary: 'Validate complaint resolution summary and after-repair photographic evidence',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Resolution payload validated' },
          },
        },
      },
      '/api/admin/departments/validate': {
        post: {
          summary: 'Validate administrator department creation, update, deactivation, or safe deletion',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Department governance action validated' },
            '403': { description: 'Administrator role required' },
          },
        },
      },
      '/api/admin/settings/validate': {
        put: {
          summary: 'Validate configurable SLA deadlines and escalation thresholds',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Platform settings validated' },
            '403': { description: 'Administrator role required' },
          },
        },
      },
      '/api/analytics/public': {
        get: {
          summary: 'Public civic transparency KPIs, trends, area aggregates, and sanitized resolved highlights (PII stripped)',
          responses: {
            '200': { description: 'Aggregated public transparency payload' },
            '400': { description: 'Invalid filter or date range parameter' },
          },
        },
      },
      '/api/analytics/admin': {
        get: {
          summary: 'Administrator executive analytics, severity-weighted department performance, and city-wide officer workload insights',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Executive analytics payload' },
            '401': { description: 'Unauthorized' },
            '403': { description: 'Administrator role required' },
          },
        },
      },
      '/api/analytics/departments': {
        get: {
          summary: 'Department performance analytics for authenticated authorities and administrators',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Department performance analytics payload' },
            '403': { description: 'Authority or Administrator role required' },
          },
        },
      },
      '/api/analytics/officers': {
        get: {
          summary: 'Department-isolated officer handling metrics (Department Head or Administrator only)',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Officer workload metrics payload' },
            '403': { description: 'Department Head or Administrator role required' },
          },
        },
      },
      '/api/analytics/trends': {
        get: {
          summary: 'Recurring civic hotspot pattern detection (distinct from duplicate complaints)',
          responses: {
            '200': { description: 'Recurring area and category hotspot trends' },
          },
        },
      },
      '/api/analytics/ai-summary': {
        post: {
          summary: 'Generate grounded Gemini analytical briefing from authorized aggregated civic metrics',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'AI executive briefing with observations, recommendations, and limitations' },
            '403': { description: 'Authority or Administrator role required' },
            '503': { description: 'Gemini API key not configured' },
          },
        },
      },
      '/api/analytics/export': {
        get: {
          summary: 'Export formula-safe RFC 4180 CSV or printable report JSON (public or executive scope)',
          responses: {
            '200': { description: 'Downloadable CSV or JSON export' },
            '401': { description: 'Unauthorized for executive scope' },
            '403': { description: 'Insufficient role for executive export' },
          },
        },
      },
      '/api/uploads/{filename}': {
        delete: {
          summary: 'Delete an uploaded image asset (original uploader or administrator only)',
          security: [{ FirebaseBearerAuth: [] }],
          responses: {
            '200': { description: 'Upload removed cleanly' },
            '403': { description: 'Forbidden — non-owner non-admin caller' },
            '404': { description: 'Image not found' },
          },
        },
      },
      '/api/map/boundaries': {
        get: {
          summary: 'Reference centroids and metadata for India States and Union Territories',
          responses: { '200': { description: 'India state/UT GIS reference list' } },
        },
      },
      '/api/map/photo-evidence': {
        get: {
          summary: 'Geo-located complaint evidence feed for authority/admin inspection',
          security: [{ FirebaseBearerAuth: [] }],
          responses: { '200': { description: 'Photo evidence coordinates' } },
        },
      },
      '/api/issues/validate': {
        post: {
          summary: 'Pre-validate complaint draft fields and media URLs before Firestore submission',
          security: [{ FirebaseBearerAuth: [] }],
          responses: { '200': { description: 'Draft validated cleanly' } },
        },
      },
      '/api/issues/{id}/recommend-department': {
        post: {
          summary: 'Recommend municipal department for a specific complaint using Gemini AI',
          security: [{ FirebaseBearerAuth: [] }],
          responses: { '200': { description: 'Advisory department recommendation' } },
        },
      },
      '/api/field-officer/tasks': {
        get: {
          summary: 'Fetch assigned active tasks and nearest-neighbor inspection route for the authenticated field officer',
          security: [{ FirebaseBearerAuth: [] }],
          responses: { '200': { description: 'Field officer active task queue and suggested route' } },
        },
      },
      '/api/notifications/stream-token': {
        post: {
          summary: 'Exchange verified Firebase ID token for a single-use short-lived SSE stream ticket',
          security: [{ FirebaseBearerAuth: [] }],
          responses: { '200': { description: 'Opaque 60-second SSE stream ticket' } },
        },
      },
      '/api/notifications/stream': {
        get: {
          summary: 'Server-Sent Events (SSE) live notification stream using short-lived ticket',
          responses: { '200': { description: 'text/event-stream connection with heartbeat' } },
        },
      },
      '/api/notifications/summary': {
        get: {
          summary: 'Unread count and latest notifications summary for the authenticated user',
          security: [{ FirebaseBearerAuth: [] }],
          responses: { '200': { description: 'Notification inbox summary' } },
        },
      },
      '/api/notifications/preferences': {
        get: {
          summary: 'Read saved notification delivery preferences',
          security: [{ FirebaseBearerAuth: [] }],
          responses: { '200': { description: 'Notification preference booleans' } },
        },
        put: {
          summary: 'Validate and update notification delivery preferences',
          security: [{ FirebaseBearerAuth: [] }],
          responses: { '200': { description: 'Updated notification preference booleans' } },
        },
      },
    },
  };
}
