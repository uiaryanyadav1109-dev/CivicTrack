import crypto from 'crypto';
import type express from 'express';
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import { escapeHtml, isValidFirestoreDocId, sanitizePlainText } from '../validation';

export class NotificationApiError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'NotificationApiError';
    this.statusCode = statusCode;
  }
}

export interface NotificationPreferenceSettings {
  uid: string;
  issueStatusUpdates: boolean;
  assignmentUpdates: boolean;
  commentsAndReplies: boolean;
  resolutionUpdates: boolean;
  departmentAnnouncements: boolean;
  systemNotifications: boolean;
  emailNotifications: boolean;
  updatedAt: string;
}

export const DEFAULT_NOTIFICATION_PREFERENCES = (uid: string): NotificationPreferenceSettings => ({
  uid,
  issueStatusUpdates: true,
  assignmentUpdates: true,
  commentsAndReplies: true,
  resolutionUpdates: true,
  departmentAnnouncements: true,
  systemNotifications: true,
  emailNotifications: false,
  updatedAt: new Date().toISOString(),
});

interface StreamTicket {
  uid: string;
  expiresAt: number;
}

// Short-lived single-use opaque tickets prevent placing Firebase JWTs in EventSource URLs
const streamTickets = new Map<string, StreamTicket>();
const userStreams = new Map<string, Set<express.Response>>();
const cachedPreferences = new Map<string, NotificationPreferenceSettings>();

export function issueNotificationStreamTicket(uid: string): { ticket: string; expiresInSeconds: number } {
  const now = Date.now();
  for (const [k, v] of streamTickets.entries()) {
    if (v.expiresAt <= now) {
      streamTickets.delete(k);
    }
  }
  const ticket = crypto.randomBytes(24).toString('base64url');
  streamTickets.set(ticket, {
    uid,
    expiresAt: now + 60 * 1000,
  });
  return { ticket, expiresInSeconds: 60 };
}

export function consumeNotificationStreamTicket(ticket: string): string | null {
  const entry = streamTickets.get(ticket);
  if (!entry) return null;
  streamTickets.delete(ticket);
  if (Date.now() > entry.expiresAt) return null;
  return entry.uid;
}

