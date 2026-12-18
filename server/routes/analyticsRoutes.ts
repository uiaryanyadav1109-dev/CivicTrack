import { Router } from 'express';
import type express from 'express';
import {
  AuthTokenError,
  requireAuth,
  requireVerifiedEmail,
  verifyFirebaseIdToken,
  type AuthenticatedRequest,
} from '../authMiddleware';
import {
  AnalyticsQueryError,
  getAuthorizedAnalyticsService,
  getPublicAnalyticsService,
  getTrendsAnalyticsService,
  invalidateAnalyticsCache,
  parseAnalyticsFiltersFromQuery,
} from '../analyticsService';
import { resolveActorRoleFromToken } from '../firestorePublicReader';
import { generateAnalyticsInsightsWithAI } from '../geminiService';
import {
  requireActiveAccount,
  resolveAuthorityActor,
  resolveOptionalAnalyticsActor,
} from '../middleware/accountGuard';
import { aiRateLimiter, analyticsRateLimiter } from '../middleware/rateLimiters';
import { sanitizeInternalErrorMessage } from '../validation';
import { buildAnalyticsCsv } from '../../src/utils/analyticsLogic';
import { handleAiError } from './aiRoutes';

function handleAnalyticsError(res: express.Response, error: unknown) {
  if (error instanceof AnalyticsQueryError || error instanceof AuthTokenError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }
  res.status(500).json({
    error: sanitizeInternalErrorMessage(
      error,
      'Analytics computation failed.',
      process.env.NODE_ENV
    ),
  });
}

export function createAnalyticsRouter(): Router {
  const router = Router();

  router.get('/analytics/public', analyticsRateLimiter, async (req, res) => {
    try {
      const filters = parseAnalyticsFiltersFromQuery(req.query as Record<string, unknown>);
      const payload = await getPublicAnalyticsService({ filters });
      res.json(payload);
    } catch (error) {
      handleAnalyticsError(res, error);
    }
  });

  router.get('/analytics/trends', analyticsRateLimiter, async (req, res) => {
    try {
      const filters = parseAnalyticsFiltersFromQuery(req.query as Record<string, unknown>);
      const actor = await resolveOptionalAnalyticsActor(req);
      const payload = await getTrendsAnalyticsService({ filters, actor });
      res.json(payload);
    } catch (error) {
      handleAnalyticsError(res, error);
    }
  });

  router.get(
    '/analytics/admin',
    analyticsRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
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
    }
  );

  router.get(
    '/analytics/departments',
    analyticsRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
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
    }
  );

  router.get(
    '/analytics/officers',
    analyticsRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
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
    }
  );

  router.post(
    '/analytics/ai-summary',
    aiRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      try {
        const { actor, idToken } = await resolveAuthorityActor(req);
        if (actor.role !== 'admin' && actor.role !== 'authority') {
          res.status(403).json({
            error:
              'Authority or Administrator access required to generate analytics briefings.',
          });
          return;
        }

        const filters = parseAnalyticsFiltersFromQuery(
          (req.body?.filters ?? {}) as Record<string, unknown>
        );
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

  router.get('/analytics/export', analyticsRateLimiter, async (req, res) => {
    try {
      const scope = req.query.scope === 'executive' ? 'executive' : 'public';
      const format = req.query.format === 'json' ? 'json' : 'csv';
      const filters = parseAnalyticsFiltersFromQuery(req.query as Record<string, unknown>);

      let payload;
      if (scope === 'executive') {
        const header = req.headers.authorization;
        if (!header || !header.startsWith('Bearer ')) {
          res.status(401).json({
            error: 'Authentication required for executive analytics export.',
          });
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
          res.status(403).json({
            error: 'Authority or Administrator role required for executive export.',
          });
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
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="civictrack-${scope}-report.json"`
        );
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.json(payload);
        return;
      }

      const csv = buildAnalyticsCsv(payload, scope);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="civictrack-${scope}-analytics.csv"`
      );
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(csv);
    } catch (error) {
      handleAnalyticsError(res, error);
    }
  });

  router.post(
    '/analytics/cache/invalidate',
    analyticsRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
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
    }
  );

  return router;
}
