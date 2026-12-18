import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateCoordinateQuery,
  validateBoundsQuery,
  toPublicMapIssue,
  toAuthorityMapIssue,
  buildSpatialQueryResult,
  computeAreaSummaries,
  findSpatialDuplicateCandidates,
  paginateList,
  toGeoJsonFeatureCollection,
  getIndiaBoundaryReference,
} from './geoSpatial';
import { DEMONSTRATION_ISSUES } from '../src/utils/civicLogic';

test('validateCoordinateQuery rejects out-of-range and non-numeric coordinates', () => {
  assert.equal(validateCoordinateQuery(28.64, 77.18).valid, true);
  assert.equal(validateCoordinateQuery('95', '0').valid, false);
  assert.equal(validateCoordinateQuery('abc', '77').valid, false);
  assert.equal(validateCoordinateQuery(undefined, '77').valid, false);
});

test('validateBoundsQuery rejects inverted south/north bounds', () => {
  assert.equal(
    validateBoundsQuery({ north: 35.5, south: 6.5, east: 97.4, west: 68.1 }).valid,
    true
  );
  assert.equal(
    validateBoundsQuery({ north: 18.0, south: 28.0, east: 97.4, west: 68.1 }).valid,
    false
  );
});

test('toPublicMapIssue strips PII, rounds coordinates to 4 decimals (~11m), while authority retains full precision', () => {
  const highPrecisionIssue = {
    ...DEMONSTRATION_ISSUES[0],
    latitude: 12.935249,
    longitude: 77.624518,
  };
  const pub = toPublicMapIssue(highPrecisionIssue) as unknown as Record<string, unknown>;
  assert.equal('citizenId' in pub, false);
  assert.equal('citizenName' in pub, false);
  assert.equal('officialRemarks' in pub, false);
  assert.equal('assignedAuthorityId' in pub, false);
  assert.equal(pub.complaintNumber, 'CT-2026-1041');
  assert.equal(pub.latitude, 12.9352);
  assert.equal(pub.longitude, 77.6245);

  const auth = toAuthorityMapIssue(highPrecisionIssue);
  assert.equal(auth.latitude, 12.935249);
  assert.equal(auth.longitude, 77.624518);
});

test('buildSpatialQueryResult supports bounds + priority filtering + pagination in public mode', () => {
  const result = buildSpatialQueryResult({
    issues: DEMONSTRATION_ISSUES,
    query: {
      north: 35.5,
      south: 8.0,
      east: 88.0,
      west: 68.0,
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
    latitude: 28.6448,
    longitude: 77.1888,
    categoryId: 'drainage-waterlogging',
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

test('toGeoJsonFeatureCollection emits valid GeoJSON Point coordinates [lng, lat]', () => {
  const pub = toPublicMapIssue(DEMONSTRATION_ISSUES[0]);
  const fc = toGeoJsonFeatureCollection([pub]);
  assert.equal(fc.type, 'FeatureCollection');
  assert.equal(fc.features.length, 1);
  assert.deepEqual(fc.features[0].geometry.coordinates, [pub.longitude, pub.latitude]);
  assert.equal(fc.features[0].properties.complaintNumber, pub.complaintNumber);
});

test('getIndiaBoundaryReference provides default center and India state/UT list', () => {
  const ref = getIndiaBoundaryReference();
  assert.equal(ref.country, 'India');
  assert.ok(ref.statesAndUts.length >= 28);
  assert.ok(ref.defaultCenter.latitude > 20 && ref.defaultCenter.longitude > 75);
});
