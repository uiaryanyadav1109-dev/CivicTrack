import { Router } from 'express';
import {
  requireAuth,
  requireVerifiedEmail,
  type AuthenticatedRequest,
} from '../authMiddleware';
import { requireActiveAccount, resolveAuthorityActor } from '../middleware/accountGuard';
import { analyticsRateLimiter } from '../middleware/rateLimiters';
import { getAdminFirestore } from '../services/adminFirestore';
import {
  createReportExportJob,
  generateIndividualIssuePdf,
  generateIssueHistoryPdf,
  listUserReportExports,
  previewReportBuilder,
  ReportApiError,
  resolveExportDownloadFile,
  revokeExportDownload,
} from '../services/reportService';

export function createReportRouter(uploadsDir?: string): Router {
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
    '/reports/issues/:issueId/pdf',
    analyticsRateLimiter,
    requireAuth,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const { actor } = await resolveAuthorityActor(req);
        const { buffer, filename, reportId } = await generateIndividualIssuePdf({
          db,
          actor,
          issueId: String(req.params.issueId || ''),
        });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('X-Report-Id', reportId);
        res.send(buffer);
      } catch (err) {
        const status = err instanceof ReportApiError ? err.statusCode : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Failed to generate complaint PDF.',
        });
      }
    }
  );

  router.get(
    '/reports/issues/:issueId/history-pdf',
    analyticsRateLimiter,
    requireAuth,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const { actor } = await resolveAuthorityActor(req);
        const { buffer, filename, reportId } = await generateIssueHistoryPdf({
          db,
          actor,
          issueId: String(req.params.issueId || ''),
        });
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('X-Report-Id', reportId);
        res.send(buffer);
      } catch (err) {
        const status = err instanceof ReportApiError ? err.statusCode : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Failed to generate complaint history PDF.',
        });
      }
    }
  );

  router.post(
    '/reports/builder/preview',
    analyticsRateLimiter,
    requireAuth,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const { actor } = await resolveAuthorityActor(req);
        const preview = await previewReportBuilder({
          db,
          actor,
          filters: (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>,
        });
        res.json(preview);
      } catch (err) {
        const status = err instanceof ReportApiError ? err.statusCode : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Failed to preview report.',
        });
      }
    }
  );

  router.post(
    '/reports/export',
    analyticsRateLimiter,
    requireAuth,
    requireVerifiedEmail,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const { actor } = await resolveAuthorityActor(req);
        const job = await createReportExportJob({
          db,
          actor,
          actorName: req.authUser!.name || 'User',
          filters: (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>,
          uploadsDir,
        });
        res.status(201).json(job);
      } catch (err) {
        const status = err instanceof ReportApiError ? err.statusCode : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Failed to create report export.',
        });
      }
    }
  );

  router.get(
    '/reports/exports',
    analyticsRateLimiter,
    requireAuth,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const exportsList = await listUserReportExports(db, req.authUser!.uid);
        res.json({ exports: exportsList });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to list export jobs.',
        });
      }
    }
  );

  router.get(
    '/reports/downloads/:jobId',
    analyticsRateLimiter,
    requireAuth,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const { actor } = await resolveAuthorityActor(req);
        const { filePath, filename, mimeType } = await resolveExportDownloadFile({
          db,
          actor,
          jobId: String(req.params.jobId || ''),
          uploadsDir,
        });
        res.setHeader('Content-Type', mimeType);
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.sendFile(filePath);
      } catch (err) {
        const status = err instanceof ReportApiError ? err.statusCode : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Failed to download report.',
        });
      }
    }
  );

  router.delete(
    '/reports/downloads/:jobId',
    analyticsRateLimiter,
    requireAuth,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = requireAdminDb(res);
      if (!db) return;
      try {
        const { actor } = await resolveAuthorityActor(req);
        await revokeExportDownload({
          db,
          actor,
          jobId: String(req.params.jobId || ''),
          uploadsDir,
        });
        res.json({ revoked: true });
      } catch (err) {
        const status = err instanceof ReportApiError ? err.statusCode : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Failed to revoke export.',
        });
      }
    }
  );

  return router;
}
