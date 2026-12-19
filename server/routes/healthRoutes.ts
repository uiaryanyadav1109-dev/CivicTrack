import { Router } from 'express';
import { getConfiguredProjectId } from '../authMiddleware';
import { isValidMapTilerKey } from '../../src/utils/mapConfig';
import { getSafeEnvDiagnostics, validateServerEnv } from '../env';
import { isGeniffyConfigured } from '../services/geniffyService';
import { buildOpenApiSpec, escapeHtml } from '../validation';

export function createHealthRouter(): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    if (process.env.NODE_ENV === 'production') {
      res.json({
        status: 'ok',
        service: 'CivicTrack Backend',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const safeDiagnostics = getSafeEnvDiagnostics(
      validateServerEnv(process.env, getConfiguredProjectId() || null)
    );
    res.json({
      status: 'ok',
      service: 'CivicTrack Backend',
      version: '1.0.0',
      firebaseProjectId: getConfiguredProjectId() || null,
      geminiConfigured: safeDiagnostics.geminiConfigured,
      geniffyConfigured: isGeniffyConfigured(),
      emailConfigured: safeDiagnostics.emailConfigured,
      mapProviderMode: isValidMapTilerKey(process.env.VITE_MAPTILER_KEY)
        ? 'maptiler_enhanced'
        : 'esri_opentopo',
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/openapi.json', (req, res) => {
    if (process.env.NODE_ENV === 'production') {
      res.status(404).json({ error: 'Not found.' });
      return;
    }
    const rawHost = req.get('host') || 'localhost:3000';
    const safeHost = /^[a-zA-Z0-9.:-]+$/.test(rawHost) ? rawHost : 'localhost:3000';
    const baseUrl =
      process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
        ? process.env.APP_URL
        : `${req.protocol}://${safeHost}`;
    res.json(buildOpenApiSpec(baseUrl));
  });

  router.get('/docs', (_req, res) => {
    if (process.env.NODE_ENV === 'production') {
      res.status(404).json({ error: 'Not found.' });
      return;
    }
    const spec = buildOpenApiSpec('');
    const pathsHtml = Object.entries(spec.paths)
      .map(([route, methods]) =>
        Object.entries(methods as Record<string, { summary: string }>)
          .map(
            ([method, meta]) =>
              `<div style="margin:12px 0;padding:12px 16px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;">
                <strong style="text-transform:uppercase;color:#14532d;font-family:monospace;">${escapeHtml(method)}</strong>
                <code style="margin-left:8px;font-weight:600;">${escapeHtml(route)}</code>
                <p style="margin:6px 0 0;color:#475569;font-size:14px;">${escapeHtml(meta.summary)}</p>
              </div>`
          )
          .join('')
      )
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

  return router;
}
