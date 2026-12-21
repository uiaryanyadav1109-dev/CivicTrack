import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPrivateDraft,
  deletePrivateDraft,
  IssueApiError,
  listPrivateDrafts,
  submitCitizenIssue,
  updatePrivateDraft,
} from './services/issueSubmissionService';

function createMockFirestore(opts?: { failAuxCommit?: boolean }) {
  const store = new Map<string, Record<string, unknown>>();

  function makeDocRef(docPath: string) {
    return {
      path: docPath,
      id: docPath.split('/').pop() || '',
      collection(sub: string) {
        return makeCollectionRef(`${docPath}/${sub}`);
      },
      async get() {
        const data = store.get(docPath);
        return {
          exists: Boolean(data),
          id: docPath.split('/').pop() || '',
          data: () => data,
        };
      },
      async set(data: Record<string, unknown>, setOpts?: { merge?: boolean }) {
        if (setOpts?.merge && store.has(docPath)) {
          store.set(docPath, { ...store.get(docPath), ...data });
        } else {
          store.set(docPath, { ...data });
        }
      },
      async update(data: Record<string, unknown>) {
        const prev = store.get(docPath) || {};
        store.set(docPath, { ...prev, ...data });
      },
      async delete() {
        store.delete(docPath);
      },
    };
  }

  function makeCollectionRef(colPath: string) {
    const filters: Array<{ field: string; value: unknown }> = [];
    let maxLimit = 100;
    const queryObj = {
      doc(id: string) {
        return makeDocRef(`${colPath}/${id}`);
      },
      where(field: string, _op: string, value: unknown) {
        filters.push({ field, value });
        return queryObj;
      },
      limit(n: number) {
        maxLimit = n;
        return queryObj;
      },
      async get() {
        const docs: Array<{ id: string; data: () => Record<string, unknown> }> = [];
        for (const [k, v] of store.entries()) {
          if (!k.startsWith(`${colPath}/`)) continue;
          const rest = k.slice(colPath.length + 1);
          if (rest.includes('/')) continue;
          if (filters.every((f) => v[f.field] === f.value)) {
            docs.push({ id: rest, data: () => v });
          }
          if (docs.length >= maxLimit) break;
        }
        return { empty: docs.length === 0, docs };
      },
    };
    return queryObj;
  }

  let batchCount = 0;
  const db = {
    collection(name: string) {
      return makeCollectionRef(name);
    },
    batch() {
      batchCount += 1;
      const currentBatchIndex = batchCount;
      const ops: Array<() => void> = [];
      return {
        set(ref: { path: string }, data: Record<string, unknown>) {
          ops.push(() => store.set(ref.path, { ...data }));
        },
        delete(ref: { path: string }) {
          ops.push(() => store.delete(ref.path));
        },
        async commit() {
          if (opts?.failAuxCommit && currentBatchIndex >= 2) {
            throw new Error('Simulated auxiliary batch error');
          }
          for (const op of ops) op();
        },
      };
    },
  };

  return { db: db as unknown as import('firebase-admin/firestore').Firestore, store };
}

test('submitCitizenIssue creates permanent issue, history, notification, and audit log with server-derived uid', async () => {
  const { db, store } = createMockFirestore();
  const res = await submitCitizenIssue({
    db,
    uid: 'citizen-uid-1',
    userName: 'Aryan Yadav',
    input: {
      title: 'Broken streetlight on Station Road',
      description: 'Three streetlights near Bandel station have been dark for 4 nights.',
      categoryId: 'streetlights',
      latitude: 22.929,
      longitude: 88.377,
      locationAddress: 'Station Road, Bandel, Hooghly, West Bengal, PIN 712101, India',
      areaWard: 'Bandel',
      pinCode: '712101',
      priority: 'High',
      imageUrls: ['/api/uploads/11111111-1111-4111-8111-111111111111.webp'],
      idempotencyKey: 'draft-abc-123',
      // Attempted client spoofing should be ignored
      citizenId: 'spoofed-other-uid',
      status: 'Verified',
    } as unknown as Parameters<typeof submitCitizenIssue>[0]['input'],
  });

  assert.equal(res.deduplicated, false);
  assert.ok(res.id.startsWith('issue-'));
  assert.ok(!res.id.startsWith('issue-draft-'));
  assert.match(res.complaintNumber, /^CT-\d{4}-[A-Z0-9]{4,8}$/);

  const savedIssue = store.get(`issues/${res.id}`);
  assert.ok(savedIssue);
  assert.equal(savedIssue.citizenId, 'citizen-uid-1');
  assert.equal(savedIssue.status, 'Submitted');

  const histKey = Array.from(store.keys()).find((k) => k.startsWith(`issues/${res.id}/history/`));
  assert.ok(histKey);
  assert.ok(Array.from(store.keys()).some((k) => k.startsWith('notifications/')));
  assert.ok(Array.from(store.keys()).some((k) => k.startsWith('audit_logs/')));
});

