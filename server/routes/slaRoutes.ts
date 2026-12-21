import { Router } from 'express';
import {
  requireAuth,
  requireVerifiedEmail,
  type AuthenticatedRequest,
} from '../authMiddleware';
import { requireActiveAccount, resolveAuthorityActor } from '../middleware/accountGuard';
import { authorityRateLimiter } from '../middleware/rateLimiters';
import { getAdminFirestore } from '../services/adminFirestore';
import {
  listSlaPolicies,
  listSlaPolicyVersions,
  mapAdminDocToIssue,
  pauseIssueSla,
  resumeIssueSla,
  runSlaEscalationJob,
  SlaEngineError,
  upsertSlaPolicy,
} from '../services/slaEngineService';
import {
  buildSlaDashboardSummary,
  evaluateIssueSlaLifecycle,
} from '../../src/utils/slaLogic';
import { isValidFirestoreDocId, sanitizePlainText } from '../validation';
import type { EscalationRecord } from '../../src/types/civic';

export function createSlaRouter(): Router {
  const router = Router();

  function requireAdminDb(res: import('express').Response) {
    const db = getAdminFirestore();
    if (!db) {
      res.status(503).json({
        error:
          'Server-side Firestore Admin SDK is not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS.',
      });
      return null;
    }
    return db;
  }

  router.get(
    '/sla/policies',
    authorityRateLimiter,
    requireAuth,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const { actor } = await resolveAuthorityActor(req);
        if (actor.role !== 'admin' && actor.role !== 'authority') {
          res.status(403).json({ error: 'Authority or Administrator access required.' });
          return;
        }
        const policies = await listSlaPolicies(db);
        res.json({ policies });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to load SLA policies.',
        });
      }
    }
  );

  router.post(
    '/sla/policies',
    authorityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const { actor } = await resolveAuthorityActor(req);
        if (actor.role !== 'admin') {
          res.status(403).json({ error: 'Only platform administrators can create SLA policies.' });
          return;
        }
        const result = await upsertSlaPolicy({
          db,
          actorUid: actor.uid,
          actorName: req.authUser!.name || 'Administrator',
          input: (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>,
        });
        res.status(201).json(result);
      } catch (err) {
        const status = err instanceof SlaEngineError ? err.statusCode : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Failed to create SLA policy.',
        });
      }
    }
  );

  router.patch(
    '/sla/policies/:id',
    authorityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const { actor } = await resolveAuthorityActor(req);
        if (actor.role !== 'admin') {
          res.status(403).json({ error: 'Only platform administrators can update SLA policies.' });
          return;
        }
        const result = await upsertSlaPolicy({
          db,
          actorUid: actor.uid,
          actorName: req.authUser!.name || 'Administrator',
          policyId: String(req.params.id || ''),
          input: (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>,
        });
        res.json(result);
      } catch (err) {
        const status = err instanceof SlaEngineError ? err.statusCode : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Failed to update SLA policy.',
        });
      }
    }
  );

  router.get(
    '/sla/policies/:id/versions',
    authorityRateLimiter,
    requireAuth,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const { actor } = await resolveAuthorityActor(req);
        if (actor.role !== 'admin') {
          res.status(403).json({ error: 'Administrator access required.' });
          return;
        }
        const versions = await listSlaPolicyVersions(db, String(req.params.id || ''));
        res.json({ versions });
      } catch (err) {
        const status = err instanceof SlaEngineError ? err.statusCode : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Failed to load policy versions.',
        });
      }
    }
  );

  router.get(
    '/sla/dashboard',
    authorityRateLimiter,
    requireAuth,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const { actor } = await resolveAuthorityActor(req);
        if (actor.role !== 'admin' && actor.role !== 'authority') {
          res.status(403).json({ error: 'Authority or Administrator access required.' });
          return;
        }

        const [issuesSnap, escSnap] = await Promise.all([
          db.collection('issues').limit(500).get(),
          db.collection('escalations').limit(300).get(),
        ]);

        let issues = issuesSnap.docs.map((d) =>
          mapAdminDocToIssue(d.id, d.data() as Record<string, unknown>)
        );

        // Enforce strict department/org scoping for non-admin authority actors
        if (actor.role === 'authority' && actor.departmentId) {
          issues = issues.filter(
            (i) => !i.assignedDepartmentId || i.assignedDepartmentId === actor.departmentId
          );
        }

        const departmentFilter = sanitizePlainText(req.query.departmentId, 128);
        const categoryFilter = sanitizePlainText(req.query.categoryId, 128);
        const priorityFilter = sanitizePlainText(req.query.priority, 20);
        const stateUtFilter = sanitizePlainText(req.query.stateUt, 80);
        const levelFilter = Number(req.query.escalationLevel || 0);
        const dateFrom = sanitizePlainText(req.query.dateFrom, 32);
        const dateTo = sanitizePlainText(req.query.dateTo, 32);

        issues = issues.filter((issue) => {
          if (departmentFilter && departmentFilter !== 'all' && issue.assignedDepartmentId !== departmentFilter) {
            return false;
          }
          if (categoryFilter && categoryFilter !== 'all' && issue.categoryId !== categoryFilter) {
            return false;
          }
          if (priorityFilter && priorityFilter !== 'all' && issue.priority !== priorityFilter) {
            return false;
          }
          if (stateUtFilter && stateUtFilter !== 'all' && issue.stateUt !== stateUtFilter) {
            return false;
          }
          if (dateFrom && issue.createdAt.slice(0, 10) < dateFrom) return false;
          if (dateTo && issue.createdAt.slice(0, 10) > dateTo) return false;
          return true;
        });

        const escalations: EscalationRecord[] = escSnap.docs.map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            issueId: String(data.issueId || ''),
            complaintNumber: String(data.complaintNumber || ''),
            departmentId: String(data.departmentId || 'unassigned'),
            level: (Number(data.level || 1) as 1 | 2 | 3),
            reason: String(data.reason || ''),
            triggerType: (data.triggerType as EscalationRecord['triggerType']) || 'sla_overdue',
            triggeredByUid: String(data.triggeredByUid || ''),
            triggeredByName: String(data.triggeredByName || ''),
            status: (data.status as EscalationRecord['status']) || 'open',
            createdAt:
              typeof data.createdAt === 'string'
                ? data.createdAt
                : new Date().toISOString(),
          };
        });

        const summary = buildSlaDashboardSummary(issues, escalations);
        if (levelFilter >= 1 && levelFilter <= 3) {
          summary.items = summary.items.filter((row) => row.sla.escalationLevel === levelFilter);
        }

        res.json({ summary });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to load SLA dashboard.',
        });
      }
    }
  );

  router.get(
    '/sla/issues/:id',
    authorityRateLimiter,
    async (req, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      const issueId = sanitizePlainText(req.params.id, 128);
      if (!isValidFirestoreDocId(issueId)) {
        res.status(400).json({ error: 'Invalid issueId.' });
        return;
      }
      try {
        const [issueSnap, escSnap] = await Promise.all([
          db.collection('issues').doc(issueId).get(),
          db.collection('escalations').where('issueId', '==', issueId).limit(20).get(),
        ]);
        if (!issueSnap.exists) {
          res.status(404).json({ error: 'Complaint not found.' });
          return;
        }
        const issue = mapAdminDocToIssue(issueSnap.id, issueSnap.data() as Record<string, unknown>);
        const sla = evaluateIssueSlaLifecycle(issue);
        const escalations = escSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Record<string, unknown>),
        }));
        res.json({ sla, escalations });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to load SLA details.',
        });
      }
    }
  );

  router.post(
    '/sla/issues/:id/pause',
    authorityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const { actor } = await resolveAuthorityActor(req);
        const result = await pauseIssueSla({
          db,
          actor,
          actorName: req.authUser!.name || 'Authority',
          issueId: String(req.params.id || ''),
          pauseType: req.body?.pauseType,
          reason: req.body?.reason,
        });
        res.json(result);
      } catch (err) {
        const status = err instanceof SlaEngineError ? err.statusCode : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Failed to pause SLA.',
        });
      }
    }
  );

  router.post(
    '/sla/issues/:id/resume',
    authorityRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const { actor } = await resolveAuthorityActor(req);
        const result = await resumeIssueSla({
          db,
          actor,
          actorName: req.authUser!.name || 'Authority',
          issueId: String(req.params.id || ''),
          note: req.body?.note,
        });
        res.json(result);
      } catch (err) {
        const status = err instanceof SlaEngineError ? err.statusCode : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Failed to resume SLA.',
        });
      }
    }
  );

  /**
   * Scheduled or Admin-triggered idempotent SLA evaluation endpoint.
   * Supports Render Cron / external scheduler via `Authorization: Bearer <SLA_CRON_SECRET>`
   * OR authenticated Admin user.
   */
  router.post('/sla/evaluate', authorityRateLimiter, async (req, res, next) => {
    const cronSecret = process.env.SLA_CRON_SECRET?.trim();
    const authHeader = req.headers.authorization || '';
    if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const summary = await runSlaEscalationJob({
          db,
          triggeredByUid: 'sla-scheduler',
          triggeredByName: 'Scheduled SLA Engine',
        });
        res.json(summary);
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Scheduled SLA evaluation failed.',
        });
      }
      return;
    }

    requireAuth(req as AuthenticatedRequest, res, async () => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const { actor } = await resolveAuthorityActor(req as AuthenticatedRequest);
        if (actor.role !== 'admin') {
          res.status(403).json({ error: 'Administrator access or valid SLA_CRON_SECRET required.' });
          return;
        }
        const summary = await runSlaEscalationJob({
          db,
          triggeredByUid: actor.uid,
          triggeredByName: (req as AuthenticatedRequest).authUser?.name || 'Administrator',
        });
        res.json(summary);
      } catch (err) {
        next(err);
      }
    });
  });

  return router;
}
