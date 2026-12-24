import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Firestore } from 'firebase-admin/firestore';
import {
  ResolutionServiceError,
  submitFieldResolution,
  verifyOrDisputeResolution,
} from './services/resolutionVerificationService';

function createMockResolutionDb() {
  const store = new Map<string, Map<string, Record<string, unknown>>>([
    ['issues', new Map()],
    ['issue_resolutions', new Map()],
    ['issue_verifications', new Map()],
    ['issue_history', new Map()],
    ['citizen_appeals', new Map()],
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
    }),
    batch: () => ({
      set: (ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) => {
        void ref.set(data);
      },
      commit: async () => {},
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

test('Field officer resolution requires evidence, sets Awaiting Citizen Confirmation, and preserves original photos', async () => {
  const { db, store } = createMockResolutionDb();
  store.get('issues')!.set('iss-201', {
    id: 'iss-201',
    complaintNumber: 'CT-2026-0201',
    citizenId: 'cit-1',
    assignedDepartmentId: 'dept-roads',
    assignedAuthorityId: 'off-1',
    status: 'In Progress',
    imageUrls: ['/api/uploads/11111111-1111-4111-8111-111111111111.jpg'],
  });

  // Missing afterImageUrls rejected
  await assert.rejects(
    () =>
      submitFieldResolution({
        db,
        issueId: 'iss-201',
        actor: { uid: 'off-1', name: 'Rao', role: 'authority', departmentId: 'dept-roads', authorityLevel: 'field_officer' },
        workSummary: 'Filled arterial pothole with hot-mix asphalt.',
        workPerformed: 'Compacted and leveled 2m x 1m road section.',
        afterImageUrls: [],
      }),
    (err: unknown) => err instanceof ResolutionServiceError && err.statusCode === 400
  );

  // Citizen cannot submit resolution
  await assert.rejects(
    () =>
      submitFieldResolution({
        db,
        issueId: 'iss-201',
        actor: { uid: 'cit-1', name: 'Citizen', role: 'citizen' },
        workSummary: 'Attempting unauthorized resolution.',
        workPerformed: 'Should be rejected with 403.',
        afterImageUrls: ['/api/uploads/22222222-2222-4222-8222-222222222222.jpg'],
      }),
    (err: unknown) => err instanceof ResolutionServiceError && err.statusCode === 403
  );

  const submitted = await submitFieldResolution({
    db,
    issueId: 'iss-201',
    actor: { uid: 'off-1', name: 'Rao', role: 'authority', departmentId: 'dept-roads', authorityLevel: 'field_officer' },
    workSummary: 'Filled arterial pothole with hot-mix asphalt.',
    workPerformed: 'Compacted and leveled 2m x 1m road section.',
    afterImageUrls: ['/api/uploads/22222222-2222-4222-8222-222222222222.jpg'],
    idempotencyKey: 'res-key-1',
  });
  assert.equal(submitted.newStatus, 'Awaiting Citizen Confirmation');
  assert.equal(submitted.deduplicated, false);

  const retry = await submitFieldResolution({
    db,
    issueId: 'iss-201',
    actor: { uid: 'off-1', name: 'Rao', role: 'authority', departmentId: 'dept-roads', authorityLevel: 'field_officer' },
    workSummary: 'Filled arterial pothole with hot-mix asphalt.',
    workPerformed: 'Compacted and leveled 2m x 1m road section.',
    afterImageUrls: ['/api/uploads/22222222-2222-4222-8222-222222222222.jpg'],
    idempotencyKey: 'res-key-1',
  });
  assert.equal(retry.deduplicated, true);
  assert.equal(store.get('issue_resolutions')!.size, 1);

  const updatedIssue = store.get('issues')!.get('iss-201')!;
  assert.equal(updatedIssue.beforeImageUrl, '/api/uploads/11111111-1111-4111-8111-111111111111.jpg');
  assert.equal(updatedIssue.afterImageUrl, '/api/uploads/22222222-2222-4222-8222-222222222222.jpg');
});

test('Citizen owner can confirm (Closed) or dispute (Reopened), while non-owners are blocked (403)', async () => {
  const { db, store } = createMockResolutionDb();
  store.get('issues')!.set('iss-202', {
    id: 'iss-202',
    complaintNumber: 'CT-2026-0202',
    citizenId: 'cit-1',
    assignedDepartmentId: 'dept-roads',
    assignedAuthorityId: 'off-1',
    status: 'Awaiting Citizen Confirmation',
    reopenCount: 0,
  });

  // Non-owner blocked
  await assert.rejects(
    () =>
      verifyOrDisputeResolution({
        db,
        issueId: 'iss-202',
        actor: { uid: 'cit-other', name: 'Other', role: 'citizen' },
        decision: 'confirm',
      }),
    (err: unknown) => err instanceof ResolutionServiceError && err.statusCode === 403
  );

  // Dispute reopens issue and logs appeal
  const disputed = await verifyOrDisputeResolution({
    db,
    issueId: 'iss-202',
    actor: { uid: 'cit-1', name: 'Asha', role: 'citizen' },
    decision: 'dispute',
    reason: 'Water still pooling after rain at the same edge.',
    idempotencyKey: 'disp-1',
  });
  assert.equal(disputed.newStatus, 'Reopened');
  assert.equal(store.get('citizen_appeals')!.size, 1);

  // Reset to Awaiting Citizen Confirmation for confirm test
  store.get('issues')!.set('iss-203', {
    id: 'iss-203',
    complaintNumber: 'CT-2026-0203',
    citizenId: 'cit-1',
    assignedAuthorityId: 'off-1',
    status: 'Awaiting Citizen Confirmation',
  });

  const confirmed = await verifyOrDisputeResolution({
    db,
    issueId: 'iss-203',
    actor: { uid: 'cit-1', name: 'Asha', role: 'citizen' },
    decision: 'confirm',
    rating: 5,
    feedback: 'Cleanly repaired and leveled.',
    idempotencyKey: 'conf-1',
  });
  assert.equal(confirmed.newStatus, 'Closed');
  assert.equal(store.get('issues')!.get('iss-203')!.citizenVerified, true);
});

test('BeforeAfterComparison and IssueDetailsPage are properly wired', () => {
  const detailsSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/pages/IssueDetailsPage.tsx'),
    'utf8'
  );
  assert.ok(detailsSrc.includes('<BeforeAfterComparison'));
  assert.ok(detailsSrc.includes('Awaiting Citizen Confirmation'));

  const compSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/BeforeAfterComparison.tsx'),
    'utf8'
  );
  assert.ok(compSrc.includes('type="range"'));
  assert.ok(compSrc.includes('<CivicImage'));
});
