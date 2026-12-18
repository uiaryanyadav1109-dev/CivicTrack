import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  requireAuth,
  requireVerifiedEmail,
  verifyFirebaseIdToken,
  AuthTokenError,
  getConfiguredProjectId,
  type AuthenticatedRequest,
} from './server/authMiddleware';
import {
  validateServerEnv,
  getSafeEnvDiagnostics,
  isOriginAllowed,
} from './server/env';
import {
  validateImageBuffer,
  sanitizePlainText,
  isValidFirestoreDocId,
  getMimeForSafeFilename,
  escapeHtml,
  sanitizeInternalErrorMessage,
  redactSensitiveText,
  buildOpenApiSpec,
} from './server/validation';
import {
  fetchIssuesFromFirestoreRest,
  fetchDocRest,
  fetchCollectionRest,
  fetchDepartmentByIdRest,
  fetchAuthorityMemberRest,
  fetchPlatformSettingsRest,
  mapRestRecordToIssue,
  resolveActorRoleFromToken,
} from './server/firestorePublicReader';
import {
  AuthorityOpError,
  validateAdminDepartmentMutation,
  validateAssignmentRequest,
  validateEscalationSubmission,
  validateInspectionSubmission,
  validateInternalNoteSubmission,
  validatePlatformSettingsInput,
  validateStatusAndPriorityUpdate,
  type AuthorityActorContext,
} from './server/authorityOps';
import {
  computeAuthorityMetrics,
  evaluateEscalationTriggers,
} from './src/utils/authorityLogic';
import {
  buildSpatialQueryResult,
  computeAreaSummaries,
  geocodeAddressNominatim,
  reverseGeocodeNominatim,
  validateBoundsQuery,
  validateCoordinateQuery,
  SpatialQueryError,
} from './server/geoSpatial';
import { buildHeatmapCells, filterIssuesSpatial } from './src/utils/geoLogic';
import {
  categorizeIssueWithAI,
  analyzeIssueWithAI,
  recommendPriorityWithAI,
  summarizeIssueWithAI,
  generateAuthorityInsightsWithAI,
  askAuthorityAssistantWithAI,
  generateAnalyticsInsightsWithAI,
  assistComplaintWritingWithAI,
  answerCivicKnowledgeWithAI,
  GeminiConfigError,
  GeminiUpstreamError,
  type CategoryOption,
  type ExistingIssueCandidate,
} from './server/geminiService';
import {
  AnalyticsQueryError,
  getAuthorizedAnalyticsService,
  getPublicAnalyticsService,
  getTrendsAnalyticsService,
  invalidateAnalyticsCache,
  parseAnalyticsFiltersFromQuery,
} from './server/analyticsService';
import { buildAnalyticsCsv } from './src/utils/analyticsLogic';

const envReport = validateServerEnv(process.env, getConfiguredProjectId() || null);
for (const warn of envReport.warnings) {
  console.warn(`[CivicTrack Env] ${warn}`);
}
if (!envReport.valid) {
  for (const err of envReport.errors) {
    console.error(`[CivicTrack Env Error] ${err}`);
  }
  if (process.env.NODE_ENV === 'production') {
    process.exit(1);
  }
}

const PORT = Number(process.env.PORT) || 3000;
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// HTTP Security Headers compatible with Leaflet/OSM, Google Fonts, Firebase Auth popups, and iframe preview
app.use((req, res, next) => {
  const isProd = process.env.NODE_ENV === 'production';
  const scriptSrc = isProd
    ? "script-src 'self' https://apis.google.com https://accounts.google.com"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://accounts.google.com";
  const csp = [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https://*.tile.openstreetmap.org https://*.googleusercontent.com",
    "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com wss://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://nominatim.openstreetmap.org",
    "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');

  res.setHeader('Content-Security-Policy', csp);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  if (isProd || req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

const allowedOrigins = envReport.allowedOrigins;

app.use(
  cors({
    origin: (origin, callback) => {
      if (isOriginAllowed(origin, allowedOrigins, process.env.NODE_ENV)) {
        callback(null, true);
      } else {
        callback(new Error('Origin not permitted by CORS policy.'));
      }
    },
    credentials: false,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '1mb' }));

const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'AI triage rate limit reached. Please wait a minute before retrying.' },
});

const uploadRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Upload rate limit reached. Please wait a moment.' },
});

const geocodeRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Location search rate limit reached. Please wait a moment.' },
});

const mapReadRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Map query rate limit reached. Please wait a moment.' },
});

const authRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Authentication verification rate limit reached. Please wait a moment.' },
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

