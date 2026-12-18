import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateCoordinateQuery,
  validateBoundsQuery,
  toPublicMapIssue,
  buildSpatialQueryResult,
  computeAreaSummaries,
  findSpatialDuplicateCandidates,
  paginateList,
} from './geoSpatial';
import { DEMONSTRATION_ISSUES } from '../src/utils/civicLogic';

test('validateCoordinateQuery rejects out-of-range and non-numeric coordinates', () => {
  assert.equal(validateCoordinateQuery(37.77, -122.41).valid, true);
  assert.equal(validateCoordinateQuery('95', '0').valid, false);
  assert.equal(validateCoordinateQuery('abc', '-122').valid, false);
  assert.equal(validateCoordinateQuery(undefined, '-122').valid, false);
});

test('validateBoundsQuery rejects inverted south/north bounds', () => {
  assert.equal(
    validateBoundsQuery({ north: 37.8, south: 37.7, east: -122.3, west: -122.5 }).valid,
    true
  );
  assert.equal(
    validateBoundsQuery({ north: 37.6, south: 37.8, east: -122.3, west: -122.5 }).valid,
    false
  );
});

test('toPublicMapIssue strips private citizenId, reporter identity, and internal official remarks', () => {
  const pub = toPublicMapIssue(DEMONSTRATION_ISSUES[0]) as unknown as Record<string, unknown>;
  assert.equal('citizenId' in pub, false);
  assert.equal('citizenName' in pub, false);
  assert.equal('officialRemarks' in pub, false);
  assert.equal('assignedAuthorityId' in pub, false);
  assert.equal(pub.complaintNumber, 'CT-2026-1041');
});

test('buildSpatialQueryResult supports bounds + priority filtering + pagination in public mode', () => {
  const result = buildSpatialQueryResult({
    issues: DEMONSTRATION_ISSUES,
    query: {
      north: 37.79,
      south: 37.76,
      east: -122.4,
      west: -122.44,
      priority: 'Critical',
      page: 1,
      limit: 10,
    },
    mode: 'public',
  });

  assert.equal(result.pagination.total, 2);
  assert.equal(result.issues.length, 2);
  assert.ok(result.issues.every((i) => i.priority === 'Critical'));
  assert.ok(result.heatmap.length > 0);
});

test('computeAreaSummaries aggregates counts accurately and includes reporting bias notice', () => {
  const summary = computeAreaSummaries(DEMONSTRATION_ISSUES);
  assert.ok(summary.areas.length >= 4);
  assert.ok(summary.reportingBiasNotice.includes('under-reporting'));
  const totalAcrossAreas = summary.areas.reduce((sum, a) => sum + a.total, 0);
  assert.equal(totalAcrossAreas, DEMONSTRATION_ISSUES.length);
});

test('findSpatialDuplicateCandidates orders nearby same-category issues first', () => {
  const candidates = findSpatialDuplicateCandidates({
    latitude: 37.7768,
    longitude: -122.4142,
    categoryId: 'water-drainage',
    existingIssues: DEMONSTRATION_ISSUES,
    maxRadiusMeters: 2000,
  });

  assert.ok(candidates.length > 0);
  assert.equal(candidates[0].issue.id, 'demo-ct-2026-1043');
  assert.equal(candidates[0].geographicDistanceMeters, 0);
  assert.equal(candidates[0].sameCategory, true);
});

test('paginateList enforces page bounds cleanly', () => {
  const res = paginateList([1, 2, 3, 4, 5], 2, 2);
  assert.deepEqual(res.items, [3, 4]);
  assert.equal(res.totalPages, 3);
  assert.equal(res.page, 2);
});
