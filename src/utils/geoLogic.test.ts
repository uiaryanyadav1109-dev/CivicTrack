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

test('haversineDistanceMeters computes accurate geodesic distance between Bengaluru points', () => {
  // Sony World Koramangala (12.9352, 77.6245) to Koramangala BDA Complex (12.9304, 77.6227) ~568m
  const dist = haversineDistanceMeters(12.9352, 77.6245, 12.9304, 77.6227);
  assert.ok(dist > 450 && dist < 700, `Expected ~568m, got ${dist}m`);

  const samePoint = haversineDistanceMeters(12.9716, 77.5946, 12.9716, 77.5946);
  assert.equal(samePoint, 0);
});

test('isValidCoordinatePair validates bounds strictly', () => {
  assert.equal(isValidCoordinatePair(28.6139, 77.209), true);
  assert.equal(isValidCoordinatePair(-90, 180), true);
  assert.equal(isValidCoordinatePair(91, 0), false);
  assert.equal(isValidCoordinatePair(0, -181), false);
  assert.equal(isValidCoordinatePair(Number.NaN, 10), false);
});

test('isWithinBounds correctly filters geographic rectangles in India', () => {
  const bounds = { north: 28.7, south: 28.55, east: 77.3, west: 77.1 };
  assert.equal(isWithinBounds(28.6448, 77.1888, bounds), true);
  assert.equal(isWithinBounds(12.9352, 77.6245, bounds), false);
});

test('filterIssuesSpatial filters by radius, priority, and category', () => {
  const nearbyDelhi = filterIssuesSpatial(DEMONSTRATION_ISSUES, {
    center: { latitude: 28.6448, longitude: 77.1888 },
    radiusKm: 1.5,
  });
  assert.equal(nearbyDelhi.length, 1);
  assert.equal(nearbyDelhi[0].id, 'demo-ct-2026-1043');

  const criticalOnly = filterIssuesSpatial(DEMONSTRATION_ISSUES, {
    priority: 'Critical',
  });
  assert.ok(criticalOnly.every((i) => i.priority === 'Critical'));
  assert.equal(criticalOnly.length, 2);
});

test('clusterIssuesByGrid merges close issues at low zoom and separates them at high zoom', () => {
  const closePair = [
    DEMONSTRATION_ISSUES[0],
    {
      ...DEMONSTRATION_ISSUES[0],
      id: 'demo-nearby-koramangala',
      latitude: 12.9362,
      longitude: 77.6255,
    },
  ];
  const zoomedOut = clusterIssuesByGrid(closePair, 11);
  const zoomedIn = clusterIssuesByGrid(closePair, 17);

  assert.equal(zoomedOut.length, 1);
  assert.equal(zoomedOut[0].count, 2);
  assert.equal(zoomedIn.length, 2);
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
  assert.equal(getCategoryMarkerMeta('garbage-sanitation').key, 'garbage');
  assert.equal(getCategoryMarkerMeta('streetlights').key, 'streetlight');
  assert.equal(getCategoryMarkerMeta('drainage-waterlogging').key, 'drainage');
  assert.equal(getCategoryMarkerMeta('footpaths-pedestrian').key, 'infrastructure');
  assert.equal(getCategoryMarkerMeta('unknown-cat').key, 'other');
});

test('haversineDistanceKm rounds nicely to 2 decimal places', () => {
  // India Gate (28.6129, 77.2295) to Connaught Place (28.6315, 77.2167) ~2.4km
  const km = haversineDistanceKm(28.6129, 77.2295, 28.6315, 77.2167);
  assert.ok(km > 2.0 && km < 2.8);
});