export function registerNotificationSseClient(uid: string, res: express.Response): () => void {
  const set = userStreams.get(uid) ?? new Set<express.Response>();
  set.add(res);
  userStreams.set(uid, set);

  const heartbeat = setInterval(() => {
    try {
      res.write(`event: heartbeat\ndata: ${JSON.stringify({ ts: new Date().toISOString() })}\n\n`);
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  return () => {
    clearInterval(heartbeat);
    const active = userStreams.get(uid);
    if (active) {
      active.delete(res);
      if (active.size === 0) {
        userStreams.delete(uid);
      }
    }
  };
}

export function pushLiveNotificationEvent(
  uid: string,
  eventName: 'notification' | 'sync',
  payload: Record<string, unknown>
): number {
  const clients = userStreams.get(uid);
  if (!clients || clients.size === 0) return 0;
  let delivered = 0;
  for (const res of clients) {
    try {
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
      delivered++;
    } catch {
      // Ignore stale socket; cleanup occurs on req 'close'
    }
  }
  return delivered;
}

export function sanitizePreferencePayload(
  uid: string,
  raw: Record<string, unknown>
): NotificationPreferenceSettings {
  const base = cachedPreferences.get(uid) ?? DEFAULT_NOTIFICATION_PREFERENCES(uid);
  const next: NotificationPreferenceSettings & {
    securityAlerts: boolean;
    communityActivity: boolean;
    slaWarnings: boolean;
    escalationAlerts: boolean;
    quietHoursEnabled: boolean;
    quietHoursStart: string;
    quietHoursEnd: string;
    digestFrequency: 'instant' | 'daily' | 'weekly';
  } = {
    uid,
    issueStatusUpdates:
      typeof raw.issueStatusUpdates === 'boolean' ? raw.issueStatusUpdates : base.issueStatusUpdates,
    assignmentUpdates:
      typeof raw.assignmentUpdates === 'boolean' ? raw.assignmentUpdates : base.assignmentUpdates,
    commentsAndReplies:
      typeof raw.commentsAndReplies === 'boolean' ? raw.commentsAndReplies : base.commentsAndReplies,
    resolutionUpdates:
      typeof raw.resolutionUpdates === 'boolean' ? raw.resolutionUpdates : base.resolutionUpdates,
    departmentAnnouncements:
      typeof raw.departmentAnnouncements === 'boolean'
        ? raw.departmentAnnouncements
        : base.departmentAnnouncements,
    systemNotifications:
      typeof raw.systemNotifications === 'boolean'
        ? raw.systemNotifications
        : base.systemNotifications,
    emailNotifications:
      typeof raw.emailNotifications === 'boolean' ? raw.emailNotifications : base.emailNotifications,
    // Mandatory security alerts cannot be disabled by users
    securityAlerts: true,
    communityActivity:
      typeof raw.communityActivity === 'boolean' ? raw.communityActivity : true,
    slaWarnings:
      typeof raw.slaWarnings === 'boolean' ? raw.slaWarnings : true,
    escalationAlerts:
      typeof raw.escalationAlerts === 'boolean' ? raw.escalationAlerts : true,
    quietHoursEnabled:
      typeof raw.quietHoursEnabled === 'boolean' ? raw.quietHoursEnabled : false,
    quietHoursStart:
      typeof raw.quietHoursStart === 'string' && /^\d{2}:\d{2}$/.test(raw.quietHoursStart)
        ? raw.quietHoursStart
        : '22:00',
    quietHoursEnd:
      typeof raw.quietHoursEnd === 'string' && /^\d{2}:\d{2}$/.test(raw.quietHoursEnd)
        ? raw.quietHoursEnd
        : '07:00',
    digestFrequency:
      raw.digestFrequency === 'daily' || raw.digestFrequency === 'weekly'
        ? raw.digestFrequency
        : 'instant',
    updatedAt: new Date().toISOString(),
  };
  cachedPreferences.set(uid, next);
  return next;
}

export function getCachedNotificationPreferences(uid: string): NotificationPreferenceSettings {
  return cachedPreferences.get(uid) ?? DEFAULT_NOTIFICATION_PREFERENCES(uid);
}

export function isWithinQuietHoursIst(
  startHHmm: string,
  endHHmm: string,
  nowMs = Date.now()
): boolean {
  const parseMin = (v: string) => {
    const [hh, mm] = v.split(':').map(Number);
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
    return hh * 60 + mm;
  };
  const start = parseMin(startHHmm);
  const end = parseMin(endHHmm);
  if (start === null || end === null || start === end) return false;

  const ist = new Date(nowMs + 5.5 * 3600000);
  const cur = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  if (start < end) {
    return cur >= start && cur < end;
  }
  return cur >= start || cur < end;
}

export function shouldDeliverNotificationForPrefs(
  category: string,
  prefs: Record<string, unknown>
): boolean {
  // Security-critical notifications can never be disabled
  if (category === 'security') return true;
  if (category === 'assignments' && prefs.assignmentUpdates === false) return false;
  if (category === 'escalations' && (prefs.escalationAlerts === false || prefs.slaWarnings === false)) {
    return false;
  }
  if ((category === 'issues' || category === 'updates') && prefs.issueStatusUpdates === false) {
    return false;
  }
  if (category === 'system' && prefs.systemNotifications === false) return false;
  return true;
}

export async function sendTransactionalEmailIfConfigured(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<{ status: 'sent' | 'failed' | 'not_configured'; error?: string }> {
  const provider = (process.env.EMAIL_PROVIDER || '').trim().toLowerCase();
  const from = (process.env.EMAIL_FROM || '').trim();
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const sendgridKey = (process.env.SENDGRID_API_KEY || '').trim();

  if (provider === 'resend' && from && resendKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [params.to],
          subject: params.subject,
          html: params.html,
          text: params.text,
        }),
      });
      if (!res.ok) {
        return { status: 'failed', error: `Resend API returned ${res.status}` };
      }
      return { status: 'sent' };
    } catch (err) {
      return { status: 'failed', error: err instanceof Error ? err.message : 'Resend error' };
    }
  }

  if (provider === 'sendgrid' && from && sendgridKey) {
    try {
      const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sendgridKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: params.to }] }],
          from: { email: from },
          subject: params.subject,
          content: [
            { type: 'text/plain', value: params.text },
            { type: 'text/html', value: params.html },
          ],
        }),
      });
      if (!res.ok) {
        return { status: 'failed', error: `SendGrid API returned ${res.status}` };
      }
      return { status: 'sent' };
    } catch (err) {
      return { status: 'failed', error: err instanceof Error ? err.message : 'SendGrid error' };
    }
  }

  return { status: 'not_configured' };
}

