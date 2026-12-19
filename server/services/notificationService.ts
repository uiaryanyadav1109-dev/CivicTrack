import crypto from 'crypto';
import type express from 'express';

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
