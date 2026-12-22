import { Router } from 'express';
import { requireAuth, type AuthenticatedRequest } from '../authMiddleware';
import { fetchDocRest } from '../firestorePublicReader';
import { requireActiveAccount } from '../middleware/accountGuard';
import { authRateLimiter } from '../middleware/rateLimiters';
import { getAdminFirestore } from '../services/adminFirestore';
import {
  consumeNotificationStreamTicket,
  deleteNotificationAdmin,
  getCachedNotificationPreferences,
  issueNotificationStreamTicket,
  listUserNotificationsAdmin,
  markAllNotificationsReadAdmin,
  markNotificationReadAdmin,
  NotificationApiError,
  pushLiveNotificationEvent,
  registerNotificationSseClient,
  sanitizePreferencePayload,
} from '../services/notificationService';

export function createNotificationRouter(): Router {
  const router = Router();

  /**
   * Exchanges a verified Bearer ID token for an opaque 60-second single-use SSE stream ticket.
   */
  router.post(
    '/notifications/stream-token',
    authRateLimiter,
    requireAuth,
    requireActiveAccount,
    (req: AuthenticatedRequest, res) => {
      const issued = issueNotificationStreamTicket(req.authUser!.uid);
      res.json(issued);
    }
  );

  /**
   * SSE live notification channel authenticated via single-use ticket (never exposes JWT in query string).
   */
  router.get('/notifications/stream', (req, res) => {
    const ticket = typeof req.query.ticket === 'string' ? req.query.ticket : '';
    const uid = ticket ? consumeNotificationStreamTicket(ticket) : null;
    if (!uid) {
      res.status(401).json({ error: 'Valid SSE stream ticket is required.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    res.write(
      `event: connected\ndata: ${JSON.stringify({ uid, connectedAt: new Date().toISOString() })}\n\n`
    );

    const cleanup = registerNotificationSseClient(uid, res);
    req.on('close', cleanup);
  });

  router.get(
    '/notifications',
    authRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      const db = getAdminFirestore();
      if (!db) {
        res.status(503).json({ error: 'Server-side Firestore Admin SDK is not configured.' });
        return;
      }
      try {
        const result = await listUserNotificationsAdmin({
          db,
          uid: req.authUser!.uid,
          filter: typeof req.query.filter === 'string' ? req.query.filter : 'all',
          category: typeof req.query.category === 'string' ? req.query.category : 'all',
          search: typeof req.query.q === 'string' ? req.query.q : '',
          limit: Number(req.query.limit) || 50,
        });
        res.json(result);
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to list notifications.',
        });
      }
    }
  );

  router.patch(
    '/notifications/:id/read',
    authRateLimiter,
    requireAuth,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = getAdminFirestore();
      if (!db) {
        res.status(503).json({ error: 'Server-side Firestore Admin SDK is not configured.' });
        return;
      }
      try {
        await markNotificationReadAdmin({
          db,
          actorUid: req.authUser!.uid,
          notificationId: String(req.params.id || ''),
        });
        res.json({ updated: true });
      } catch (err) {
        const status = err instanceof NotificationApiError ? err.statusCode : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Failed to mark notification read.',
        });
      }
    }
  );

  router.post(
    '/notifications/mark-all-read',
    authRateLimiter,
    requireAuth,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = getAdminFirestore();
      if (!db) {
        res.status(503).json({ error: 'Server-side Firestore Admin SDK is not configured.' });
        return;
      }
      try {
        const updatedCount = await markAllNotificationsReadAdmin(db, req.authUser!.uid);
        res.json({ updatedCount });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'Failed to mark all notifications read.',
        });
      }
    }
  );

  router.delete(
    '/notifications/:id',
    authRateLimiter,
    requireAuth,
    requireActiveAccount,
    async (req: AuthenticatedRequest, res) => {
      const db = getAdminFirestore();
      if (!db) {
        res.status(503).json({ error: 'Server-side Firestore Admin SDK is not configured.' });
        return;
      }
      try {
        await deleteNotificationAdmin({
          db,
          actorUid: req.authUser!.uid,
          notificationId: String(req.params.id || ''),
        });
        res.json({ deleted: true });
      } catch (err) {
        const status = err instanceof NotificationApiError ? err.statusCode : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Failed to delete notification.',
        });
      }
    }
  );

  router.get(
    '/notifications/summary',
    authRateLimiter,
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const prefs = getCachedNotificationPreferences(req.authUser!.uid);
      res.json({
        uid: req.authUser!.uid,
        realtimeMode: 'sse+firestore_onSnapshot',
        preferences: prefs,
        checkedAt: new Date().toISOString(),
      });
    }
  );

  router.post(
    '/notifications/notify-sync',
    authRateLimiter,
    requireAuth,
    requireActiveAccount,
    (req: AuthenticatedRequest, res) => {
      const count = pushLiveNotificationEvent(req.authUser!.uid, 'sync', {
        reason: typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 80) : 'refresh',
        ts: new Date().toISOString(),
      });
      res.json({ deliveredClients: count });
    }
  );

  router.get(
    '/notifications/preferences',
    authRateLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      const idToken = (req.headers.authorization || '').slice('Bearer '.length).trim();
      const docData = await fetchDocRest(
        `notification_preferences/${encodeURIComponent(req.authUser!.uid)}`,
        idToken
      );
      if (docData) {
        const merged = sanitizePreferencePayload(req.authUser!.uid, docData);
        res.json({ preferences: merged, source: 'firestore' });
        return;
      }
      res.json({
        preferences: getCachedNotificationPreferences(req.authUser!.uid),
        source: 'default',
      });
    }
  );

  router.put(
    '/notifications/preferences',
    authRateLimiter,
    requireAuth,
    requireActiveAccount,
    (req: AuthenticatedRequest, res) => {
      const body =
        req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const preferences = sanitizePreferencePayload(req.authUser!.uid, body);
      res.json({ valid: true, preferences });
    }
  );

  return router;
}
