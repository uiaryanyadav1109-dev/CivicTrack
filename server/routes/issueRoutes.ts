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
import { getAdminFirestore } from '../services/adminFirestore';
import {
  createPrivateDraft,
  deletePrivateDraft,
  IssueApiError,
  listPrivateDrafts,
  submitCitizenIssue,
  updatePrivateDraft,
} from '../services/issueSubmissionService';
import {
  getAuthorizedComplaintTimeline,
  recordTimelineTransitionEvent,
  TimelineServiceError,
} from '../services/timelineService';
import {
  getIssueResolutionDetails,
  ResolutionServiceError,
  submitFieldResolution,
  verifyOrDisputeResolution,
} from '../services/resolutionVerificationService';
import { isValidFirestoreDocId, isSafeMediaUrl, sanitizePlainText } from '../validation';
import type { IssueStatus } from '../../src/types/civic';
import type { TimelineEventCategory } from '../../src/utils/timelineLogic';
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

  function requireAdminDb(res: import('express').Response) {
    const db = getAdminFirestore();
    if (!db) {
      res.status(503).json({
        error:
          'Server-side Firestore Admin SDK is not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS on the backend.',
      });
      return null;
    }
    return db;
  }

  /**
   * Server-mediated final complaint submission using Firebase Admin SDK.
   */
  router.post(
    '/issues',
    authorityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const result = await submitCitizenIssue({
          db,
          uid: req.authUser!.uid,
          userName: req.authUser!.name,
          input: req.body ?? {},
        });
        res.status(result.deduplicated ? 200 : 201).json(result);
      } catch (err) {
        if (err instanceof IssueApiError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to submit complaint.',
        });
      }
    }
  );

  /**
   * Private cloud draft endpoints (stored in `issue_drafts`, isolated by authenticated UID).
   */
  router.post(
    '/issues/drafts',
    authorityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const draft = await createPrivateDraft({
          db,
          uid: req.authUser!.uid,
          input: (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>,
        });
        res.status(201).json({ draft });
      } catch (err) {
        const status = err instanceof IssueApiError ? err.statusCode : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Failed to save draft.',
        });
      }
    }
  );

  router.get(
    '/issues/drafts',
    authorityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const drafts = await listPrivateDrafts({ db, uid: req.authUser!.uid });
        res.json({ drafts });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to load drafts.',
        });
      }
    }
  );

  router.patch(
    '/issues/drafts/:id',
    authorityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const draft = await updatePrivateDraft({
          db,
          uid: req.authUser!.uid,
          draftId: String(req.params.id || ''),
          input: (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>,
        });
        res.json({ draft });
      } catch (err) {
        const status = err instanceof IssueApiError ? err.statusCode : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Failed to update draft.',
        });
      }
    }
  );

  router.delete(
    '/issues/drafts/:id',
    authorityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        await deletePrivateDraft({
          db,
          uid: req.authUser!.uid,
          draftId: String(req.params.id || ''),
        });
        res.json({ deleted: true });
      } catch (err) {
        const status = err instanceof IssueApiError ? err.statusCode : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Failed to delete draft.',
        });
      }
    }
  );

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

  /**
   * Smart Complaint Tracking Timeline (Role-filtered, Paginated, Transactional).
   */
  router.get(
    '/issues/:id/timeline',
    authorityRateLimiter,
    requireAuth,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const issueId = sanitizePlainText(req.params.id, 128);
        if (!isValidFirestoreDocId(issueId)) {
          res.status(400).json({ error: 'Invalid issue identifier.' });
          return;
        }
        const { actor } = await resolveAuthorityActor(req);
        const categoryRaw = String(req.query.category || 'all') as TimelineEventCategory;
        const limit = Number(req.query.limit) || 50;
        const offset = Number(req.query.offset) || 0;
        const result = await getAuthorizedComplaintTimeline({
          db,
          issueId,
          actor: {
            uid: actor.uid,
            name: req.authUser!.name || 'User',
            role: actor.role,
            departmentId: actor.departmentId,
            authorityLevel: actor.authorityLevel,
          },
          category: categoryRaw,
          limit,
          offset,
        });
        res.json(result);
      } catch (err) {
        if (err instanceof TimelineServiceError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Unable to load complaint timeline.',
        });
      }
    }
  );

  router.post(
    '/issues/:id/timeline/events',
    authorityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const issueId = sanitizePlainText(req.params.id, 128);
        if (!isValidFirestoreDocId(issueId)) {
          res.status(400).json({ error: 'Invalid issue identifier.' });
          return;
        }
        const { actor } = await resolveAuthorityActor(req);
        const result = await recordTimelineTransitionEvent({
          db,
          issueId,
          actor: {
            uid: actor.uid,
            name: req.authUser!.name || 'User',
            role: actor.role,
            departmentId: actor.departmentId,
            authorityLevel: actor.authorityLevel,
          },
          nextStatus: String(req.body?.nextStatus || '') as IssueStatus,
          remarks: String(req.body?.remarks || ''),
          visibility: req.body?.visibility === 'internal_authority' ? 'internal_authority' : 'public',
          idempotencyKey:
            typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey : undefined,
        });
        res.status(result.deduplicated ? 200 : 201).json(result);
      } catch (err) {
        if (err instanceof TimelineServiceError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Unable to record timeline event.',
        });
      }
    }
  );

  /**
   * Resolution Submission & Citizen Verification APIs.
   */
  router.get(
    '/issues/:id/resolution',
    authorityRateLimiter,
    requireAuth,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const issueId = sanitizePlainText(req.params.id, 128);
        if (!isValidFirestoreDocId(issueId)) {
          res.status(400).json({ error: 'Invalid issue identifier.' });
          return;
        }
        const { actor } = await resolveAuthorityActor(req);
        const data = await getIssueResolutionDetails({
          db,
          issueId,
          actor: {
            uid: actor.uid,
            name: req.authUser!.name || 'User',
            role: actor.role,
            departmentId: actor.departmentId,
            authorityLevel: actor.authorityLevel,
          },
        });
        res.json(data);
      } catch (err) {
        if (err instanceof ResolutionServiceError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Unable to load resolution details.',
        });
      }
    }
  );

  router.post(
    '/issues/:id/resolution',
    authorityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const issueId = sanitizePlainText(req.params.id, 128);
        if (!isValidFirestoreDocId(issueId)) {
          res.status(400).json({ error: 'Invalid issue identifier.' });
          return;
        }
        const { actor } = await resolveAuthorityActor(req);
        const result = await submitFieldResolution({
          db,
          issueId,
          actor: {
            uid: actor.uid,
            name: req.authUser!.name || 'Officer',
            role: actor.role,
            departmentId: actor.departmentId,
            authorityLevel: actor.authorityLevel,
          },
          workSummary: String(req.body?.workSummary || ''),
          workPerformed: String(req.body?.workPerformed || ''),
          actionTaken: typeof req.body?.actionTaken === 'string' ? req.body.actionTaken : undefined,
          materialsUsed:
            typeof req.body?.materialsUsed === 'string' ? req.body.materialsUsed : undefined,
          remainingWork:
            typeof req.body?.remainingWork === 'string' ? req.body.remainingWork : undefined,
          afterImageUrls: Array.isArray(req.body?.afterImageUrls) ? req.body.afterImageUrls : [],
          beforeImageUrl:
            typeof req.body?.beforeImageUrl === 'string' ? req.body.beforeImageUrl : undefined,
          idempotencyKey:
            typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey : undefined,
        });
        res.status(result.deduplicated ? 200 : 201).json(result);
      } catch (err) {
        if (err instanceof ResolutionServiceError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Unable to submit resolution.',
        });
      }
    }
  );

  router.post(
    '/issues/:id/verify-resolution',
    authorityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const issueId = sanitizePlainText(req.params.id, 128);
        if (!isValidFirestoreDocId(issueId)) {
          res.status(400).json({ error: 'Invalid issue identifier.' });
          return;
        }
        const { actor } = await resolveAuthorityActor(req);
        const decision = req.body?.decision === 'dispute' ? 'dispute' : 'confirm';
        const result = await verifyOrDisputeResolution({
          db,
          issueId,
          actor: {
            uid: actor.uid,
            name: req.authUser!.name || 'Citizen',
            role: actor.role,
            departmentId: actor.departmentId,
            authorityLevel: actor.authorityLevel,
          },
          decision,
          reason: typeof req.body?.reason === 'string' ? req.body.reason : undefined,
          rating: typeof req.body?.rating === 'number' ? req.body.rating : undefined,
          feedback: typeof req.body?.feedback === 'string' ? req.body.feedback : undefined,
          counterEvidenceUrls: Array.isArray(req.body?.counterEvidenceUrls)
            ? req.body.counterEvidenceUrls
            : undefined,
          idempotencyKey:
            typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey : undefined,
        });
        res.status(result.deduplicated ? 200 : 201).json(result);
      } catch (err) {
        if (err instanceof ResolutionServiceError) {
          res.status(err.statusCode).json({ error: err.message });
          return;
        }
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Unable to verify resolution.',
        });
      }
    }
  );

  return router;
}
