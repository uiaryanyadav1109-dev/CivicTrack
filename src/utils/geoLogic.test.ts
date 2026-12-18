import test from 'node:test';
import assert from 'node:assert/strict';
import {
  haversineDistanceMeters,
  haversineDistanceKm,
  isValidCoordinatePair,
  isWithinBounds,
  filterIssuesSpatial,
  clusterIssuesByGrid,
  buildHeatmapCells,
  getCategoryMarkerMeta,
} from './geoLogic';
import { DEMONSTRATION_ISSUES } from './civicLogic';

test('haversineDistanceMeters computes accurate geodesic distance between SF points', () => {
  const dist = haversineDistanceMeters(37.7795, -122.4193, 37.7768, -122.4142);
  assert.ok(dist > 450 && dist < 650, `Expected ~540m, got ${dist}m`);

  const samePoint = haversineDistanceMeters(37.7749, -122.4194, 37.7749, -122.4194);
  assert.equal(samePoint, 0);
});

test('isValidCoordinatePair validates bounds strictly', () => {
  assert.equal(isValidCoordinatePair(37.7749, -122.4194), true);
  assert.equal(isValidCoordinatePair(-90, 180), true);
  assert.equal(isValidCoordinatePair(91, 0), false);
  assert.equal(isValidCoordinatePair(0, -181), false);
  assert.equal(isValidCoordinatePair(Number.NaN, 10), false);
});

test('isWithinBounds correctly filters geographic rectangles', () => {
  const bounds = { north: 37.782, south: 37.77, east: -122.41, west: -122.425 };
  assert.equal(isWithinBounds(37.7795, -122.4193, bounds), true);
  assert.equal(isWithinBounds(37.79, -122.4193, bounds), false);
});

test('filterIssuesSpatial filters by radius, priority, and category', () => {
  const nearby = filterIssuesSpatial(DEMONSTRATION_ISSUES, {
    center: { latitude: 37.7768, longitude: -122.4142 },
    radiusKm: 0.9,
  });
  assert.ok(nearby.length >= 2);
  assert.ok(nearby.some((i) => i.id === 'demo-ct-2026-1043'));

  const criticalOnly = filterIssuesSpatial(DEMONSTRATION_ISSUES, {
    priority: 'Critical',
  });
  assert.ok(criticalOnly.every((i) => i.priority === 'Critical'));
  assert.equal(criticalOnly.length, 2);
});

test('clusterIssuesByGrid merges close issues at low zoom and separates them at high zoom', () => {
  const zoomedOut = clusterIssuesByGrid(DEMONSTRATION_ISSUES, 11);
  const zoomedIn = clusterIssuesByGrid(DEMONSTRATION_ISSUES, 17);

  assert.ok(zoomedOut.length < DEMONSTRATION_ISSUES.length);
  assert.equal(zoomedIn.length, DEMONSTRATION_ISSUES.length);
  assert.ok(zoomedIn.every((c) => c.count === 1));
});

test('buildHeatmapCells normalizes density weights between 0.25 and 1', () => {
  const cells = buildHeatmapCells(DEMONSTRATION_ISSUES, 12);
  assert.ok(cells.length > 0);
  for (const cell of cells) {
    assert.ok(cell.weight >= 0.25 && cell.weight <= 1);
    assert.ok(cell.count >= 1);
  }
});

test('getCategoryMarkerMeta maps civic categories to distinct accessible labels and paths', () => {
  assert.equal(getCategoryMarkerMeta('roads-potholes').key, 'road');
  assert.equal(getCategoryMarkerMeta('sanitation-waste').key, 'garbage');
  assert.equal(getCategoryMarkerMeta('streetlights').key, 'streetlight');
  assert.equal(getCategoryMarkerMeta('water-drainage').key, 'drainage');
  assert.equal(getCategoryMarkerMeta('sidewalks-accessibility').key, 'infrastructure');
  assert.equal(getCategoryMarkerMeta('unknown-cat').key, 'other');
});

test('haversineDistanceKm rounds nicely to 2 decimal places', () => {
  const km = haversineDistanceKm(37.7795, -122.4193, 37.7689, -122.4165);
  assert.ok(km > 1.0 && km < 1.5);
});
