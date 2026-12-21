import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSlaDeadlineIso,
  createDefaultSlaSnapshot,
  evaluateIssueSlaLifecycle,
  resolveSlaPolicyForIssue,
} from '../src/utils/slaLogic';
import {
  pauseIssueSla,
  resumeIssueSla,
  runSlaEscalationJob,
  SlaEngineError,
  upsertSlaPolicy,
} from './services/slaEngineService';
import type { CivicIssue, SlaPolicy } from '../src/types/civic';

function createMockSlaFirestore(initialDocs?: Record<string, Record<string, unknown>>) {
  const store = new Map<string, Record<string, unknown>>(
    Object.entries(initialDocs || {}).map(([k, v]) => [k, { ...v }])
  );
  let autoId = 1;

  const makeDocRef = (path: string) => ({
    id: path.split('/').pop() || '',
    path,
    async get() {
      const data = store.get(path);
      return {
        id: path.split('/').pop() || '',
        exists: Boolean(data),
        data: () => (data ? { ...data } : undefined),
      };
    },
    async set(data: Record<string, unknown>) {
      store.set(path, { ...data });
    },
    async update(data: Record<string, unknown>) {
      const prev = store.get(path) || {};
      const next = { ...prev };
      for (const [k, v] of Object.entries(data)) {
        if (v && typeof v === 'object' && v.constructor?.name === 'DeleteTransform') {
          delete next[k];
        } else {
          next[k] = v;
        }
      }
      store.set(path, next);
    },
    collection(sub: string) {
      return makeCollection(`${path}/${sub}`);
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
        const docs: Array<{ id: string; ref: ReturnType<typeof makeDocRef>; data: () => Record<string, unknown> }> = [];
        for (const [key, val] of store.entries()) {
          if (!key.startsWith(`${colPath}/`)) continue;
          const rest = key.slice(colPath.length + 1);
          if (rest.includes('/')) continue;
          const matches = filters.every((f) => val[f.field] === f.value);
          if (matches) {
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

test('Asia/Kolkata working hours and holiday boundary calculations behave deterministically', () => {
  const snapshot = {
    ...createDefaultSlaSnapshot('High', '2026-08-14T12:00:00.000Z'),
    workingHoursPolicy: 'working_hours_ist' as const,
    workingStartHourIst: 9,
    workingEndHourIst: 18,
    holidays: ['2026-08-15'], // Independence Day (IST)
    resolutionDeadlineHours: 9, // 1 working day
  };

  // 2026-08-14 17:30 IST = 12:00Z; Aug 15 is holiday; Aug 16 is Sunday -> deadline lands on Mon Aug 17
  const deadline = computeSlaDeadlineIso('2026-08-14T12:00:00.000Z', 9, snapshot);
  assert.ok(deadline.startsWith('2026-08-17'));
});

test('Policy updates increment version and do not rewrite existing complaint slaSnapshot deadlines', async () => {
  const { db } = createMockSlaFirestore();
  const created = await upsertSlaPolicy({
    db,
    actorUid: 'admin-1',
    actorName: 'Admin',
    input: {
      name: 'Critical Roads SLA',
      categoryId: 'roads-potholes',
      priority: 'Critical',
      acknowledgementDeadlineHours: 4,
      assignmentDeadlineHours: 8,
      resolutionDeadlineHours: 24,
      enabled: true,
    },
  });
  assert.equal(created.policy.version, 1);

  const issueSnapshot = resolveSlaPolicyForIssue([created.policy], {
    categoryId: 'roads-potholes',
    priority: 'Critical',
  });
  assert.equal(issueSnapshot.resolutionDeadlineHours, 24);

  const updated = await upsertSlaPolicy({
    db,
    actorUid: 'admin-1',
    actorName: 'Admin',
    policyId: created.policy.id,
    input: {
      name: 'Critical Roads SLA',
      categoryId: 'roads-potholes',
      priority: 'Critical',
      acknowledgementDeadlineHours: 2,
      assignmentDeadlineHours: 4,
      resolutionDeadlineHours: 72,
      enabled: true,
      changeSummary: 'Extended to 72h',
    },
  });
  assert.equal(updated.policy.version, 2);

  // Existing issue keeps its snapshotted 24h deadline
  const existingIssue = {
    id: 'issue-1',
    complaintNumber: 'CT-2026-000001',
    title: 'Sinkhole on main road',
    description: 'Deep sinkhole blocking traffic.',
    categoryId: 'roads-potholes',
    categoryName: 'Road damage and potholes',
    citizenId: 'cit-1',
    citizenName: 'Citizen',
    latitude: 22.9,
    longitude: 88.3,
    locationAddress: 'Bandel',
    areaWard: 'Ward 1',
    priority: 'Critical',
    status: 'In Progress',
    slaSnapshot: issueSnapshot,
    supportCount: 0,
    imageUrls: [],
    citizenVerified: false,
    isDemoSeed: false,
    createdAt: '2026-08-10T06:00:00.000Z',
    updatedAt: '2026-08-10T06:00:00.000Z',
  } as CivicIssue;

  const evalResult = evaluateIssueSlaLifecycle(
    existingIssue,
    undefined,
    Date.parse('2026-08-11T08:00:00.000Z')
  );
  assert.equal(evalResult.targetMs, 24 * 3600000);
  assert.equal(evalResult.breachStatus, 'breached');
});

test('Citizens, field officers, and cross-department officers cannot pause SLA; authorized head can pause and resume', async () => {
  const { db, store } = createMockSlaFirestore({
    'issues/issue-2': {
      id: 'issue-2',
      complaintNumber: 'CT-2026-000002',
      title: 'Water pipeline leak',
      description: 'Major leak near ward office.',
      categoryId: 'water-supply',
      categoryName: 'Water Supply',
      citizenId: 'cit-1',
      citizenName: 'Citizen',
      latitude: 22.9,
      longitude: 88.3,
      locationAddress: 'Bandel',
      areaWard: 'Ward 2',
      priority: 'High',
      status: 'In Progress',
      assignedOrganizationId: 'org-1',
      assignedDepartmentId: 'dept-water',
      supportCount: 0,
      imageUrls: [],
      citizenVerified: false,
      isDemoSeed: false,
      createdAt: '2026-08-10T06:00:00.000Z',
      updatedAt: '2026-08-10T06:00:00.000Z',
    },
  });

  await assert.rejects(
    () =>
      pauseIssueSla({
        db,
        actor: { uid: 'cit-1', role: 'citizen', isActive: true },
        actorName: 'Citizen',
        issueId: 'issue-2',
        pauseType: 'awaiting_citizen_info',
        reason: 'Trying to pause my own SLA',
      }),
    SlaEngineError
  );

  await assert.rejects(
    () =>
      pauseIssueSla({
        db,
        actor: {
          uid: 'field-1',
          role: 'authority',
          authorityLevel: 'field_officer',
          organizationId: 'org-1',
          organizationVerified: true,
          departmentId: 'dept-water',
          isActive: true,
        },
        actorName: 'Field Officer',
        issueId: 'issue-2',
        pauseType: 'operational_exception',
        reason: 'Field officer attempting unauthorized pause',
      }),
    SlaEngineError
  );

  await assert.rejects(
    () =>
      pauseIssueSla({
        db,
        actor: {
          uid: 'head-roads',
          role: 'authority',
          authorityLevel: 'department_head',
          organizationId: 'org-1',
          organizationVerified: true,
          departmentId: 'dept-roads',
          isActive: true,
        },
        actorName: 'Roads Head',
        issueId: 'issue-2',
        pauseType: 'external_dependency',
        reason: 'Cross-department attempt should fail',
      }),
    SlaEngineError
  );

  const paused = await pauseIssueSla({
    db,
    actor: {
      uid: 'head-water',
      role: 'authority',
      authorityLevel: 'department_head',
      organizationId: 'org-1',
      organizationVerified: true,
      departmentId: 'dept-water',
      isActive: true,
    },
    actorName: 'Water Dept Head',
    issueId: 'issue-2',
    pauseType: 'external_dependency',
    reason: 'Waiting for state highway clearance permit.',
  });
  assert.ok(paused.pausedAt);
  assert.equal(store.get('issues/issue-2')?.slaPaused, true);

  const resumed = await resumeIssueSla({
    db,
    actor: {
      uid: 'head-water',
      role: 'authority',
      authorityLevel: 'department_head',
      organizationId: 'org-1',
      organizationVerified: true,
      departmentId: 'dept-water',
      isActive: true,
    },
    actorName: 'Water Dept Head',
    issueId: 'issue-2',
    note: 'Clearance received',
  });
  assert.equal(store.get('issues/issue-2')?.slaPaused, false);
  assert.ok(resumed.newDeadlineAt);
});

test('Scheduled escalation job is idempotent, respects jurisdiction, and skips closed complaints', async () => {
  const { db, store } = createMockSlaFirestore({
    'issues/issue-open-breached': {
      id: 'issue-open-breached',
      complaintNumber: 'CT-2026-000010',
      title: 'Overdue drainage blockage',
      description: 'Blocked drain overflowing onto street.',
      categoryId: 'drainage-waterlogging',
      categoryName: 'Drainage',
      citizenId: 'cit-1',
      citizenName: 'Citizen',
      latitude: 22.9,
      longitude: 88.3,
      locationAddress: 'Ward 5',
      areaWard: 'Ward 5',
      priority: 'Critical',
      status: 'In Progress',
      assignedOrganizationId: 'org-1',
      assignedDepartmentId: 'dept-water',
      supportCount: 0,
      imageUrls: [],
      citizenVerified: false,
      isDemoSeed: false,
      createdAt: '2026-08-01T00:00:00.000Z',
      updatedAt: '2026-08-01T00:00:00.000Z',
    },
    'issues/issue-closed': {
      id: 'issue-closed',
      complaintNumber: 'CT-2026-000011',
      title: 'Already closed streetlight',
      description: 'Resolved and closed.',
      categoryId: 'streetlights',
      categoryName: 'Streetlights',
      citizenId: 'cit-1',
      citizenName: 'Citizen',
      latitude: 22.9,
      longitude: 88.3,
      locationAddress: 'Ward 2',
      areaWard: 'Ward 2',
      priority: 'Critical',
      status: 'Closed',
      assignedDepartmentId: 'dept-lighting',
      supportCount: 0,
      imageUrls: [],
      citizenVerified: true,
      isDemoSeed: false,
      createdAt: '2026-08-01T00:00:00.000Z',
      updatedAt: '2026-08-02T00:00:00.000Z',
    },
    'admins/admin-1': { uid: 'admin-1' },
  });

  const nowMs = Date.parse('2026-08-05T00:00:00.000Z');
  const firstRun = await runSlaEscalationJob({
    db,
    triggeredByUid: 'sla-scheduler',
    triggeredByName: 'Scheduled SLA Engine',
    nowMs,
  });
  assert.equal(firstRun.evaluatedCount, 1);
  assert.equal(firstRun.escalationsCreated, 1);
  assert.equal(firstRun.notificationsCreated, 1);
  assert.ok(store.has('escalations/esc-issue-open-breached-L3'));
  assert.equal(store.has('escalations/esc-issue-closed-L3'), false);

  // Second run must be idempotent: zero duplicate escalations or notifications
  const secondRun = await runSlaEscalationJob({
    db,
    triggeredByUid: 'sla-scheduler',
    triggeredByName: 'Scheduled SLA Engine',
    nowMs,
  });
  assert.equal(secondRun.escalationsCreated, 0);
  assert.equal(secondRun.notificationsCreated, 0);
});