async function requireActiveAccount(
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

// --- Health & Documentation Routes ---
app.get('/api/health', (_req, res) => {
  const safeDiagnostics = getSafeEnvDiagnostics(validateServerEnv(process.env, getConfiguredProjectId() || null));
  res.json({
    status: 'ok',
    service: 'CivicTrack Backend',
    firebaseProjectId: getConfiguredProjectId() || null,
    geminiConfigured: safeDiagnostics.geminiConfigured,
    emailConfigured: safeDiagnostics.emailConfigured,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/openapi.json', (req, res) => {
  const baseUrl = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
    ? process.env.APP_URL
    : `${req.protocol}://${req.get('host')}`;
  res.json(buildOpenApiSpec(baseUrl));
});

app.get('/api/docs', (_req, res) => {
  const spec = buildOpenApiSpec('');
  const pathsHtml = Object.entries(spec.paths)
    .map(([route, methods]) => {
      const methodBlocks = Object.entries(methods as Record<string, { summary: string }>)
        .map(
          ([method, meta]) =>
            `<div style="margin:12px 0;padding:12px 16px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;">
              <strong style="text-transform:uppercase;color:#14532d;font-family:monospace;">${escapeHtml(method)}</strong>
              <code style="margin-left:8px;font-weight:600;">${escapeHtml(route)}</code>
              <p style="margin:6px 0 0;color:#475569;font-size:14px;">${escapeHtml(meta.summary)}</p>
            </div>`
        )
        .join('');
      return methodBlocks;
    })
    .join('');

  res.type('html').send(`<!doctype html>
  <html lang="en">
    <head>
      <meta charset="utf-8" />
      <title>CivicTrack API Documentation</title>
      <style>
        body{font-family:system-ui,-apple-system,sans-serif;max-width:860px;margin:40px auto;padding:0 20px;background:#f8fafc;color:#111827;}
        h1{color:#14532d;margin-bottom:4px;}
        a{color:#10b981;}
      </style>
    </head>
    <body>
      <h1>CivicTrack API Reference (OpenAPI 3.1)</h1>
      <p style="color:#64748b;">Hybrid Firebase Auth + Cloud Firestore + Express Geospatial, Gemini AI &amp; Upload Gateway. <a href="/api/openapi.json">Download OpenAPI JSON</a></p>
      ${pathsHtml}
    </body>
  </html>`);
});

// --- Authenticated Session Verification ---
app.get('/api/auth/me', authRateLimiter, requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.authUser });
});

// --- Validated Image Upload & Serving ---
app.post(
  '/api/uploads/image',
  uploadRateLimiter,
  requireAuth,
  requireVerifiedEmail,
  requireActiveAccount,
  upload.single('image'),
  async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'No image file provided under field "image".' });
        return;
      }

      const validation = validateImageBuffer(req.file.buffer, req.file.mimetype);
      if (!validation.valid || !validation.extension) {
        res.status(400).json({ error: validation.error || 'Invalid image payload.' });
        return;
      }

      const filename = `${crypto.randomUUID()}.${validation.extension}`;
      const destination = path.resolve(UPLOADS_DIR, filename);
      if (!destination.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }

      await fs.promises.writeFile(destination, req.file.buffer, { mode: 0o640 });

      res.status(201).json({
        url: `/api/uploads/${filename}`,
        filename,
        mimeType: validation.detectedMime,
        size: req.file.size,
      });
    } catch (error) {
      res.status(500).json({
        error: sanitizeInternalErrorMessage(error, 'Failed to process image upload.', process.env.NODE_ENV),
      });
    }
  }
);

app.get('/api/uploads/:filename', mapReadRateLimiter, (req, res) => {
  const filename = String(req.params.filename || '');
  const mimeType = getMimeForSafeFilename(filename);
  if (!mimeType) {
    res.status(400).json({ error: 'Invalid filename format.' });
    return;
  }

  const target = path.resolve(UPLOADS_DIR, filename);
  if (!target.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(target)) {
    res.status(404).json({ error: 'Image not found.' });
    return;
  }

  res.setHeader('Content-Type', mimeType);
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(target);
});

// --- Geospatial Map & Geocoding Routes ---
function handleSpatialError(res: express.Response, error: unknown) {
  if (error instanceof SpatialQueryError || error instanceof AuthTokenError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }
  res.status(500).json({
    error: sanitizeInternalErrorMessage(error, 'Geospatial query failed.', process.env.NODE_ENV),
  });
}

async function resolveOptionalAuthorityContext(req: express.Request): Promise<{
  mode: 'public' | 'authority';
  departmentId?: string;
}> {
  if (req.query.mode !== 'authority') {
    return { mode: 'public' };
  }
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new SpatialQueryError('Authority map mode requires a valid Authorization Bearer token.', 401);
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
    throw new SpatialQueryError('Authority or Administrator role required for Authority Map Mode.', 403);
  }
  return {
    mode: 'authority',
    departmentId: roleInfo.role === 'authority' ? roleInfo.departmentId : undefined,
  };
}

app.get('/api/map/issues', mapReadRateLimiter, async (req, res) => {
  try {
    const ctx = await resolveOptionalAuthorityContext(req);
    const { issues, source } = await fetchIssuesFromFirestoreRest();
    const result = buildSpatialQueryResult({
      issues,
      query: req.query as Record<string, unknown>,
      mode: ctx.mode,
      departmentFilter:
        req.query.departmentId && typeof req.query.departmentId === 'string'
          ? req.query.departmentId
          : ctx.mode === 'authority' && req.query.myDepartment === 'true'
          ? ctx.departmentId
          : undefined,
    });
    res.json({ ...result, source, mode: ctx.mode });
  } catch (error) {
    handleSpatialError(res, error);
  }
});

app.get('/api/map/issues/bounds', mapReadRateLimiter, async (req, res) => {
  try {
    const boundsCheck = validateBoundsQuery(req.query as Record<string, unknown>);
    if (!boundsCheck.valid) {
      res.status(400).json({ error: boundsCheck.error });
      return;
    }
    const ctx = await resolveOptionalAuthorityContext(req);
    const { issues, source } = await fetchIssuesFromFirestoreRest();
    const result = buildSpatialQueryResult({
      issues,
      query: req.query as Record<string, unknown>,
      mode: ctx.mode,
    });
    res.json({ ...result, source, bounds: boundsCheck.bounds });
  } catch (error) {
    handleSpatialError(res, error);
  }
});

