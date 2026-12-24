import test from 'node:test';
import assert from 'node:assert/strict';
import type { Firestore } from 'firebase-admin/firestore';
import {
  canActorViewIssueTimeline,
  getAuthorizedComplaintTimeline,
  recordTimelineTransitionEvent,
  TimelineServiceError,
} from './services/timelineService';
import {
  computeLifecycleProgress,
  filterTimelineEvents,
  historyEntryToTimelineEvent,
} from '../src/utils/timelineLogic';

function createMockTimelineDb() {
  const store = new Map<string, Map<string, Record<string, unknown>>>([
    ['issues', new Map()],
    ['issue_history', new Map()],
    ['inspections', new Map()],
    ['escalations', new Map()],
    ['audit_logs', new Map()],
    ['notifications', new Map()],
  ]);

  let autoId = 1;
  const getCol = (name: string) => {
    if (!store.has(name)) store.set(name, new Map());
    return store.get(name)!;
  };

  const makeDocRef = (colName: string, id?: string) => {
    const docId = id ?? `auto-${autoId++}`;
    return {
      id: docId,
      get: async () => {
        const data = getCol(colName).get(docId);
        return { id: docId, exists: Boolean(data), data: () => data };
      },
      set: async (data: Record<string, unknown>) => {
        getCol(colName).set(docId, { ...data });
      },
      update: async (patch: Record<string, unknown>) => {
        const prev = getCol(colName).get(docId) ?? {};
        getCol(colName).set(docId, { ...prev, ...patch });
      },
    };
  };

  const db = {
    collection: (name: string) => ({
      doc: (id?: string) => makeDocRef(name, id),
      where: (field: string, _op: string, value: unknown) => ({
        limit: () => ({
          get: async () => {
            const docs = Array.from(getCol(name).entries())
              .filter(([, d]) => d[field] === value)
              .map(([id, d]) => ({ id, data: () => d }));
            return { docs };
          },
        }),
      }),
    }),
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>) => {
      const tx = {
        get: async (ref: ReturnType<typeof makeDocRef>) => ref.get(),
        set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => {
          void ref.set(data);
        },
        update: (ref: ReturnType<typeof makeDocRef>, patch: Record<string, unknown>) => {
          void ref.update(patch);
        },
      };
      return fn(tx);
    },
  };

  return { db: db as unknown as Firestore, store };
}

test('computeLifecycleProgress and filterTimelineEvents enforce visibility and milestone states', () => {
  const events = [
    historyEntryToTimelineEvent({
      id: 'h1',
      issueId: 'iss-1',
      previousStatus: 'New',
      newStatus: 'Submitted',
      changedBy: 'u1',
      changedByName: 'Asha',
      changedByRole: 'citizen',
      remarks: 'Initial report submitted.',
      createdAt: '2026-04-01T10:00:00.000Z',
    }),
    {
      ...historyEntryToTimelineEvent({
        id: 'h2',
        issueId: 'iss-1',
        previousStatus: 'Submitted',
        newStatus: 'Under Review',
        changedBy: 'off-1',
        changedByName: 'Officer Rao',
        changedByRole: 'authority',
        remarks: 'Internal departmental routing note.',
        createdAt: '2026-04-01T11:00:00.000Z',
      }),
      visibility: 'internal_authority' as const,
    },
  ];

  const citizenVisible = filterTimelineEvents(events, 'all', false);
  assert.equal(citizenVisible.length, 1);

  const authorityVisible = filterTimelineEvents(events, 'all', true);
  assert.equal(authorityVisible.length, 2);

  const progress = computeLifecycleProgress('Assigned', events);
  assert.equal(progress.isExceptional, false);
  assert.equal(progress.stages.find((s) => s.key === 'assigned')?.state, 'current');
  assert.equal(progress.stages.find((s) => s.key === 'submitted')?.state, 'completed');
});

test('canActorViewIssueTimeline isolates authority departments and permits admin', () => {
  const issue = {
    citizenId: 'cit-1',
    assignedDepartmentId: 'dept-roads',
    assignedAuthorityId: 'off-1',
  };
  assert.equal(
    canActorViewIssueTimeline(issue, { uid: 'off-2', name: 'Other', role: 'authority', departmentId: 'dept-water' }),
    false
  );
  assert.equal(
    canActorViewIssueTimeline(issue, { uid: 'off-1', name: 'Assigned', role: 'authority', departmentId: 'dept-roads' }),
    true
  );
  assert.equal(
    canActorViewIssueTimeline(issue, { uid: 'adm-1', name: 'Admin', role: 'admin' }),
    true
  );
});

test('recordTimelineTransitionEvent validates transitions, deduplicates retries, and hides internal notes from citizens', async () => {
  const { db, store } = createMockTimelineDb();
  store.get('issues')!.set('iss-100', {
    id: 'iss-100',
    complaintNumber: 'CT-2026-0100',
    citizenId: 'cit-1',
    assignedDepartmentId: 'dept-roads',
    status: 'Submitted',
  });

  // Invalid transition by citizen rejected
  await assert.rejects(
    () =>
      recordTimelineTransitionEvent({
        db,
        issueId: 'iss-100',
        actor: { uid: 'cit-1', name: 'Citizen', role: 'citizen' },
        nextStatus: 'Verified',
        remarks: 'Trying to self-verify early',
      }),
    (err: unknown) => err instanceof TimelineServiceError && err.statusCode === 400
  );

  // Authority transitions Submitted -> Under Review with internal note & idempotencyKey
  const first = await recordTimelineTransitionEvent({
    db,
    issueId: 'iss-100',
    actor: { uid: 'off-1', name: 'Officer', role: 'authority', departmentId: 'dept-roads', authorityLevel: 'department_head' },
    nextStatus: 'Under Review',
    remarks: 'Internal triage review started.',
    visibility: 'internal_authority',
    idempotencyKey: 'retry-key-1',
  });
  assert.equal(first.deduplicated, false);

  const retry = await recordTimelineTransitionEvent({
    db,
    issueId: 'iss-100',
    actor: { uid: 'off-1', name: 'Officer', role: 'authority', departmentId: 'dept-roads', authorityLevel: 'department_head' },
    nextStatus: 'Under Review',
    remarks: 'Internal triage review started.',
    visibility: 'internal_authority',
    idempotencyKey: 'retry-key-1',
  });
  assert.equal(retry.deduplicated, true);
  assert.equal(store.get('issue_history')!.size, 1);

  // Citizen sees 0 internal events; authority sees 1
  const citTimeline = await getAuthorizedComplaintTimeline({
    db,
    issueId: 'iss-100',
    actor: { uid: 'cit-1', name: 'Citizen', role: 'citizen' },
  });
  assert.equal(citTimeline.events.length, 0);

  const authTimeline = await getAuthorizedComplaintTimeline({
    db,
    issueId: 'iss-100',
    actor: { uid: 'off-1', name: 'Officer', role: 'authority', departmentId: 'dept-roads' },
  });
  assert.equal(authTimeline.events.length, 1);
  assert.equal(authTimeline.events[0].visibility, 'internal_authority');
});