export async function dispatchCivicNotification(params: {
  db: Firestore;
  idempotencyKey: string;
  actorUid: string;
  recipientUids: string[];
  title: string;
  message: string;
  notificationType: string;
  category: 'issues' | 'assignments' | 'updates' | 'escalations' | 'system' | 'security';
  priority?: 'Low' | 'Medium' | 'High' | 'Critical';
  issueId?: string;
  complaintNumber?: string;
  departmentId?: string;
  destinationRoute?: string;
  emailRecipients?: Record<string, string>;
}): Promise<{ createdCount: number; skippedDuplicates: number; emailStatus: string }> {
  const { db } = params;
  const uniqueRecipients = Array.from(
    new Set(params.recipientUids.filter((u) => isValidFirestoreDocId(u)))
  );
  if (uniqueRecipients.length === 0) {
    return { createdCount: 0, skippedDuplicates: 0, emailStatus: 'no_recipients' };
  }

  const safeTitle = sanitizePlainText(params.title, 140);
  const safeMessage = sanitizePlainText(params.message, 500);
  const safeKey = params.idempotencyKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);

  let createdCount = 0;
  let skippedDuplicates = 0;
  let emailStatus = 'not_configured';
  const deliveredUids: string[] = [];

  const batch = db.batch();
  for (const uid of uniqueRecipients) {
    const notifId = `notif-${safeKey}-${uid}`.slice(0, 120);
    const notifRef = db.collection('notifications').doc(notifId);
    const existing = await notifRef.get();
    if (existing.exists) {
      skippedDuplicates += 1;
      continue;
    }

    const prefSnap = await db.collection('notification_preferences').doc(uid).get();
    const prefs = (prefSnap.exists ? prefSnap.data() : {}) as Record<string, unknown>;
    if (!shouldDeliverNotificationForPrefs(params.category, prefs)) {
      continue;
    }

    batch.set(notifRef, {
      userId: uid,
      title: safeTitle,
      message: safeMessage,
      notificationType: params.notificationType,
      category: params.category,
      priority: params.priority || 'Medium',
      ...(params.issueId ? { issueId: params.issueId } : {}),
      ...(params.complaintNumber ? { complaintNumber: params.complaintNumber } : {}),
      ...(params.departmentId ? { departmentId: params.departmentId } : {}),
      ...(params.destinationRoute ? { destinationRoute: params.destinationRoute } : {}),
      isRead: false,
      deliveryStatus: 'delivered_in_app',
      createdAt: FieldValue.serverTimestamp(),
    });
    createdCount += 1;
    deliveredUids.push(uid);

    if (
      prefs.emailNotifications === true &&
      params.emailRecipients?.[uid] &&
      (!prefs.quietHoursEnabled ||
        !isWithinQuietHoursIst(
          String(prefs.quietHoursStart || '22:00'),
          String(prefs.quietHoursEnd || '07:00')
        ))
    ) {
      const appUrl = (process.env.APP_URL || '').replace(/\/$/, '');
      const route = params.destinationRoute || '/notifications';
      const linkHtml = appUrl ? `<p><a href="${escapeHtml(`${appUrl}${route}`)}">View in CivicTrack India</a></p>` : '';
      const emailRes = await sendTransactionalEmailIfConfigured({
        to: params.emailRecipients[uid],
        subject: `[CivicTrack India] ${safeTitle}`,
        text: `${safeTitle}\n\n${safeMessage}${params.complaintNumber ? `\nRef: ${params.complaintNumber}` : ''}`,
        html: `<p><strong>${escapeHtml(safeTitle)}</strong></p><p>${escapeHtml(safeMessage)}</p>${linkHtml}`,
      });
      emailStatus = emailRes.status;
    }
  }

  if (createdCount > 0) {
    const outboxId = `out-${safeKey}`.slice(0, 120);
    batch.set(db.collection('notification_outbox').doc(outboxId), {
      id: outboxId,
      eventType: params.notificationType,
      actorUid: params.actorUid,
      ...(params.issueId ? { issueId: params.issueId } : {}),
      ...(params.departmentId ? { departmentId: params.departmentId } : {}),
      recipientIds: deliveredUids,
      idempotencyKey: safeKey,
      deliveryStatus: emailStatus === 'failed' ? 'partial_email_failed' : 'delivered',
      attempts: 1,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await batch.commit();

    for (const uid of deliveredUids) {
      pushLiveNotificationEvent(uid, 'notification', {
        title: safeTitle,
        message: safeMessage,
        category: params.category,
        complaintNumber: params.complaintNumber,
        destinationRoute: params.destinationRoute,
      });
    }
  }

  return { createdCount, skippedDuplicates, emailStatus };
}

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'seconds' in val) {
    return new Date(Number((val as { seconds: number }).seconds) * 1000).toISOString();
  }
  return new Date().toISOString();
}