app.get('/api/map/issues/nearby', mapReadRateLimiter, async (req, res) => {
  try {
    const coordCheck = validateCoordinateQuery(req.query.lat, req.query.lng);
    if (!coordCheck.valid) {
      res.status(400).json({ error: coordCheck.error });
      return;
    }
    const ctx = await resolveOptionalAuthorityContext(req);
    const { issues, source } = await fetchIssuesFromFirestoreRest();
    const result = buildSpatialQueryResult({
      issues,
      query: req.query as Record<string, unknown>,
      mode: ctx.mode,
    });
    res.json({
      ...result,
      source,
      center: { latitude: coordCheck.lat, longitude: coordCheck.lng },
    });
  } catch (error) {
    handleSpatialError(res, error);
  }
});

app.get('/api/map/areas/summary', mapReadRateLimiter, async (_req, res) => {
  try {
    const { issues, source } = await fetchIssuesFromFirestoreRest();
    const summary = computeAreaSummaries(issues);
    res.json({ ...summary, source, totalIssues: issues.length });
  } catch (error) {
    handleSpatialError(res, error);
  }
});

app.get('/api/map/heatmap', mapReadRateLimiter, async (req, res) => {
  try {
    const { issues, source } = await fetchIssuesFromFirestoreRest();
    const filtered = filterIssuesSpatial(issues, {
      category: sanitizePlainText(req.query.category, 80) || undefined,
      status: sanitizePlainText(req.query.status, 40) || undefined,
      priority: sanitizePlainText(req.query.priority, 20) || undefined,
      stateUt: sanitizePlainText(req.query.stateUt, 80) || undefined,
    });
    const zoom = Number(req.query.zoom) || 13;
    res.json({
      cells: buildHeatmapCells(filtered, zoom),
      totalIssues: filtered.length,
      source,
    });
  } catch (error) {
    handleSpatialError(res, error);
  }
});

app.get('/api/map/geocode', geocodeRateLimiter, async (req, res) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const limit = Number(req.query.limit) || 5;
    const suggestions = await geocodeAddressNominatim(q, limit);
    res.json({ suggestions });
  } catch (error) {
    handleSpatialError(res, error);
  }
});

app.get('/api/map/reverse', geocodeRateLimiter, async (req, res) => {
  try {
    const coordCheck = validateCoordinateQuery(req.query.lat, req.query.lng);
    if (!coordCheck.valid) {
      res.status(400).json({ error: coordCheck.error });
      return;
    }
    const result = await reverseGeocodeNominatim(coordCheck.lat, coordCheck.lng);
    res.json(result);
  } catch (error) {
    handleSpatialError(res, error);
  }
});

// --- Server-Side Gemini AI Routes ---
function handleAiError(res: express.Response, error: unknown) {
  if (error instanceof GeminiConfigError || error instanceof GeminiUpstreamError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }
  const msg = error instanceof Error ? error.message : 'Gemini AI request failed.';
  const status = msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID') ? 502 : 500;
  res.status(status).json({
    error: status === 502
      ? 'Upstream AI authentication failed on server.'
      : sanitizeInternalErrorMessage(error, 'Gemini AI request failed.', process.env.NODE_ENV),
  });
}

app.post('/api/ai/categorize', aiRateLimiter, requireAuth, requireVerifiedEmail, requireActiveAccount, async (req: AuthenticatedRequest, res) => {
  try {
    const title = sanitizePlainText(req.body?.title, 200);
    const description = sanitizePlainText(req.body?.description, 3000);
    const categories = Array.isArray(req.body?.categories)
      ? (req.body.categories as CategoryOption[])
      : [];

    if (title.length < 3 || description.length < 8) {
      res.status(400).json({
        error: 'Provide at least a 3-character title and 8-character description for AI categorization.',
      });
      return;
    }

    const result = await categorizeIssueWithAI({ title, description, categories });
    res.json(result);
  } catch (error) {
    handleAiError(res, error);
  }
});

app.post('/api/ai/analyze', aiRateLimiter, requireAuth, requireVerifiedEmail, requireActiveAccount, async (req: AuthenticatedRequest, res) => {
  try {
    const title = sanitizePlainText(req.body?.title, 200);
    const description = sanitizePlainText(req.body?.description, 3000);
    const locationAddress = sanitizePlainText(req.body?.locationAddress, 300);
    const latitude = typeof req.body?.latitude === 'number' ? req.body.latitude : null;
    const longitude = typeof req.body?.longitude === 'number' ? req.body.longitude : null;
    const selectedCategoryId = sanitizePlainText(req.body?.selectedCategoryId, 128) || undefined;
    const categories = Array.isArray(req.body?.categories)
      ? (req.body.categories as CategoryOption[])
      : [];
    let existingIssues = Array.isArray(req.body?.existingIssues)
      ? (req.body.existingIssues as ExistingIssueCandidate[])
      : [];

    if (title.length < 3 || description.length < 8) {
      res.status(400).json({
        error: 'Provide a descriptive title and issue details before running AI analysis.',
      });
      return;
    }

    if (existingIssues.length === 0) {
      const fetched = await fetchIssuesFromFirestoreRest();
      existingIssues = fetched.issues.map((i) => ({
        id: i.id,
        complaintNumber: i.complaintNumber,
        title: i.title,
        description: i.description,
        categoryId: i.categoryId,
        categoryName: i.categoryName,
        areaWard: i.areaWard,
        status: i.status,
        latitude: i.latitude,
        longitude: i.longitude,
      }));
    }

    const result = await analyzeIssueWithAI({
      title,
      description,
      locationAddress,
      latitude,
      longitude,
      selectedCategoryId,
      categories,
      existingIssues,
    });
    res.json(result);
  } catch (error) {
    handleAiError(res, error);
  }
});

