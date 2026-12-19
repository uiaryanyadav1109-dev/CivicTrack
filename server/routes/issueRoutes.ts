import { Router } from 'express';
import {
  requireAuth,
  requireVerifiedEmail,
  type AuthenticatedRequest,
} from '../authMiddleware';
import {
  fetchCollectionRest,
  fetchDocRest,
  fetchIssuesFromFirestoreRest,
  mapRestRecordToIssue,
} from '../firestorePublicReader';
import { recommendDepartmentWithAI } from '../geminiService';
import { requireActiveAccount, resolveAuthorityActor } from '../middleware/accountGuard';
import { aiRateLimiter, authorityRateLimiter } from '../middleware/rateLimiters';
import { evaluateIssueAbuseRisk } from '../services/abuseGuard';
import {
  isSafeMediaUrl,
  isValidFirestoreDocId,
  sanitizePlainText,
} from '../validation';
import { DEFAULT_DEPARTMENTS } from '../../src/utils/civicLogic';
import {
  buildNearestNeighborRoute,
  haversineDistanceKm,
  isValidCoordinatePair,
} from '../../src/utils/geoLogic';
import { isValidIndianPinCode } from '../../src/utils/indiaGeo';
import { handleAiError } from './aiRoutes';

export function createIssueRouter(): Router {
  const router = Router();

  /**
   * Server-side pre-validation for citizen complaint drafts before Firestore write.
   */
  router.post(
    '/issues/validate',
    authorityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    (req: AuthenticatedRequest, res) => {
      const title = sanitizePlainText(req.body?.title, 160);
      const description = sanitizePlainText(req.body?.description, 4000);
      const categoryId = sanitizePlainText(req.body?.categoryId, 128);
      const areaWard = sanitizePlainText(req.body?.areaWard, 100);
      const pinCode = sanitizePlainText(req.body?.pinCode, 10);
      const whenStarted = sanitizePlainText(req.body?.whenStarted, 100);
      const isOngoing =
        typeof req.body?.isOngoing === 'boolean' ? req.body.isOngoing : undefined;
      const latitude = Number(req.body?.latitude);
      const longitude = Number(req.body?.longitude);
      const imageUrls = Array.isArray(req.body?.imageUrls) ? req.body.imageUrls : [];

      const errors: string[] = [];
      if (title.length < 5) errors.push('Title must be at least 5 characters.');
      if (description.length < 15) errors.push('Description must be at least 15 characters.');
      if (!categoryId) errors.push('Category identifier is required.');
      if (!areaWard || areaWard.length < 2) errors.push('Ward or area name is required.');
      if (!isValidCoordinatePair(latitude, longitude)) {
        errors.push('Valid latitude and longitude coordinates are required.');
      }
      if (pinCode && !isValidIndianPinCode(pinCode)) {
        errors.push('PIN code must be a valid 6-digit Indian PIN code.');
      }
      if (imageUrls.length > 5 || imageUrls.some((u: unknown) => !isSafeMediaUrl(u))) {
        errors.push('One or more attached media URLs failed security validation.');
      }

      if (errors.length > 0) {
        res.status(400).json({ valid: false, errors });
        return;
      }

      const abuseAssessment = evaluateIssueAbuseRisk({
        title,
        description,
        uid: req.authUser?.uid,
      });

      res.json({
        valid: true,
        abuseAssessment,
        normalized: {
          title,
          description,
          categoryId,
          areaWard,
          pinCode: pinCode || undefined,
          whenStarted: whenStarted || undefined,
          isOngoing,
          latitude: Number(latitude.toFixed(6)),
          longitude: Number(longitude.toFixed(6)),
        },
      });
    }
  );

  /**
   * AI Department Routing Recommendation for a stored or draft complaint.
   */
  router.post(
    '/issues/:id/recommend-department',
    aiRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      try {
        const issueId = sanitizePlainText(req.params.id, 128);
        if (!isValidFirestoreDocId(issueId)) {
          res.status(400).json({ error: 'Invalid issue identifier.' });
          return;
        }

        const idToken = (req.headers.authorization || '').slice('Bearer '.length).trim();
        let title = sanitizePlainText(req.body?.title, 200);
        let description = sanitizePlainText(req.body?.description, 2500);
        let categoryName = sanitizePlainText(req.body?.categoryName, 100);
        let areaWard = sanitizePlainText(req.body?.areaWard, 120);

        if (!title || !description) {
          const docRaw = await fetchDocRest(`issues/${encodeURIComponent(issueId)}`, idToken);
          if (!docRaw) {
            res.status(404).json({ error: 'Complaint record not found.' });
            return;
          }
          const issue = mapRestRecordToIssue(docRaw);
          title = title || issue.title;
          description = description || issue.description;
          categoryName = categoryName || issue.categoryName;
          areaWard = areaWard || issue.areaWard;
        }

        const deptDocs = await fetchCollectionRest('departments', idToken, 40);
        const departments =
          deptDocs.length > 0
            ? deptDocs.map((d) => ({
                id: String(d.id ?? ''),
                departmentName: String(d.departmentName ?? ''),
                description: d.description ? String(d.description) : '',
              }))
            : DEFAULT_DEPARTMENTS.map((d) => ({
                id: d.id,
                departmentName: d.departmentName,
                description: d.description,
              }));

        const recommendation = await recommendDepartmentWithAI({
          title,
          description,
          categoryName,
          areaWard,
          departments,
        });
        res.json(recommendation);
      } catch (error) {
        handleAiError(res, error);
      }
    }
  );

  /**
   * Field Officer Active Tasks & Nearest-Neighbor Inspection Route.
   */
  router.get(
    '/field-officer/tasks',
    authorityRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const { actor } = await resolveAuthorityActor(req);
        if (actor.isActive === false) {
          res.status(403).json({ error: 'Account is deactivated.' });
          return;
        }
        if (actor.role !== 'authority' && actor.role !== 'admin') {
          res.status(403).json({ error: 'Authority or Administrator access required.' });
          return;
        }

        const { issues, source } = await fetchIssuesFromFirestoreRest();
        const deptScoped =
          actor.role === 'authority' && actor.departmentId
            ? issues.filter(
                (i) => !i.assignedDepartmentId || i.assignedDepartmentId === actor.departmentId
              )
            : issues;

        const assignedToMe = deptScoped.filter((i) => i.assignedAuthorityId === actor.uid);
        const activePool = assignedToMe.length > 0 ? assignedToMe : deptScoped;

        const originLat = Number(req.query.lat);
        const originLng = Number(req.query.lng);
        const origin = isValidCoordinatePair(originLat, originLng)
          ? { latitude: originLat, longitude: originLng }
          : undefined;

        const route = buildNearestNeighborRoute(activePool, origin, 10);
        const formattedStops = route.stops.map((stopIssue, idx) => {
          let distanceFromPrevKm = 0;
          if (idx > 0) {
            const prev = route.stops[idx - 1];
            distanceFromPrevKm = haversineDistanceKm(
              prev.latitude,
              prev.longitude,
              stopIssue.latitude,
              stopIssue.longitude
            );
          } else if (origin) {
            distanceFromPrevKm = haversineDistanceKm(
              origin.latitude,
              origin.longitude,
              stopIssue.latitude,
              stopIssue.longitude
            );
          }
          return {
            stopNumber: idx + 1,
            issue: stopIssue,
            distanceFromPrevKm,
          };
        });

        res.json({
          source,
          actorUid: actor.uid,
          authorityLevel: actor.authorityLevel ?? 'officer',
          departmentId: actor.departmentId ?? null,
          assignedCount: assignedToMe.length,
          openTasksCount: formattedStops.length,
          estimatedRouteDistanceKm: route.totalDistanceKm,
          stops: formattedStops,
        });
      } catch (error) {
        res.status(500).json({
          error: error instanceof Error ? error.message : 'Unable to load field officer tasks.',
        });
      }
    }
  );

  return router;
}
