import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deleteNotificationAdmin,
  dispatchCivicNotification,
  isWithinQuietHoursIst,
  listUserNotificationsAdmin,
  markAllNotificationsReadAdmin,
  markNotificationReadAdmin,
  NotificationApiError,
  sendTransactionalEmailIfConfigured,
} from './services/notificationService';

function createMockNotifFirestore(initialDocs?: Record<string, Record<string, unknown>>) {
  const store = new Map<string, Record<string, unknown>>(
    Object.entries(initialDocs || {}).map(([k, v]) => [k, { ...v }])
  );
  let autoId = 1;

  const makeDocRef = (docPath: string) => ({
    id: docPath.split('/').pop() || '',
    path: docPath,
    async get() {
      const data = store.get(docPath);
      return {
        id: docPath.split('/').pop() || '',
        exists: Boolean(data),
        data: () => (data ? { ...data } : undefined),
      };
    },
    async update(data: Record<string, unknown>) {
      const prev = store.get(docPath) || {};
      store.set(docPath, { ...prev, ...data });
    },
    async delete() {
      store.delete(docPath);
    },
  });

  const makeCollection = (colPath: string) => {
    const filters: Array<{ field: string; value: unknown }> = [];
    const buildQuery = () => ({
      where(field: string, _op: string, value: unknown) {
        filters.push({ field, value });
        return buildQuery();
      },
      limit() {
        return buildQuery();
      },
      async get() {
        const docs: Array<{
          id: string;
          ref: ReturnType<typeof makeDocRef>;
          data: () => Record<string, unknown>;
        }> = [];
        for (const [key, val] of store.entries()) {
          if (!key.startsWith(`${colPath}/`)) continue;
          const rest = key.slice(colPath.length + 1);
          if (rest.includes('/')) continue;
          if (filters.every((f) => val[f.field] === f.value)) {
            docs.push({ id: rest, ref: makeDocRef(key), data: () => ({ ...val }) });
          }
        }
        return { empty: docs.length === 0, docs };
      },
    });

    return {
      doc(docId?: string) {
        const id = docId || `auto-${autoId++}`;
        return makeDocRef(`${colPath}/${id}`);
      },
      ...buildQuery(),
    };
  };

  const db = {
    collection: (name: string) => makeCollection(name),
    batch() {
      const ops: Array<() => void> = [];
      return {
        set(ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) {
          ops.push(() => store.set(ref.path, { ...data }));
        },
        update(ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) {
          ops.push(() => {
            const prev = store.get(ref.path) || {};
            store.set(ref.path, { ...prev, ...data });
          });
        },
        async commit() {
          for (const op of ops) op();
        },
      };
    },
  };

  return { db: db as unknown as import('firebase-admin/firestore').Firestore, store };
}

test('dispatchCivicNotification creates notifications idempotently and respects preferences while preserving security alerts', async () => {
  const { db, store } = createMockNotifFirestore({
    'notification_preferences/user-1': {
      uid: 'user-1',
      issueStatusUpdates: false,
      assignmentUpdates: false,
      systemNotifications: false,
    },
  });

  // Optional update is suppressed by user preference
  const suppressed = await dispatchCivicNotification({
    db,
    idempotencyKey: 'evt-status-1',
    actorUid: 'auth-1',
    recipientUids: ['user-1'],
    title: 'Status Updated',
    message: 'Moved to Under Review',
    notificationType: 'status_update',
    category: 'updates',
  });
  assert.equal(suppressed.createdCount, 0);

  // Mandatory security alert cannot be suppressed
  const sec = await dispatchCivicNotification({
    db,
    idempotencyKey: 'evt-sec-1',
    actorUid: 'system',
    recipientUids: ['user-1'],
    title: 'Security Notice',
    message: 'Password reset requested',
    notificationType: 'system',
    category: 'security',
    priority: 'Critical',
  });
  assert.equal(sec.createdCount, 1);
  assert.ok(store.has('notification_outbox/out-evt-sec-1'));

  // Duplicate idempotencyKey must not create duplicate notification
  const dup = await dispatchCivicNotification({
    db,
    idempotencyKey: 'evt-sec-1',
    actorUid: 'system',
    recipientUids: ['user-1'],
    title: 'Security Notice',
    message: 'Password reset requested',
    notificationType: 'system',
    category: 'security',
  });
  assert.equal(dup.createdCount, 0);
  assert.equal(dup.skippedDuplicates, 1);
});

test('Notification list, search, mark-read, delete, and cross-user access denial work cleanly', async () => {
  const { db } = createMockNotifFirestore({
    'notifications/n1': {
      userId: 'user-a',
      title: 'Complaint Assigned',
      message: 'Assigned to Roads Dept',
      notificationType: 'assignment',
      category: 'assignments',
      complaintNumber: 'CT-2026-000123',
      isRead: false,
      createdAt: '2026-12-22T10:00:00.000Z',
    },
    'notifications/n2': {
      userId: 'user-a',
      title: 'SLA Warning',
      message: 'Approaching deadline',
      notificationType: 'escalation',
      category: 'escalations',
      complaintNumber: 'CT-2026-000456',
      isRead: true,
      createdAt: '2026-12-22T11:00:00.000Z',
    },
  });

  const unreadList = await listUserNotificationsAdmin({
    db,
    uid: 'user-a',
    filter: 'unread',
  });
  assert.equal(unreadList.unreadCount, 1);
  assert.equal(unreadList.notifications.length, 1);

  const searchRes = await listUserNotificationsAdmin({
    db,
    uid: 'user-a',
    search: 'CT-2026-000456',
  });
  assert.equal(searchRes.notifications.length, 1);
  assert.equal(searchRes.notifications[0].id, 'n2');

  // Cross-user mark-read & delete denied
  await assert.rejects(
    () => markNotificationReadAdmin({ db, actorUid: 'user-b', notificationId: 'n1' }),
    NotificationApiError
  );
  await assert.rejects(
    () => deleteNotificationAdmin({ db, actorUid: 'user-b', notificationId: 'n1' }),
    NotificationApiError
  );

  await markNotificationReadAdmin({ db, actorUid: 'user-a', notificationId: 'n1' });
  const afterRead = await listUserNotificationsAdmin({ db, uid: 'user-a' });
  assert.equal(afterRead.unreadCount, 0);

  await markAllNotificationsReadAdmin(db, 'user-a');
  await deleteNotificationAdmin({ db, actorUid: 'user-a', notificationId: 'n1' });
  const afterDel = await listUserNotificationsAdmin({ db, uid: 'user-a' });
  assert.equal(afterDel.notifications.length, 1);
});

test('Quiet hours IST and honest unconfigured email status behave accurately', async () => {
  // 23:30 IST = 18:00 UTC -> inside 22:00..07:00 IST
  const lateNightUtc = Date.parse('2026-12-22T18:00:00.000Z');
  assert.equal(isWithinQuietHoursIst('22:00', '07:00', lateNightUtc), true);

  // 14:30 IST = 09:00 UTC -> outside 22:00..07:00 IST
  const afternoonUtc = Date.parse('2026-12-22T09:00:00.000Z');
  assert.equal(isWithinQuietHoursIst('22:00', '07:00', afternoonUtc), false);

  const emailRes = await sendTransactionalEmailIfConfigured({
    to: 'citizen@example.com',
    subject: 'Test',
    text: 'Test body',
    html: '<p>Test body</p>',
  });
  assert.equal(emailRes.status, 'not_configured');
});