app.post('/api/ai/similar', aiRateLimiter, requireAuth, requireVerifiedEmail, requireActiveAccount, async (req: AuthenticatedRequest, res) => {
  try {
    const title = sanitizePlainText(req.body?.title, 200);
    const description = sanitizePlainText(req.body?.description, 3000);
    const latitude = typeof req.body?.latitude === 'number' ? req.body.latitude : null;
    const longitude = typeof req.body?.longitude === 'number' ? req.body.longitude : null;
    const selectedCategoryId = sanitizePlainText(req.body?.selectedCategoryId, 128) || undefined;
    let existingIssues = Array.isArray(req.body?.existingIssues)
      ? (req.body.existingIssues as ExistingIssueCandidate[])
      : [];
    const categories = Array.isArray(req.body?.categories)
      ? (req.body.categories as CategoryOption[])
      : [];

    if (title.length < 3) {
      res.status(400).json({ error: 'Title is required to detect similar issues.' });
      return;
    }

    if (existingIssues.length === 0) {
      const fetched = await fetchIssuesFromFirestoreRest();
      existingIssues = fetched.issues.map((i) => ({
        id: i.id,
        complaintNumber: i.complaintNumber,
        title: i.title,
        description: i.description,
        categoryId: i.categoryId,
        categoryName: i.categoryName,
        areaWard: i.areaWard,
        status: i.status,
        latitude: i.latitude,
        longitude: i.longitude,
      }));
    }

    const analysis = await analyzeIssueWithAI({
      title,
      description: description || title,
      locationAddress: '',
      latitude,
      longitude,
      selectedCategoryId,
      categories,
      existingIssues,
    });

    res.json({
      potentialDuplicates: analysis.potentialDuplicates ?? [],
      explainabilityNotice: analysis.explainabilityNotice,
    });
  } catch (error) {
    handleAiError(res, error);
  }
});

app.post('/api/ai/priority', aiRateLimiter, requireAuth, requireVerifiedEmail, requireActiveAccount, async (req: AuthenticatedRequest, res) => {
  try {
    const title = sanitizePlainText(req.body?.title, 200);
    const description = sanitizePlainText(req.body?.description, 2500);
    const categoryName = sanitizePlainText(req.body?.categoryName, 80) || 'General';
    const locationAddress = sanitizePlainText(req.body?.locationAddress, 240);

    if (title.length < 3 || description.length < 8) {
      res.status(400).json({ error: 'Title and description are required to recommend priority.' });
      return;
    }

    const result = await recommendPriorityWithAI({
      title,
      description,
      categoryName,
      locationAddress,
    });
    res.json(result);
  } catch (error) {
    handleAiError(res, error);
  }
});

app.post('/api/ai/summarize', aiRateLimiter, requireAuth, requireVerifiedEmail, requireActiveAccount, async (req: AuthenticatedRequest, res) => {
  try {
    const complaintNumber = sanitizePlainText(req.body?.complaintNumber, 32) || 'CT-ISSUE';
    const title = sanitizePlainText(req.body?.title, 200);
    const description = sanitizePlainText(req.body?.description, 2500);
    const status = sanitizePlainText(req.body?.status, 40) || 'Submitted';
    const priority = (['Low', 'Medium', 'High', 'Critical'].includes(req.body?.priority)
      ? req.body.priority
      : 'Medium') as 'Low' | 'Medium' | 'High' | 'Critical';
    const officialRemarks = sanitizePlainText(req.body?.officialRemarks, 800);
    const resolutionDescription = sanitizePlainText(req.body?.resolutionDescription, 800);

    if (title.length < 3 || description.length < 8) {
      res.status(400).json({ error: 'Complaint title and description are required for summarization.' });
      return;
    }

    const result = await summarizeIssueWithAI({
      complaintNumber,
      title,
      description,
      status,
      priority,
      officialRemarks,
      resolutionDescription,
    });
    res.json(result);
  } catch (error) {
    handleAiError(res, error);
  }
});

app.post('/api/ai/insights', aiRateLimiter, requireAuth, requireVerifiedEmail, requireActiveAccount, async (req: AuthenticatedRequest, res) => {
  try {
    const idToken = (req.headers.authorization || '').slice('Bearer '.length).trim();
    const actor = await resolveActorRoleFromToken({
      uid: req.authUser!.uid,
      email: req.authUser!.email ?? undefined,
      emailVerified: req.authUser!.emailVerified,
      idToken,
    });
    if (actor.role !== 'authority' && actor.role !== 'admin') {
      res.status(403).json({ error: 'Authority or Administrator role required for operational insights.' });
      return;
    }

    let issues = Array.isArray(req.body?.issues)
      ? (req.body.issues as ExistingIssueCandidate[])
      : [];
    if (issues.length === 0) {
      const fetched = await fetchIssuesFromFirestoreRest();
      issues = fetched.issues.map((i) => ({
        id: i.id,
        complaintNumber: i.complaintNumber,
        title: i.title,
        description: i.description,
        categoryId: i.categoryId,
        categoryName: i.categoryName,
        areaWard: i.areaWard,
        status: i.status,
      }));
    }

    if (issues.length === 0) {
      res.status(400).json({ error: 'At least one issue record is required to generate insights.' });
      return;
    }

    const insights = await generateAuthorityInsightsWithAI({
      issues,
      roleContext: actor.role === 'admin' ? 'admin' : 'authority',
    });
    res.json(insights);
  } catch (error) {
    handleAiError(res, error);
  }
});

