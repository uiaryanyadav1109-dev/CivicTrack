import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { requireAuth, getConfiguredProjectId, type AuthenticatedRequest } from './server/authMiddleware';
import {
  validateImageBuffer,
  sanitizePlainText,
  isSafeUploadFilename,
  buildOpenApiSpec,
} from './server/validation';
import {
  categorizeIssueWithAI,
  analyzeIssueWithAI,
  generateAuthorityInsightsWithAI,
  GeminiConfigError,
  type CategoryOption,
  type ExistingIssueCandidate,
} from './server/geminiService';

const PORT = Number(process.env.PORT) || 3000;
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = new Set<string>([
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);
if (process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL') {
  try {
    allowedOrigins.add(new URL(process.env.APP_URL).origin);
  } catch {
    // Ignore malformed APP_URL
  }
}

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin) || origin.endsWith('.run.app')) {
        callback(null, true);
      } else {
        callback(new Error('Origin not permitted by CORS policy.'));
      }
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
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

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

// --- Health & Documentation Routes ---
app.get('/api/health', (_req, res) => {
  const geminiConfigured = Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
  );
  res.json({
    status: 'ok',
    service: 'CivicTrack Backend',
    firebaseProjectId: getConfiguredProjectId() || null,
    geminiConfigured,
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
              <strong style="text-transform:uppercase;color:#14532d;font-family:monospace;">${method}</strong>
              <code style="margin-left:8px;font-weight:600;">${route}</code>
              <p style="margin:6px 0 0;color:#475569;font-size:14px;">${meta.summary}</p>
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
      <p style="color:#64748b;">Hybrid Firebase Auth + Cloud Firestore + Express Gemini AI &amp; Upload Validation Gateway. <a href="/api/openapi.json">Download OpenAPI JSON</a></p>
      ${pathsHtml}
    </body>
  </html>`);
});

// --- Authenticated Session Verification ---
app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.authUser });
});

// --- Validated Image Upload & Serving ---
app.post(
  '/api/uploads/image',
  uploadRateLimiter,
  requireAuth,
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

      await fs.promises.writeFile(destination, req.file.buffer);

      res.status(201).json({
        url: `/api/uploads/${filename}`,
        filename,
        mimeType: validation.detectedMime,
        size: req.file.size,
      });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to process image upload.',
      });
    }
  }
);

app.get('/api/uploads/:filename', (req, res) => {
  const { filename } = req.params;
  if (!isSafeUploadFilename(filename)) {
    res.status(400).json({ error: 'Invalid filename format.' });
    return;
  }

  const target = path.resolve(UPLOADS_DIR, filename);
  if (!target.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(target)) {
    res.status(404).json({ error: 'Image not found.' });
    return;
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(target);
});

// --- Server-Side Gemini AI Routes ---
function handleAiError(res: express.Response, error: unknown) {
  if (error instanceof GeminiConfigError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }
  const msg = error instanceof Error ? error.message : 'Gemini AI request failed.';
  const status = msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID') ? 502 : 500;
  res.status(status).json({ error: msg });
}

app.post('/api/ai/categorize', aiRateLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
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

app.post('/api/ai/analyze', aiRateLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const title = sanitizePlainText(req.body?.title, 200);
    const description = sanitizePlainText(req.body?.description, 3000);
    const locationAddress = sanitizePlainText(req.body?.locationAddress, 300);
    const categories = Array.isArray(req.body?.categories)
      ? (req.body.categories as CategoryOption[])
      : [];
    const existingIssues = Array.isArray(req.body?.existingIssues)
      ? (req.body.existingIssues as ExistingIssueCandidate[])
      : [];

    if (title.length < 3 || description.length < 8) {
      res.status(400).json({
        error: 'Provide a descriptive title and issue details before running AI analysis.',
      });
      return;
    }

    const result = await analyzeIssueWithAI({
      title,
      description,
      locationAddress,
      categories,
      existingIssues,
    });
    res.json(result);
  } catch (error) {
    handleAiError(res, error);
  }
});

app.post('/api/ai/similar', aiRateLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const title = sanitizePlainText(req.body?.title, 200);
    const description = sanitizePlainText(req.body?.description, 3000);
    const existingIssues = Array.isArray(req.body?.existingIssues)
      ? (req.body.existingIssues as ExistingIssueCandidate[])
      : [];
    const categories = Array.isArray(req.body?.categories)
      ? (req.body.categories as CategoryOption[])
      : [];

    if (title.length < 3) {
      res.status(400).json({ error: 'Title is required to detect similar issues.' });
      return;
    }

    const analysis = await analyzeIssueWithAI({
      title,
      description: description || title,
      locationAddress: '',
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

app.post('/api/ai/insights', aiRateLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const issues = Array.isArray(req.body?.issues)
      ? (req.body.issues as ExistingIssueCandidate[])
      : [];
    const roleContext = req.body?.roleContext === 'admin' ? 'admin' : 'authority';

    if (issues.length === 0) {
      res.status(400).json({ error: 'At least one issue record is required to generate insights.' });
      return;
    }

    const insights = await generateAuthorityInsightsWithAI({ issues, roleContext });
    res.json(insights);
  } catch (error) {
    handleAiError(res, error);
  }
});

// Multer & CORS JSON error handler
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({ error: `Upload validation error: ${err.message}` });
      return;
    }
    if (err instanceof Error && err.message.includes('CORS')) {
      res.status(403).json({ error: err.message });
      return;
    }
    next(err);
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