test('submitCitizenIssue enforces idempotency for retries with the same draftId', async () => {
  const { db } = createMockFirestore();
  const input = {
    title: 'Waterlogging near main market',
    description: 'Drainage blocked after rain near Bandel bazaar.',
    categoryId: 'drainage-waterlogging',
    latitude: 22.929,
    longitude: 88.377,
    locationAddress: 'Main Market, Bandel, West Bengal',
    areaWard: 'Bandel',
    draftId: 'draft-retry-001',
  };

  const first = await submitCitizenIssue({ db, uid: 'u1', input });
  const second = await submitCitizenIssue({ db, uid: 'u1', input });
  assert.equal(first.deduplicated, false);
  assert.equal(second.deduplicated, true);
  assert.equal(second.id, first.id);
  assert.equal(second.complaintNumber, first.complaintNumber);
});

test('submitCitizenIssue rejects invalid payload and unsafe URLs', async () => {
  const { db } = createMockFirestore();
  await assert.rejects(
    () =>
      submitCitizenIssue({
        db,
        uid: 'u1',
        input: {
          title: 'Bad',
          description: 'Too short',
          categoryId: 'roads-potholes',
          latitude: 22.9,
          longitude: 88.3,
          locationAddress: 'Bandel',
          areaWard: 'Bandel',
        },
      }),
    IssueApiError
  );

  await assert.rejects(
    () =>
      submitCitizenIssue({
        db,
        uid: 'u1',
        input: {
          title: 'Valid pothole title',
          description: 'Valid description of at least ten chars.',
          categoryId: 'roads-potholes',
          latitude: 22.9,
          longitude: 88.3,
          locationAddress: 'Bandel, Hooghly',
          areaWard: 'Bandel',
          imageUrls: ['javascript:alert(1)'],
        },
      }),
    IssueApiError
  );
});

test('submitCitizenIssue preserves primary complaint even if auxiliary batch fails', async () => {
  const { db, store } = createMockFirestore({ failAuxCommit: true });
  const res = await submitCitizenIssue({
    db,
    uid: 'u1',
    input: {
      title: 'Damaged footpath slab',
      description: 'Broken pedestrian slab near school crossing.',
      categoryId: 'footpaths-pedestrian',
      latitude: 22.929,
      longitude: 88.377,
      locationAddress: 'School Road, Bandel',
      areaWard: 'Bandel',
    },
  });
  assert.ok(store.get(`issues/${res.id}`));
});

test('private cloud drafts enforce strict per-user ownership isolation', async () => {
  const { db } = createMockFirestore();
  const created = await createPrivateDraft({
    db,
    uid: 'user-a',
    input: { draftId: 'draft-1', title: 'My private draft', areaWard: 'Ward 4' },
  });
  assert.equal(created.citizenId, 'user-a');

  const userADrafts = await listPrivateDrafts({ db, uid: 'user-a' });
  const userBDrafts = await listPrivateDrafts({ db, uid: 'user-b' });
  assert.equal(userADrafts.length, 1);
  assert.equal(userBDrafts.length, 0);

  const updated = await updatePrivateDraft({
    db,
    uid: 'user-a',
    draftId: 'draft-1',
    input: { title: 'Updated private draft' },
  });
  assert.equal(updated.title, 'Updated private draft');

  await assert.rejects(
    () =>
      updatePrivateDraft({
        db,
        uid: 'user-b',
        draftId: 'draft-1',
        input: { title: 'Hijack attempt' },
      }),
    IssueApiError
  );

  await assert.rejects(
    () => deletePrivateDraft({ db, uid: 'user-b', draftId: 'draft-1' }),
    IssueApiError
  );

  await deletePrivateDraft({ db, uid: 'user-a', draftId: 'draft-1' });
  const afterDelete = await listPrivateDrafts({ db, uid: 'user-a' });
  assert.equal(afterDelete.length, 0);
});