app.post('/api/ai/assistant', aiRateLimiter, requireAuth, requireVerifiedEmail, requireActiveAccount, async (req: AuthenticatedRequest, res) => {
  try {
    const idToken = (req.headers.authorization || '').slice('Bearer '.length).trim();
    const actor = await resolveActorRoleFromToken({
      uid: req.authUser!.uid,
      email: req.authUser!.email ?? undefined,
      emailVerified: req.authUser!.emailVerified,
      idToken,
    });
    if (actor.role !== 'authority' && actor.role !== 'admin') {
      res.status(403).json({ error: 'Authority or Administrator role required to query the Authority Assistant.' });
      return;
    }

    const question = sanitizePlainText(req.body?.question, 600);
    if (question.length < 4) {
      res.status(400).json({ error: 'Provide an operational question of at least 4 characters.' });
      return;
    }

    const { issues, source } = await fetchIssuesFromFirestoreRest();
    const result = await askAuthorityAssistantWithAI({
      question,
      issues,
      roleContext: actor.role === 'admin' ? 'admin' : 'authority',
      departmentFilter:
        actor.role === 'authority' && actor.departmentId ? actor.departmentId : undefined,
    });
    res.json({
      ...result,
      dataSource: source,
      scope: actor.role === 'authority' && actor.departmentId ? actor.departmentId : 'city-wide',
    });
  } catch (error) {
    handleAiError(res, error);
  }
});

app.post('/api/ai/assist-writing', aiRateLimiter, requireAuth, requireVerifiedEmail, requireActiveAccount, async (req: AuthenticatedRequest, res) => {
  try {
    const title = sanitizePlainText(req.body?.title, 200);
    const description = sanitizePlainText(req.body?.description, 2500);
    const locationAddress = sanitizePlainText(req.body?.locationAddress, 260);
    const areaWard = sanitizePlainText(req.body?.areaWard, 120);
    const targetLanguage = req.body?.targetLanguage === 'hi' ? 'hi' : 'en';
    const categories = Array.isArray(req.body?.categories)
      ? (req.body.categories as CategoryOption[])
      : [];

    if (description.length < 8 && title.length < 5) {
      res.status(400).json({
        error: 'Enter at least a short draft or dictated sentence (8+ characters) before requesting AI writing assistance.',
      });
      return;
    }

    const result = await assistComplaintWritingWithAI({
      title,
      description: description || title,
      locationAddress,
      areaWard,
      targetLanguage,
      categories,
    });
    res.json(result);
  } catch (error) {
    handleAiError(res, error);
  }
});

app.post('/api/help/ask', aiRateLimiter, async (req, res) => {
  try {
    const question = sanitizePlainText(req.body?.question, 600);
    const language = req.body?.language === 'hi' ? 'hi' : 'en';
    if (question.length < 3) {
      res.status(400).json({ error: 'Please enter a question of at least 3 characters.' });
      return;
    }
    const result = await answerCivicKnowledgeWithAI({ question, language });
    res.json(result);
  } catch (error) {
    handleAiError(res, error);
  }
});

// --- Phase 7: Authority Operations & Admin Governance Validation APIs ---
const authorityRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Authority operational request limit reached. Please wait a moment.' },
});

function handleAuthorityOpError(res: express.Response, error: unknown) {
  if (error instanceof AuthorityOpError || error instanceof AuthTokenError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }
  res.status(500).json({
    error: sanitizeInternalErrorMessage(error, 'Authority operation validation failed.', process.env.NODE_ENV),
  });
}

async function resolveAuthorityActor(req: AuthenticatedRequest): Promise<{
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
      departmentId: roleInfo.departmentId,
      authorityLevel: roleInfo.authorityLevel,
      isActive: roleInfo.isActive,
    },
  };
}

app.get('/api/authority/workspace', authorityRateLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { actor, idToken } = await resolveAuthorityActor(req);
    if (actor.isActive === false) {
      res.status(403).json({ error: 'Account is deactivated.' });
      return;
    }
    if (actor.role !== 'authority' && actor.role !== 'admin') {
      res.status(403).json({ error: 'Authority or Administrator access required.' });
      return;
    }

    const [{ issues, source }, settings, rawInspections, rawEscalations] = await Promise.all([
      fetchIssuesFromFirestoreRest(),
      fetchPlatformSettingsRest(),
      fetchCollectionRest('inspections', idToken, 100),
      fetchCollectionRest('escalations', idToken, 100),
    ]);

    const scopedDepartmentId = actor.role === 'authority' ? actor.departmentId : undefined;
    const scopedIssues = scopedDepartmentId
      ? issues.filter((i) => !i.assignedDepartmentId || i.assignedDepartmentId === scopedDepartmentId)
      : issues;

    const metrics = computeAuthorityMetrics({
      issues: scopedIssues,
      inspections: rawInspections as never,
      escalations: rawEscalations as never,
      settings,
      departmentId: scopedDepartmentId,
    });
    const escalationAlerts = evaluateEscalationTriggers(scopedIssues, settings).filter(
      (alert) => !scopedDepartmentId || alert.departmentId === scopedDepartmentId || alert.departmentId === 'unassigned'
    );

    res.json({
      actor,
      source,
      settings,
      metrics,
      escalationAlerts,
      scopedIssueCount: scopedIssues.length,
    });
  } catch (error) {
    handleAuthorityOpError(res, error);
  }
});

