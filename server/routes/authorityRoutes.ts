import { Router } from 'express';
import type express from 'express';
import {
  AuthTokenError,
  requireAuth,
  type AuthenticatedRequest,
} from '../authMiddleware';
import {
  AuthorityOpError,
  validateAdminDepartmentMutation,
  validateAssignmentRequest,
  validateEscalationSubmission,
  validateInspectionSubmission,
  validateInternalNoteSubmission,
  validatePlatformSettingsInput,
  validateStatusAndPriorityUpdate,
} from '../authorityOps';
import { invalidateAnalyticsCache } from '../analyticsService';
import {
  fetchAuthorityMemberRest,
  fetchCollectionRest,
  fetchDepartmentByIdRest,
  fetchDocRest,
  fetchIssuesFromFirestoreRest,
  fetchPlatformSettingsRest,
  mapRestRecordToIssue,
} from '../firestorePublicReader';
import { resolveAuthorityActor } from '../middleware/accountGuard';
import { authorityRateLimiter } from '../middleware/rateLimiters';
import { isValidFirestoreDocId, sanitizeInternalErrorMessage, sanitizePlainText } from '../validation';
import { computeAuthorityMetrics, evaluateEscalationTriggers } from '../../src/utils/authorityLogic';

function handleAuthorityOpError(res: express.Response, error: unknown) {
  if (error instanceof AuthorityOpError || error instanceof AuthTokenError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }
  res.status(500).json({
    error: sanitizeInternalErrorMessage(
      error,
      'Authority operation validation failed.',
      process.env.NODE_ENV
    ),
  });
}

export function createAuthorityRouter(): Router {
  const router = Router();

  router.get(
    '/authority/workspace',
    authorityRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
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
          ? issues.filter(
              (i) => !i.assignedDepartmentId || i.assignedDepartmentId === scopedDepartmentId
            )
          : issues;

        const metrics = computeAuthorityMetrics({
          issues: scopedIssues,
          inspections: rawInspections as never,
          escalations: rawEscalations as never,
          settings,
          departmentId: scopedDepartmentId,
        });
        const escalationAlerts = evaluateEscalationTriggers(scopedIssues, settings).filter(
          (alert) =>
            !scopedDepartmentId ||
            alert.departmentId === scopedDepartmentId ||
            alert.departmentId === 'unassigned'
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
    }
  );

  router.post(
    '/authority/issues/:id/assign',
    authorityRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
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
        const departmentId =
          sanitizePlainText(req.body?.departmentId, 128) || actor.departmentId || '';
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
    }
  );

  router.post(
    '/authority/issues/:id/status',
    authorityRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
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
    }
  );

  router.post(
    '/authority/issues/:id/inspect',
    authorityRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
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
    }
  );

  router.post(
    '/authority/issues/:id/notes',
    authorityRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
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
    }
  );

  router.post(
    '/authority/issues/:id/escalate',
    authorityRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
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
    }
  );

  router.post(
    '/authority/issues/:id/resolve',
    authorityRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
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
    }
  );

  router.post(
    '/admin/departments/validate',
    authorityRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const { actor } = await resolveAuthorityActor(req);
        const action = (['create', 'update', 'deactivate', 'delete'].includes(
          String(req.body?.action)
        )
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
    }
  );

  router.put(
    '/admin/settings/validate',
    authorityRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const { actor } = await resolveAuthorityActor(req);
        const validated = validatePlatformSettingsInput(
          actor,
          (req.body ?? {}) as Record<string, unknown>
        );
        invalidateAnalyticsCache();
        res.json({ valid: true, validated });
      } catch (error) {
        handleAuthorityOpError(res, error);
      }
    }
  );

  return router;
}
