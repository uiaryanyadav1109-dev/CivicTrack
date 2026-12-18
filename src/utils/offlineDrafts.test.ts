import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDraftStorageKey,
  markDraftStatus,
  parseDraftListJson,
  removeDraftFromList,
  upsertDraftInList,
  type OfflineComplaintDraft,
} from './offlineDrafts';

function makeDraft(overrides: Partial<OfflineComplaintDraft> = {}): OfflineComplaintDraft {
  return {
    draftId: 'draft-1',
    uid: 'citizen-uid-1',
    status: 'draft',
    categoryId: 'roads-potholes',
    subcategory: 'Deep pothole',
    title: 'Pothole near BDA complex',
    priority: 'High',
    description: 'Deep arterial pothole blocking left lane traffic.',
    stateUt: 'Karnataka',
    district: 'Bengaluru Urban',
    cityTown: 'Bengaluru (BBMP)',
    municipalityType: 'Municipal Corporation',
    areaWard: 'Ward 151 — Koramangala',
    pinCode: '560034',
    landmark: 'BDA Complex',
    houseNumber: '',
    locationAddress: '80 Feet Road, Koramangala, Bengaluru',
    latitude: 12.9352,
    longitude: 77.6245,
    locationSource: 'map_pin',
    photos: [],
    step: 4,
    createdAt: '2026-12-17T10:00:00.000Z',
    updatedAt: '2026-12-17T10:00:00.000Z',
    ...overrides,
  };
}

test('offlineDrafts isolates keys per UID and parses valid draft JSON safely', () => {
  assert.notEqual(getDraftStorageKey('user-a'), getDraftStorageKey('user-b'));
  assert.deepEqual(parseDraftListJson('not json'), []);
  assert.deepEqual(parseDraftListJson(JSON.stringify([{ bad: true }])), []);

  const valid = parseDraftListJson(JSON.stringify([makeDraft()]));
  assert.equal(valid.length, 1);
  assert.equal(valid[0].draftId, 'draft-1');
  assert.equal(valid[0].submittedComplaintNumber, undefined);
});

test('upsertDraftInList, markDraftStatus, and removeDraftFromList preserve idempotent state', () => {
  let list = upsertDraftInList([], makeDraft({ draftId: 'd1', updatedAt: '2026-12-17T10:00:00.000Z' }));
  list = upsertDraftInList(list, makeDraft({ draftId: 'd2', updatedAt: '2026-12-17T11:00:00.000Z' }));
  assert.equal(list[0].draftId, 'd2');

  list = markDraftStatus(list, 'd1', 'pending_upload', { lastError: undefined });
  assert.equal(list.find((d) => d.draftId === 'd1')?.status, 'pending_upload');

  list = markDraftStatus(list, 'd1', 'submitted', {
    submittedIssueId: 'issue-xyz',
    submittedComplaintNumber: 'CT-2026-XYZ123',
  });
  assert.equal(list.find((d) => d.draftId === 'd1')?.submittedComplaintNumber, 'CT-2026-XYZ123');

  list = removeDraftFromList(list, 'd1');
  assert.equal(list.length, 1);
  assert.equal(list[0].draftId, 'd2');
});