app.post('/api/authority/issues/:id/assign', authorityRateLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { actor, idToken } = await resolveAuthorityActor(req);
    const issueId = sanitizePlainText(req.params.id, 128);
    if (!isValidFirestoreDocId(issueId)) {
      res.status(400).json({ error: 'Invalid issue identifier.' });
      return;
    }
    const issueRaw = await fetchDocRest(`issues/${encodeURIComponent(issueId)}`, idToken);
    if (!issueRaw) {
      res.status(404).json({ error: 'Complaint record not found in Firestore.' });
      return;
    }
    const issue = mapRestRecordToIssue(issueRaw);
    const departmentId = sanitizePlainText(req.body?.departmentId, 128) || actor.departmentId || '';
    const officerUid = sanitizePlainText(req.body?.officerUid, 128);

    if (!departmentId || !officerUid) {
      res.status(400).json({ error: 'Both departmentId and officerUid are required for assignment.' });
      return;
    }

    const [department, officer] = await Promise.all([
      fetchDepartmentByIdRest(departmentId),
      fetchAuthorityMemberRest(officerUid, idToken),
    ]);
    if (!department) {
      res.status(404).json({ error: 'Target department not found.' });
      return;
    }
    if (!officer) {
      res.status(404).json({ error: 'Selected officer profile not found in authority registry.' });
      return;
    }

    const validated = validateAssignmentRequest({
      actor,
      issue,
      department,
      officer,
      inspectionDeadline: req.body?.inspectionDeadline,
      assignmentNote: req.body?.assignmentNote,
    });
    invalidateAnalyticsCache();
    res.json({ valid: true, validated });
  } catch (error) {
    handleAuthorityOpError(res, error);
  }
});

app.post('/api/authority/issues/:id/status', authorityRateLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { actor, idToken } = await resolveAuthorityActor(req);
    const issueId = sanitizePlainText(req.params.id, 128);
    if (!isValidFirestoreDocId(issueId)) {
      res.status(400).json({ error: 'Invalid issue identifier.' });
      return;
    }
    const issueRaw = await fetchDocRest(`issues/${encodeURIComponent(issueId)}`, idToken);
    if (!issueRaw) {
      res.status(404).json({ error: 'Complaint record not found in Firestore.' });
      return;
    }
    const issue = mapRestRecordToIssue(issueRaw);
    const validated = validateStatusAndPriorityUpdate({
      actor,
      issue,
      nextStatus: req.body?.nextStatus,
      nextPriority: req.body?.nextPriority,
      officialRemarks: req.body?.officialRemarks,
      priorityOverrideReason: req.body?.priorityOverrideReason,
      resolutionDescription: req.body?.resolutionDescription,
      afterImageUrl: req.body?.afterImageUrl,
    });
    invalidateAnalyticsCache();
    res.json({ valid: true, validated });
  } catch (error) {
    handleAuthorityOpError(res, error);
  }
});

app.post('/api/authority/issues/:id/inspect', authorityRateLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { actor, idToken } = await resolveAuthorityActor(req);
    const issueId = sanitizePlainText(req.params.id, 128);
    if (!isValidFirestoreDocId(issueId)) {
      res.status(400).json({ error: 'Invalid issue identifier.' });
      return;
    }
    const issueRaw = await fetchDocRest(`issues/${encodeURIComponent(issueId)}`, idToken);
    if (!issueRaw) {
      res.status(404).json({ error: 'Complaint record not found in Firestore.' });
      return;
    }
    const issue = mapRestRecordToIssue(issueRaw);
    const mode = req.body?.mode === 'complete' ? 'complete' : 'schedule';
    const validated = validateInspectionSubmission({
      actor,
      issue,
      mode,
      scheduledAt: req.body?.scheduledAt,
      findings: req.body?.findings,
      locationObservations: req.body?.locationObservations,
      recommendedNextAction: req.body?.recommendedNextAction,
      evidenceUrls: req.body?.evidenceUrls,
    });
    res.json({ valid: true, validated });
  } catch (error) {
    handleAuthorityOpError(res, error);
  }
});

app.post('/api/authority/issues/:id/notes', authorityRateLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { actor, idToken } = await resolveAuthorityActor(req);
    const issueId = sanitizePlainText(req.params.id, 128);
    if (!isValidFirestoreDocId(issueId)) {
      res.status(400).json({ error: 'Invalid issue identifier.' });
      return;
    }
    const issueRaw = await fetchDocRest(`issues/${encodeURIComponent(issueId)}`, idToken);
    if (!issueRaw) {
      res.status(404).json({ error: 'Complaint record not found in Firestore.' });
      return;
    }
    const issue = mapRestRecordToIssue(issueRaw);
    const validated = validateInternalNoteSubmission({
      actor,
      issue,
      note: req.body?.note,
      noteType: req.body?.noteType,
    });
    res.json({ valid: true, validated });
  } catch (error) {
    handleAuthorityOpError(res, error);
  }
});

app.post('/api/authority/issues/:id/escalate', authorityRateLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { actor, idToken } = await resolveAuthorityActor(req);
    const issueId = sanitizePlainText(req.params.id, 128);
    if (!isValidFirestoreDocId(issueId)) {
      res.status(400).json({ error: 'Invalid issue identifier.' });
      return;
    }
    const issueRaw = await fetchDocRest(`issues/${encodeURIComponent(issueId)}`, idToken);
    if (!issueRaw) {
      res.status(404).json({ error: 'Complaint record not found in Firestore.' });
      return;
    }
    const issue = mapRestRecordToIssue(issueRaw);
    const validated = validateEscalationSubmission({
      actor,
      issue,
      level: req.body?.level,
      reason: req.body?.reason,
      triggerType: req.body?.triggerType,
    });
    res.json({ valid: true, validated });
  } catch (error) {
    handleAuthorityOpError(res, error);
  }
});