export async function listUserNotificationsAdmin(params: {
  db: Firestore;
  uid: string;
  filter?: string;
  category?: string;
  search?: string;
  limit?: number;
}) {
  const snap = await params.db
    .collection('notifications')
    .where('userId', '==', params.uid)
    .limit(200)
    .get();

  let list = snap.docs
    .map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        userId: String(data.userId || ''),
        title: String(data.title || ''),
        message: String(data.message || ''),
        notificationType: String(data.notificationType || 'system'),
        category: String(data.category || 'issues'),
        priority: String(data.priority || 'Medium'),
        issueId: data.issueId ? String(data.issueId) : undefined,
        complaintNumber: data.complaintNumber ? String(data.complaintNumber) : undefined,
        destinationRoute: data.destinationRoute ? String(data.destinationRoute) : undefined,
        isRead: Boolean(data.isRead),
        createdAt: toIso(data.createdAt),
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const unreadCount = list.filter((n) => !n.isRead).length;

  if (params.filter === 'unread') list = list.filter((n) => !n.isRead);
  if (params.filter === 'read') list = list.filter((n) => n.isRead);
  if (params.category && params.category !== 'all') {
    list = list.filter((n) => n.category === params.category);
  }
  if (params.search?.trim()) {
    const q = params.search.trim().toLowerCase();
    list = list.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.message.toLowerCase().includes(q) ||
        (n.complaintNumber || '').toLowerCase().includes(q)
    );
  }

  const max = Math.min(100, Math.max(1, params.limit || 50));
  return { notifications: list.slice(0, max), total: list.length, unreadCount };
}

export async function markNotificationReadAdmin(params: {
  db: Firestore;
  actorUid: string;
  notificationId: string;
}): Promise<void> {
  if (!isValidFirestoreDocId(params.notificationId)) {
    throw new NotificationApiError('Invalid notification ID.', 400);
  }
  const ref = params.db.collection('notifications').doc(params.notificationId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new NotificationApiError('Notification not found.', 404);
  }
  if (snap.data()?.userId !== params.actorUid) {
    throw new NotificationApiError('Access denied: cannot modify another user’s notification.', 403);
  }
  await ref.update({
    isRead: true,
    readAt: new Date().toISOString(),
  });
}

export async function markAllNotificationsReadAdmin(db: Firestore, uid: string): Promise<number> {
  const snap = await db
    .collection('notifications')
    .where('userId', '==', uid)
    .limit(200)
    .get();
  const unreadDocs = snap.docs.filter((d) => !d.data()?.isRead);
  if (unreadDocs.length === 0) return 0;

  const batch = db.batch();
  const nowIso = new Date().toISOString();
  for (const d of unreadDocs) {
    batch.update(d.ref, { isRead: true, readAt: nowIso });
  }
  await batch.commit();
  return unreadDocs.length;
}

export async function deleteNotificationAdmin(params: {
  db: Firestore;
  actorUid: string;
  notificationId: string;
}): Promise<void> {
  if (!isValidFirestoreDocId(params.notificationId)) {
    throw new NotificationApiError('Invalid notification ID.', 400);
  }
  const ref = params.db.collection('notifications').doc(params.notificationId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new NotificationApiError('Notification not found.', 404);
  }
  if (snap.data()?.userId !== params.actorUid) {
    throw new NotificationApiError('Access denied: cannot delete another user’s notification.', 403);
  }
  await ref.delete();
}
