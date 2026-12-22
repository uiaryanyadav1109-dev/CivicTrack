import express from 'express';
import cors from 'cors';
import { getConfiguredProjectId } from './authMiddleware';
import { isOriginAllowed, validateServerEnv, type EnvValidationReport } from './env';
import { globalErrorHandler } from './middleware/errorHandler';
import { requestLoggerMiddleware } from './middleware/requestLogger';
import { attachRequestId } from './services/logger';
import { createHealthRouter } from './routes/healthRoutes';
import { createAuthRouter } from './routes/authRoutes';
import { createMediaRouter } from './routes/mediaRoutes';
import { createMapRouter } from './routes/mapRoutes';
import { createAiRouter } from './routes/aiRoutes';
import { createIssueRouter } from './routes/issueRoutes';
import { createAuthorityRouter } from './routes/authorityRoutes';
import { createAnalyticsRouter } from './routes/analyticsRoutes';
import { createNotificationRouter } from './routes/notificationRoutes';
import { createSettingsRouter } from './routes/settingsRoutes';
import { createSlaRouter } from './routes/slaRoutes';
import { createReportRouter } from './routes/reportRoutes';

function extractExtraTileOrigins(): string[] {
  const candidates = [
    process.env.VITE_MAP_TILE_URL,
    process.env.VITE_MAP_LIGHT_TILE_URL,
    process.env.VITE_MAP_DARK_TILE_URL,
    process.env.VITE_MAP_TERRAIN_TILE_URL,
    process.env.VITE_MAP_SATELLITE_TILE_URL,
    process.env.VITE_MAP_HYBRID_TILE_URL,
    process.env.VITE_MAP_HYBRID_LABELS_URL,
  ];
  const out = new Set<string>();
  for (const raw of candidates) {
    if (!raw) continue;
    try {
      const cleaned = raw.replace('{s}', 'a').replace('{z}', '1').replace('{x}', '1').replace('{y}', '1').replace('{r}', '');
      const u = new URL(cleaned);
      if (u.protocol === 'https:') {
        out.add(u.origin);
      }
    } catch {
      // Ignore invalid optional URL template
    }
  }
  return Array.from(out);
}

export interface CreateAppOptions {
  uploadsDir?: string;
  envReport?: EnvValidationReport;
}

export function createApp(options: CreateAppOptions = {}): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const envReport =
    options.envReport ??
    validateServerEnv(process.env, getConfiguredProjectId() || null);

  app.use(attachRequestId);
  app.use(requestLoggerMiddleware);

  // HTTP Security Headers compatible with Leaflet multi-basemap tiles, Google Fonts, Firebase Auth popups, and iframe preview
  app.use((req, res, next) => {
    const isProd = process.env.NODE_ENV === 'production';
    const scriptSrc = isProd
      ? "script-src 'self' https://apis.google.com https://accounts.google.com"
      : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://accounts.google.com";
    const extraTileOrigins = extractExtraTileOrigins().join(' ');
    const imgSources = [
      "'self'",
      'data:',
      'blob:',
      'https://tile.openstreetmap.org',
      'https://*.tile.openstreetmap.org',
      'https://*.basemaps.cartocdn.com',
      'https://*.opentopomap.org',
      'https://server.arcgisonline.com',
      'https://api.maptiler.com',
      'https://*.maptiler.com',
      'https://*.googleusercontent.com',
      extraTileOrigins,
    ]
      .filter(Boolean)
      .join(' ');

    const csp = [
      "default-src 'self'",
      scriptSrc,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      `img-src ${imgSources}`,
      "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com wss://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://nominatim.openstreetmap.org",
      "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com",
      "frame-ancestors 'self'",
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

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      const hostHeader = req.get('host');
      let isSameOrigin = false;
      if (origin && hostHeader) {
        try {
          isSameOrigin = new URL(origin).host === hostHeader;
        } catch {
          isSameOrigin = false;
        }
      }

      if (
        isSameOrigin ||
        isOriginAllowed(origin, envReport.allowedOrigins, process.env.NODE_ENV)
      ) {
        callback(null, {
          origin: true,
          credentials: false,
          methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
          allowedHeaders: ['Content-Type', 'Authorization'],
        });
      } else {
        callback(new Error('Origin not permitted by CORS policy.'));
      }
    })
  );

  app.use(express.json({ limit: '1mb' }));

  const mountApi = () => {
    const apiRouter = express.Router();
    apiRouter.use((req, res, next) => {
      if (!req.path.startsWith('/uploads/')) {
        res.setHeader('Cache-Control', 'no-store');
      }
      next();
    });
    apiRouter.use(createHealthRouter());
    apiRouter.use(createAuthRouter());
    apiRouter.use(createMediaRouter(options.uploadsDir));
    apiRouter.use(createMapRouter());
    apiRouter.use(createAiRouter());
    apiRouter.use(createIssueRouter());
    apiRouter.use(createAuthorityRouter());
    apiRouter.use(createAnalyticsRouter());
    apiRouter.use(createNotificationRouter());
    apiRouter.use(createSettingsRouter());
    apiRouter.use(createSlaRouter());
    apiRouter.use(createReportRouter(options.uploadsDir));
    return apiRouter;
  };

  // Dual versioned & unversioned mounting ensures backward compatibility alongside /api/v1
  const router = mountApi();
  app.use('/api/v1', router);
  app.use('/api', router);

  app.use(globalErrorHandler);
  return app;
}