app.post('/api/authority/issues/:id/resolve', authorityRateLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { actor, idToken } = await resolveAuthorityActor(req);
    const issueId = sanitizePlainText(req.params.id, 128);
    if (!isValidFirestoreDocId(issueId)) {
      res.status(400).json({ error: 'Invalid issue identifier.' });
      return;
    }
    const issueRaw = await fetchDocRest(`issues/${encodeURIComponent(issueId)}`, idToken);
    if (!issueRaw) {
      res.status(404).json({ error: 'Complaint record not found in Firestore.' });
      return;
    }
    const issue = mapRestRecordToIssue(issueRaw);
    const validated = validateStatusAndPriorityUpdate({
      actor,
      issue,
      nextStatus: 'Resolved',
      nextPriority: req.body?.nextPriority ?? issue.priority,
      officialRemarks: req.body?.officialRemarks || req.body?.resolutionDescription,
      priorityOverrideReason: req.body?.priorityOverrideReason,
      resolutionDescription: req.body?.resolutionDescription,
      afterImageUrl: req.body?.afterImageUrl,
    });
    invalidateAnalyticsCache();
    res.json({ valid: true, validated });
  } catch (error) {
    handleAuthorityOpError(res, error);
  }
});

app.post('/api/admin/departments/validate', authorityRateLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { actor } = await resolveAuthorityActor(req);
    const action = (['create', 'update', 'deactivate', 'delete'].includes(String(req.body?.action))
      ? String(req.body.action)
      : 'update') as 'create' | 'update' | 'deactivate' | 'delete';
    const { issues } = action === 'delete' ? await fetchIssuesFromFirestoreRest() : { issues: [] };
    const result = validateAdminDepartmentMutation({
      actor,
      action,
      departmentId: sanitizePlainText(req.body?.departmentId, 128) || undefined,
      departmentName: req.body?.departmentName,
      description: req.body?.description,
      contactEmail: req.body?.contactEmail,
      issues,
    });
    invalidateAnalyticsCache();
    res.json(result);
  } catch (error) {
    handleAuthorityOpError(res, error);
  }
});

app.put('/api/admin/settings/validate', authorityRateLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { actor } = await resolveAuthorityActor(req);
    const validated = validatePlatformSettingsInput(actor, (req.body ?? {}) as Record<string, unknown>);
    invalidateAnalyticsCache();
    res.json({ valid: true, validated });
  } catch (error) {
    handleAuthorityOpError(res, error);
  }
});

// --- Phase 10: Advanced Analytics, Public Transparency & Civic Intelligence APIs ---
const analyticsRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Analytics query rate limit reached. Please wait a moment.' },
});

function handleAnalyticsError(res: express.Response, error: unknown) {
  if (error instanceof AnalyticsQueryError || error instanceof AuthTokenError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }
  res.status(500).json({
    error: sanitizeInternalErrorMessage(error, 'Analytics computation failed.', process.env.NODE_ENV),
  });
}

async function resolveOptionalAnalyticsActor(req: express.Request) {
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

app.get('/api/analytics/public', analyticsRateLimiter, async (req, res) => {
  try {
    const filters = parseAnalyticsFiltersFromQuery(req.query as Record<string, unknown>);
    const payload = await getPublicAnalyticsService({ filters });
    res.json(payload);
  } catch (error) {
    handleAnalyticsError(res, error);
  }
});

app.get('/api/analytics/trends', analyticsRateLimiter, async (req, res) => {
  try {
    const filters = parseAnalyticsFiltersFromQuery(req.query as Record<string, unknown>);
    const actor = await resolveOptionalAnalyticsActor(req);
    const payload = await getTrendsAnalyticsService({ filters, actor });
    res.json(payload);
  } catch (error) {
    handleAnalyticsError(res, error);
  }
});

app.get('/api/analytics/admin', analyticsRateLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { actor, idToken } = await resolveAuthorityActor(req);
    const filters = parseAnalyticsFiltersFromQuery(req.query as Record<string, unknown>);
    const payload = await getAuthorizedAnalyticsService({
      actor: { ...actor, uid: req.authUser!.uid },
      filters,
      scope: 'admin',
      idToken,
    });
    res.json(payload);
  } catch (error) {
    handleAnalyticsError(res, error);
  }
});

app.get('/api/analytics/departments', analyticsRateLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { actor, idToken } = await resolveAuthorityActor(req);
    const filters = parseAnalyticsFiltersFromQuery(req.query as Record<string, unknown>);
    const payload = await getAuthorizedAnalyticsService({
      actor: { ...actor, uid: req.authUser!.uid },
      filters,
      scope: 'departments',
      idToken,
    });
    res.json(payload);
  } catch (error) {
    handleAnalyticsError(res, error);
  }
});

app.get('/api/analytics/officers', analyticsRateLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { actor, idToken } = await resolveAuthorityActor(req);
    const filters = parseAnalyticsFiltersFromQuery(req.query as Record<string, unknown>);
    const payload = await getAuthorizedAnalyticsService({
      actor: { ...actor, uid: req.authUser!.uid },
      filters,
      scope: 'officers',
      idToken,
    });
    res.json(payload);
  } catch (error) {
    handleAnalyticsError(res, error);
  }
});

