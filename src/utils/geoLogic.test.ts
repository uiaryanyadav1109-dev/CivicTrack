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
  getStatusMarkerStyle,
  resolveBasemapPreset,
  createBasemapPresets,
  appendMapTilerKey,
  isValidMapTilerKey,
  DEFAULT_OSM_TILE_URL,
  buildNearestNeighborRoute,
  buildExternalDirectionsUrl,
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

test('getStatusMarkerStyle supports all lifecycle states and escalated override', () => {
  assert.equal(getStatusMarkerStyle('Awaiting Authority Routing').fillHex, '#EA580C');
  assert.equal(getStatusMarkerStyle('Accepted').fillHex, '#0D9488');
  assert.equal(getStatusMarkerStyle('Closed').fillHex, '#065F46');
  assert.equal(getStatusMarkerStyle('In Progress', true).fillHex, '#DC2626');
});

test('haversineDistanceKm rounds nicely to 2 decimal places', () => {
  // India Gate (28.6129, 77.2295) to Connaught Place (28.6315, 77.2167) ~2.4km
  const km = haversineDistanceKm(28.6129, 77.2295, 28.6315, 77.2167);
  assert.ok(km > 2.0 && km < 2.8);
});

test('resolveBasemapPreset adapts auto basemap to active theme and supports all 5 styles', () => {
  const presets = createBasemapPresets({
    VITE_MAPTILER_KEY: 'test_real_key_123',
    VITE_MAP_TILE_URL: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    VITE_MAP_LIGHT_TILE_URL: 'https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png',
    VITE_MAP_DARK_TILE_URL: 'https://api.maptiler.com/maps/dataviz-dark/{z}/{x}/{y}.png',
    VITE_MAP_TERRAIN_TILE_URL: 'https://api.maptiler.com/maps/topo-v2/{z}/{x}/{y}.png',
    VITE_MAP_SATELLITE_TILE_URL: 'https://api.maptiler.com/tiles/satellite-v2/{z}/{x}/{y}.jpg',
    VITE_MAP_HYBRID_TILE_URL: 'https://api.maptiler.com/maps/hybrid/{z}/{x}/{y}.jpg',
  });

  const autoLight = resolveBasemapPreset('auto', 'light', presets);
  assert.equal(autoLight.id, 'light');
  assert.equal(autoLight.isNativeDark, false);
  assert.ok(autoLight.url.includes('?key=test_real_key_123'));
  assert.equal(autoLight.tileSize, 512);
  assert.equal(autoLight.zoomOffset, -1);

  const autoDark = resolveBasemapPreset('auto', 'dark', presets);
  assert.equal(autoDark.id, 'dark');
  assert.equal(autoDark.isNativeDark, true);
  assert.ok(autoDark.url.includes('?key=test_real_key_123'));

  assert.equal(resolveBasemapPreset('satellite', 'light', presets).url, 'https://api.maptiler.com/tiles/satellite-v2/{z}/{x}/{y}.jpg?key=test_real_key_123');
  assert.equal(resolveBasemapPreset('terrain', 'dark', presets).url, 'https://api.maptiler.com/maps/topo-v2/{z}/{x}/{y}.png?key=test_real_key_123');
  assert.equal(resolveBasemapPreset('hybrid', 'light', presets).url, 'https://api.maptiler.com/maps/hybrid/{z}/{x}/{y}.jpg?key=test_real_key_123');
});

test('createBasemapPresets uses distinct licensed fallback providers when MapTiler key is missing or placeholder', () => {
  assert.equal(isValidMapTilerKey('your_maptiler_api_key'), false);
  assert.equal(isValidMapTilerKey('real_key_abc'), true);
  assert.equal(
    appendMapTilerKey('https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png', 'abc'),
    'https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=abc'
  );

  const fallbackPresets = createBasemapPresets({
    VITE_MAPTILER_KEY: 'your_maptiler_api_key',
    VITE_MAP_LIGHT_TILE_URL: 'https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png',
    VITE_MAP_SATELLITE_TILE_URL: 'https://api.maptiler.com/tiles/satellite-v2/{z}/{x}/{y}.jpg',
  });

  assert.equal(fallbackPresets.street.url, DEFAULT_OSM_TILE_URL);
  assert.ok(fallbackPresets.light.url.includes('basemaps.cartocdn.com/light_all'));
  assert.ok(fallbackPresets.dark.url.includes('basemaps.cartocdn.com/dark_all'));
  assert.equal(fallbackPresets.dark.isNativeDark, true);
  assert.ok(fallbackPresets.terrain.url.includes('opentopomap.org'));
  assert.ok(fallbackPresets.satellite.url.includes('arcgisonline.com'));
  assert.ok(fallbackPresets.hybrid.url.includes('arcgisonline.com'));
  assert.ok(Boolean(fallbackPresets.hybrid.overlayUrl));
  assert.equal(fallbackPresets.light.isFallback, true);
  assert.equal(fallbackPresets.light.tileSize, 256);
  assert.equal(fallbackPresets.light.zoomOffset, 0);
});

test('buildNearestNeighborRoute orders pending geo-tagged issues and skips resolved/verified complaints', () => {
  const plan = buildNearestNeighborRoute(
    DEMONSTRATION_ISSUES,
    { latitude: 28.645, longitude: 77.189 },
    5
  );
  assert.ok(plan.stops.length > 0);
  assert.ok(plan.stops.every((s) => s.status !== 'Resolved' && s.status !== 'Verified'));
  assert.equal(plan.stops[0].areaWard.includes('Karol Bagh'), true);
  assert.ok(plan.totalDistanceKm >= 0);

  const empty = buildNearestNeighborRoute([]);
  assert.equal(empty.stops.length, 0);
  assert.equal(empty.totalDistanceKm, 0);
});

test('buildExternalDirectionsUrl builds Google Maps directions URL with destination and waypoints', () => {
  assert.equal(buildExternalDirectionsUrl([]), null);
  const single = buildExternalDirectionsUrl([{ latitude: 12.9352, longitude: 77.6245 }]);
  assert.ok(single?.includes('destination=12.935200%2C77.624500'));
  assert.equal(single?.includes('waypoints='), false);

  const multi = buildExternalDirectionsUrl([
    { latitude: 12.9352, longitude: 77.6245 },
    { latitude: 12.9716, longitude: 77.5946 },
  ]);
  assert.ok(multi?.includes('waypoints='));
});
