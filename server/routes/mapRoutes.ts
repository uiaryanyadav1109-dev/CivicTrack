import { Router } from 'express';
import type express from 'express';
import {
  AuthTokenError,
  requireAuth,
  type AuthenticatedRequest,
} from '../authMiddleware';
import { fetchIssuesFromFirestoreRest } from '../firestorePublicReader';
import {
  buildSpatialQueryResult,
  computeAreaSummaries,
  geocodeAddressNominatim,
  getIndiaBoundaryReference,
  reverseGeocodeNominatim,
  SpatialQueryError,
  toPhotoEvidencePoints,
  validateBoundsQuery,
  validateCoordinateQuery,
} from '../geoSpatial';
import { buildHeatmapCells, filterIssuesSpatial } from '../../src/utils/geoLogic';
import {
  resolveAuthorityActor,
  resolveOptionalAuthorityContext,
} from '../middleware/accountGuard';
import { geocodeRateLimiter, mapReadRateLimiter } from '../middleware/rateLimiters';
import { sanitizeInternalErrorMessage, sanitizePlainText } from '../validation';

function handleSpatialError(res: express.Response, error: unknown) {
  if (error instanceof SpatialQueryError || error instanceof AuthTokenError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }
  res.status(500).json({
    error: sanitizeInternalErrorMessage(error, 'Geospatial query failed.', process.env.NODE_ENV),
  });
}

export function createMapRouter(): Router {
  const router = Router();

  router.get('/map/issues', mapReadRateLimiter, async (req, res) => {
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

  router.get('/map/issues/bounds', mapReadRateLimiter, async (req, res) => {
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

  router.get('/map/issues/nearby', mapReadRateLimiter, async (req, res) => {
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

  router.get('/map/areas/summary', mapReadRateLimiter, async (_req, res) => {
    try {
      const { issues, source } = await fetchIssuesFromFirestoreRest();
      const summary = computeAreaSummaries(issues);
      res.json({ ...summary, source, totalIssues: issues.length });
    } catch (error) {
      handleSpatialError(res, error);
    }
  });

  router.get('/map/boundaries', mapReadRateLimiter, (_req, res) => {
    res.json(getIndiaBoundaryReference());
  });

  router.get(
    '/map/photo-evidence',
    mapReadRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const { actor } = await resolveAuthorityActor(req);
        if (actor.isActive === false) {
          res.status(403).json({ error: 'Account is deactivated.' });
          return;
        }
        if (actor.role !== 'authority' && actor.role !== 'admin') {
          res.status(403).json({
            error: 'Authority or Administrator role required for photo evidence GIS inspection.',
          });
          return;
        }
        const { issues, source } = await fetchIssuesFromFirestoreRest();
        const scoped =
          actor.role === 'authority' && actor.departmentId
            ? issues.filter(
                (i) => !i.assignedDepartmentId || i.assignedDepartmentId === actor.departmentId
              )
            : issues;
        const points = toPhotoEvidencePoints(scoped);
        res.json({ source, total: points.length, points });
      } catch (error) {
        handleSpatialError(res, error);
      }
    }
  );

  router.get('/map/heatmap', mapReadRateLimiter, async (req, res) => {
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

  router.get('/map/geocode', geocodeRateLimiter, async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const limit = Number(req.query.limit) || 5;
      const suggestions = await geocodeAddressNominatim(q, limit);
      res.json({ suggestions });
    } catch (error) {
      handleSpatialError(res, error);
    }
  });

  router.get('/map/reverse', geocodeRateLimiter, async (req, res) => {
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

  return router;
}