app.post(
  '/api/analytics/ai-summary',
  aiRateLimiter,
  requireAuth,
  requireVerifiedEmail,
  requireActiveAccount,
  async (req: AuthenticatedRequest, res) => {
    try {
      const { actor, idToken } = await resolveAuthorityActor(req);
      if (actor.role !== 'admin' && actor.role !== 'authority') {
        res.status(403).json({
          error: 'Authority or Administrator access required to generate analytics briefings.',
        });
        return;
      }

      const filters = parseAnalyticsFiltersFromQuery((req.body?.filters ?? {}) as Record<string, unknown>);
      const payload = await getAuthorizedAnalyticsService({
        actor: { ...actor, uid: req.authUser!.uid },
        filters,
        scope: actor.role === 'admin' ? 'admin' : 'departments',
        idToken,
      });

      const summary = await generateAnalyticsInsightsWithAI({
        periodLabel: payload.methodology.periodWindow,
        totalComplaints: payload.kpis.totalComplaints,
        openComplaints: payload.kpis.openComplaints,
        resolvedComplaints: payload.kpis.resolvedComplaints,
        overdueComplaints: payload.kpis.overdueComplaints,
        avgResolutionHours: payload.kpis.avgResolutionHours,
        resolutionSuccessRatePercent: payload.kpis.resolutionSuccessRatePercent,
        topCategories: payload.byCategory.map((c) => ({
          name: c.categoryName,
          total: c.total,
          resolved: c.resolved,
          overdue: c.overdue,
        })),
        topHotspots: payload.recurringHotspots.map((h) => ({
          areaWard: h.areaWard,
          categoryName: h.categoryName,
          incidentCount: h.incidentCount,
          unresolvedCount: h.unresolvedCount,
        })),
        departmentSummary: payload.departmentPerformance.map((d) => ({
          name: d.departmentName,
          assigned: d.totalAssigned,
          resolved: d.resolvedCount,
          severityWeightedLoad: d.severityWeightedLoad,
        })),
        scopeLabel:
          actor.role === 'admin'
            ? 'City-Wide Executive View'
            : `Department ${actor.departmentId || 'Assigned Scope'}`,
      });

      res.json(summary);
    } catch (error) {
      if (error instanceof AnalyticsQueryError || error instanceof AuthTokenError) {
        handleAnalyticsError(res, error);
      } else {
        handleAiError(res, error);
      }
    }
  }
);

app.get('/api/analytics/export', analyticsRateLimiter, async (req, res) => {
  try {
    const scope = req.query.scope === 'executive' ? 'executive' : 'public';
    const format = req.query.format === 'json' ? 'json' : 'csv';
    const filters = parseAnalyticsFiltersFromQuery(req.query as Record<string, unknown>);

    let payload;
    if (scope === 'executive') {
      const header = req.headers.authorization;
      if (!header || !header.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Authentication required for executive analytics export.' });
        return;
      }
      const idToken = header.slice('Bearer '.length).trim();
      const decoded = await verifyFirebaseIdToken(idToken);
      const actorRole = await resolveActorRoleFromToken({
        uid: decoded.uid,
        email: decoded.email ?? undefined,
        emailVerified: decoded.emailVerified,
        idToken,
      });
      if (actorRole.isActive === false) {
        res.status(403).json({ error: 'Account is deactivated.' });
        return;
      }
      if (actorRole.role !== 'admin' && actorRole.role !== 'authority') {
        res.status(403).json({ error: 'Authority or Administrator role required for executive export.' });
        return;
      }
      payload = await getAuthorizedAnalyticsService({
        actor: { ...actorRole, uid: decoded.uid },
        filters,
        scope: actorRole.role === 'admin' ? 'admin' : 'departments',
        idToken,
      });
    } else {
      payload = await getPublicAnalyticsService({ filters });
    }

    if (format === 'json') {
      res.setHeader('Content-Disposition', `attachment; filename="civictrack-${scope}-report.json"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.json(payload);
      return;
    }

    const csv = buildAnalyticsCsv(payload, scope);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="civictrack-${scope}-analytics.csv"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(csv);
  } catch (error) {
    handleAnalyticsError(res, error);
  }
});

app.post('/api/analytics/cache/invalidate', analyticsRateLimiter, requireAuth, requireVerifiedEmail, requireActiveAccount, async (req: AuthenticatedRequest, res) => {
  try {
    const { actor } = await resolveAuthorityActor(req);
    if (actor.isActive === false) {
      res.status(403).json({ error: 'Account is deactivated.' });
      return;
    }
    invalidateAnalyticsCache();
    res.json({ invalidated: true });
  } catch (error) {
    handleAnalyticsError(res, error);
  }
});

// Multer, CORS & Safe Fallback JSON error handler
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({ error: `Upload validation error: ${err.message}` });
      return;
    }
    if (err instanceof Error && err.message.includes('CORS')) {
      res.status(403).json({ error: err.message });
      return;
    }
    const safeMsg = err instanceof Error ? redactSensitiveText(err.message) : 'Unexpected server error.';
    if (process.env.NODE_ENV !== 'test') {
      console.error('[CivicTrack API Error]', safeMsg);
    }
    res.status(500).json({
      error: process.env.NODE_ENV === 'production' ? 'An internal server error occurred.' : safeMsg,
    });
  }
);

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CivicTrack server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
