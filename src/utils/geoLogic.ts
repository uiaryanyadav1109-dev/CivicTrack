import type { CivicIssue, IssuePriority, IssueStatus } from '../types/civic';
import { isIssueOverdue } from './civicLogic';

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface GeoBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface MapClusterItem {
  id: string;
  latitude: number;
  longitude: number;
  count: number;
  issues: CivicIssue[];
  dominantPriority: IssuePriority;
  hasCriticalOrOverdue: boolean;
}

export interface HeatmapPoint {
  latitude: number;
  longitude: number;
  count: number;
  weight: number; // 0.2 .. 1.0
  criticalCount: number;
}

export interface SpatialFilterParams {
  category?: string;
  status?: string;
  priority?: string;
  stateUt?: string;
  area?: string;
  search?: string;
  bounds?: GeoBounds;
  center?: GeoPoint;
  radiusKm?: number;
  departmentId?: string;
  openOnly?: boolean;
  escalatedOnly?: boolean;
  overdueOnly?: boolean;
  unassignedOnly?: boolean;
  assignedToUid?: string;
  minSupport?: number;
  dateFrom?: string;
  dateTo?: string;
}

const EARTH_RADIUS_METERS = 6371000;

export function isValidLatitude(lat: unknown): lat is number {
  return typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90;
}

export function isValidLongitude(lng: unknown): lng is number {
  return typeof lng === 'number' && Number.isFinite(lng) && lng >= -180 && lng <= 180;
}

export function isValidCoordinatePair(lat: unknown, lng: unknown): boolean {
  return isValidLatitude(lat) && isValidLongitude(lng);
}

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  return Number((haversineDistanceMeters(lat1, lng1, lat2, lng2) / 1000).toFixed(2));
}

export function isWithinBounds(lat: number, lng: number, bounds: GeoBounds): boolean {
  if (lat < bounds.south || lat > bounds.north) return false;
  if (bounds.west <= bounds.east) {
    return lng >= bounds.west && lng <= bounds.east;
  }
  // Handles bounds crossing the antimeridian
  return lng >= bounds.west || lng <= bounds.east;
}

export function filterIssuesSpatial(
  issues: CivicIssue[],
  filters: SpatialFilterParams
): CivicIssue[] {
  const searchLower = filters.search?.trim().toLowerCase() ?? '';
  const areaLower = filters.area?.trim().toLowerCase() ?? '';
  const fromMs = filters.dateFrom ? Date.parse(filters.dateFrom) : NaN;
  const toMs = filters.dateTo ? Date.parse(filters.dateTo) : NaN;

  return issues.filter((issue) => {
    if (!isValidCoordinatePair(issue.latitude, issue.longitude)) return false;

    if (
      filters.category &&
      filters.category !== 'All' &&
      issue.categoryId !== filters.category &&
      issue.categoryName.toLowerCase() !== filters.category.toLowerCase()
    ) {
      return false;
    }

    if (filters.status && filters.status !== 'All' && issue.status !== filters.status) {
      return false;
    }

    if (filters.openOnly && (issue.status === 'Resolved' || issue.status === 'Verified')) {
      return false;
    }

    if (filters.escalatedOnly && !issue.escalated) {
      return false;
    }

    if (filters.overdueOnly && !isIssueOverdue(issue)) {
      return false;
    }

    if (filters.unassignedOnly && issue.assignedAuthorityId) {
      return false;
    }

    if (filters.assignedToUid && issue.assignedAuthorityId !== filters.assignedToUid) {
      return false;
    }

    if (
      typeof filters.minSupport === 'number' &&
      Number.isFinite(filters.minSupport) &&
      filters.minSupport > 0 &&
      issue.supportCount < filters.minSupport
    ) {
      return false;
    }

    if (Number.isFinite(fromMs) || Number.isFinite(toMs)) {
      const createdMs = Date.parse(issue.createdAt);
      if (Number.isFinite(fromMs) && createdMs < fromMs) return false;
      if (Number.isFinite(toMs) && createdMs > toMs) return false;
    }

    if (filters.priority && filters.priority !== 'All' && issue.priority !== filters.priority) {
      return false;
    }

    const stateLower = filters.stateUt?.trim().toLowerCase() ?? '';
    if (
      stateLower &&
      stateLower !== 'all' &&
      !(issue.stateUt ?? '').toLowerCase().includes(stateLower) &&
      !issue.locationAddress.toLowerCase().includes(stateLower)
    ) {
      return false;
    }

    if (
      areaLower &&
      areaLower !== 'all' &&
      !issue.areaWard.toLowerCase().includes(areaLower) &&
      !(issue.cityTown ?? '').toLowerCase().includes(areaLower) &&
      !issue.locationAddress.toLowerCase().includes(areaLower)
    ) {
      return false;
    }

    if (filters.departmentId && filters.departmentId !== 'All') {
      if (issue.assignedDepartmentId !== filters.departmentId) return false;
    }

    if (searchLower) {
      const hay = [
        issue.complaintNumber,
        issue.title,
        issue.categoryName,
        issue.areaWard,
        issue.cityTown ?? '',
        issue.district ?? '',
        issue.stateUt ?? '',
        issue.pinCode ?? '',
        issue.locationAddress,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }

    if (filters.bounds && !isWithinBounds(issue.latitude, issue.longitude, filters.bounds)) {
      return false;
    }

    if (
      filters.center &&
      typeof filters.radiusKm === 'number' &&
      Number.isFinite(filters.radiusKm) &&
      filters.radiusKm > 0
    ) {
      const distKm = haversineDistanceKm(
        filters.center.latitude,
        filters.center.longitude,
        issue.latitude,
        issue.longitude
      );
      if (distKm > filters.radiusKm) return false;
    }

    return true;
  });
}

const PRIORITY_RANK: Record<IssuePriority, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

export function clusterIssuesByGrid(
  issues: CivicIssue[],
  zoom: number
): MapClusterItem[] {
  if (issues.length === 0) return [];
  // Above zoom 16, show individual pins directly so overlapping repairs can be picked
  if (zoom >= 16) {
    return issues.map((issue) => ({
      id: issue.id,
      latitude: issue.latitude,
      longitude: issue.longitude,
      count: 1,
      issues: [issue],
      dominantPriority: issue.priority,
      hasCriticalOrOverdue: issue.priority === 'Critical',
    }));
  }

  // Adaptive cell size in degrees roughly matching screen cluster distance
  const cellDeg = Math.max(0.0015, 0.28 / Math.pow(2, Math.max(8, zoom) - 8));
  const buckets = new Map<string, CivicIssue[]>();

  for (const issue of issues) {
    const latKey = Math.floor((issue.latitude + 90) / cellDeg);
    const lngKey = Math.floor((issue.longitude + 180) / cellDeg);
    const key = `${latKey}:${lngKey}`;
    const list = buckets.get(key) ?? [];
    list.push(issue);
    buckets.set(key, list);
  }

  return Array.from(buckets.entries()).map(([key, bucket]) => {
    const avgLat = bucket.reduce((sum, i) => sum + i.latitude, 0) / bucket.length;
    const avgLng = bucket.reduce((sum, i) => sum + i.longitude, 0) / bucket.length;
    let dominant: IssuePriority = 'Low';
    for (const item of bucket) {
      if (PRIORITY_RANK[item.priority] > PRIORITY_RANK[dominant]) {
        dominant = item.priority;
      }
    }
    return {
      id: bucket.length === 1 ? bucket[0].id : `cluster-${key}`,
      latitude: Number(avgLat.toFixed(6)),
      longitude: Number(avgLng.toFixed(6)),
      count: bucket.length,
      issues: bucket,
      dominantPriority: dominant,
      hasCriticalOrOverdue: bucket.some((i) => i.priority === 'Critical'),
    };
  });
}

export function buildHeatmapCells(issues: CivicIssue[], zoom = 13): HeatmapPoint[] {
  if (issues.length === 0) return [];
  const cellDeg = Math.max(0.002, 0.08 / Math.pow(2, Math.max(10, zoom) - 10));
  const buckets = new Map<string, CivicIssue[]>();

  for (const issue of issues) {
    const latKey = Math.floor((issue.latitude + 90) / cellDeg);
    const lngKey = Math.floor((issue.longitude + 180) / cellDeg);
    const key = `${latKey}:${lngKey}`;
    const list = buckets.get(key) ?? [];
    list.push(issue);
    buckets.set(key, list);
  }

  let maxScore = 1;
  const raw = Array.from(buckets.values()).map((bucket) => {
    const avgLat = bucket.reduce((s, i) => s + i.latitude, 0) / bucket.length;
    const avgLng = bucket.reduce((s, i) => s + i.longitude, 0) / bucket.length;
    const criticalCount = bucket.filter((i) => i.priority === 'Critical' || i.priority === 'High').length;
    const score = bucket.reduce((s, i) => s + PRIORITY_RANK[i.priority], 0);
    if (score > maxScore) maxScore = score;
    return {
      latitude: Number(avgLat.toFixed(6)),
      longitude: Number(avgLng.toFixed(6)),
      count: bucket.length,
      criticalCount,
      score,
    };
  });

  return raw.map((cell) => ({
    latitude: cell.latitude,
    longitude: cell.longitude,
    count: cell.count,
    criticalCount: cell.criticalCount,
    weight: Number(Math.max(0.25, Math.min(1, cell.score / maxScore)).toFixed(2)),
  }));
}

export interface CategoryMarkerMeta {
  key:
    | 'road'
    | 'garbage'
    | 'streetlight'
    | 'drainage'
    | 'water'
    | 'infrastructure'
    | 'sanitation'
    | 'other';
  label: string;
  accentHex: string;
  svgPath: string;
}

export function getCategoryMarkerMeta(
  categoryId: string,
  categoryName?: string
): CategoryMarkerMeta {
  const id = `${categoryId} ${categoryName ?? ''}`.toLowerCase();

  if (id.includes('road') && !id.includes('sign')) {
    return {
      key: 'road',
      label: 'Road damage and potholes',
      accentHex: '#B45309',
      svgPath: 'M4 19L8 5M20 19L16 5M12 7v2m0 4v2m0 3v1',
    };
  }
  if (id.includes('pothole')) {
    return {
      key: 'road',
      label: 'Road damage and potholes',
      accentHex: '#B45309',
      svgPath: 'M4 19L8 5M20 19L16 5M12 7v2m0 4v2m0 3v1',
    };
  }
  if (id.includes('toilet')) {
    return {
      key: 'sanitation',
      label: 'Public toilets and sanitation',
      accentHex: '#0F766E',
      svgPath: 'M12 3v3m-4 2h8l1 12H7L8 8zm-3 4h14',
    };
  }
  if (id.includes('garbage') || id.includes('waste') || id.includes('trash') || id.includes('sanitation')) {
    return {
      key: 'garbage',
      label: 'Garbage collection and sanitation',
      accentHex: '#4D7C0F',
      svgPath: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5',
    };
  }
  if (id.includes('light') || id.includes('signal') || id.includes('traffic')) {
    return {
      key: 'streetlight',
      label: 'Streetlights & Traffic Signals',
      accentHex: '#D97706',
      svgPath: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.7.5 1.1 1.3 1.2 2.1h4.6c.1-.8.5-1.6 1.2-2.1A6 6 0 0 0 12 3z',
    };
  }
  if (id.includes('drain') || id.includes('waterlogging') || id.includes('flood')) {
    return {
      key: 'drainage',
      label: 'Drainage and waterlogging',
      accentHex: '#0369A1',
      svgPath: 'M3 8h18M5 12h14M7 16h10M8 8v8M12 8v8M16 8v8',
    };
  }
  if (id.includes('water')) {
    return {
      key: 'water',
      label: 'Water supply problems',
      accentHex: '#0284C7',
      svgPath: 'M12 3s6 6.4 6 10.5a6 6 0 1 1-12 0C6 9.4 12 3 12 3z',
    };
  }
  if (
    id.includes('infra') ||
    id.includes('footpath') ||
    id.includes('sidewalk') ||
    id.includes('pedestrian') ||
    id.includes('park') ||
    id.includes('bridge') ||
    id.includes('construction')
  ) {
    return {
      key: 'infrastructure',
      label: 'Public Infrastructure & Footpaths',
      accentHex: '#14532D',
      svgPath: 'M3 20h18M5 20V9l7-4 7 4v11M9 20v-5h6v5',
    };
  }
  if (id.includes('stray') || id.includes('animal')) {
    return {
      key: 'other',
      label: 'Stray animal-related civic concerns',
      accentHex: '#7C2D12',
      svgPath: 'M12 13c-2.5 0-4.5 2-4.5 4.2 0 1.4 1.1 2.3 2.5 2.3.9 0 1.4-.3 2-.3s1.1.3 2 .3c1.4 0 2.5-.9 2.5-2.3C16.5 15 14.5 13 12 13z',
    };
  }
  return {
    key: 'other',
    label: 'Other civic issues',
    accentHex: '#475569',
    svgPath: 'M12 9v4m0 4h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  };
}

export function getStatusMarkerStyle(status: IssueStatus): {
  ringHex: string;
  fillHex: string;
  badgeClass: string;
} {
  switch (status) {
    case 'Verified':
      return { ringHex: '#14532D', fillHex: '#14532D', badgeClass: 'bg-[#14532D] text-white' };
    case 'Resolved':
      return { ringHex: '#10B981', fillHex: '#10B981', badgeClass: 'bg-emerald-600 text-white' };
    case 'In Progress':
      return { ringHex: '#0284C7', fillHex: '#0284C7', badgeClass: 'bg-sky-600 text-white' };
    case 'Assigned':
      return { ringHex: '#4F46E5', fillHex: '#4F46E5', badgeClass: 'bg-indigo-600 text-white' };
    case 'Under Review':
      return { ringHex: '#D97706', fillHex: '#D97706', badgeClass: 'bg-amber-600 text-white' };
    case 'Reopened':
      return { ringHex: '#DC2626', fillHex: '#DC2626', badgeClass: 'bg-red-600 text-white' };
    default:
      return { ringHex: '#475569', fillHex: '#475569', badgeClass: 'bg-slate-600 text-white' };
  }
}

export function getPriorityMarkerStyle(priority: IssuePriority): {
  dotHex: string;
  borderHex: string;
  label: string;
} {
  switch (priority) {
    case 'Critical':
      return { dotHex: '#DC2626', borderHex: '#991B1B', label: 'Critical' };
    case 'High':
      return { dotHex: '#EA580C', borderHex: '#9A3412', label: 'High' };
    case 'Medium':
      return { dotHex: '#F59E0B', borderHex: '#B45309', label: 'Medium' };
    default:
      return { dotHex: '#64748B', borderHex: '#334155', label: 'Low' };
  }
}

export type BasemapId = 'street' | 'light' | 'dark' | 'terrain' | 'satellite' | 'hybrid';

export interface BasemapPreset {
  id: BasemapId;
  label: string;
  shortLabel: string;
  url: string;
  attribution: string;
  maxZoom: number;
  overlayUrl?: string;
  overlayAttribution?: string;
  isNativeDark: boolean;
}

function readViteEnv(key: string): string | undefined {
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const val = metaEnv?.[key];
    return typeof val === 'string' && val.trim() ? val.trim() : undefined;
  } catch {
    return undefined;
  }
}

const mapTilerKey = readViteEnv('VITE_MAPTILER_KEY');

export const BASEMAP_PRESETS: Record<BasemapId, BasemapPreset> = {
  street: {
    id: 'street',
    label: 'Street Map (Esri)',
    shortLabel: 'Street',
    url:
      readViteEnv('VITE_MAP_TILE_URL') ||
      (mapTilerKey
        ? `https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png?key=${mapTilerKey}`
        : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'),
    attribution:
      readViteEnv('VITE_MAP_TILE_ATTRIBUTION') ||
      (mapTilerKey
        ? '&copy; MapTiler &copy; OpenStreetMap contributors'
        : 'Tiles &copy; Esri &mdash; Source: Esri, DeLorme, NAVTEQ, TomTom'),
    maxZoom: 19,
    isNativeDark: false,
  },
  light: {
    id: 'light',
    label: 'Minimal Light Canvas',
    shortLabel: 'Light',
    url:
      readViteEnv('VITE_MAP_LIGHT_TILE_URL') ||
      (mapTilerKey
        ? `https://api.maptiler.com/maps/dataviz-light/{z}/{x}/{y}.png?key=${mapTilerKey}`
        : 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}'),
    attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
    maxZoom: 16,
    overlayUrl: mapTilerKey
      ? undefined
      : 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    overlayAttribution: '&copy; Esri',
    isNativeDark: false,
  },
  dark: {
    id: 'dark',
    label: 'Dark Operational',
    shortLabel: 'Dark',
    url:
      readViteEnv('VITE_MAP_DARK_TILE_URL') ||
      (mapTilerKey
        ? `https://api.maptiler.com/maps/dataviz-dark/{z}/{x}/{y}.png?key=${mapTilerKey}`
        : 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'),
    attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
    maxZoom: 16,
    overlayUrl: mapTilerKey
      ? undefined
      : 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
    overlayAttribution: '&copy; Esri',
    isNativeDark: true,
  },
  terrain: {
    id: 'terrain',
    label: 'Terrain & Contours',
    shortLabel: 'Terrain',
    url:
      readViteEnv('VITE_MAP_TERRAIN_TILE_URL') ||
      (mapTilerKey
        ? `https://api.maptiler.com/maps/outdoor-v2/{z}/{x}/{y}.png?key=${mapTilerKey}`
        : 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png'),
    attribution: 'Map data: &copy; OpenStreetMap contributors, SRTM | Style: &copy; OpenTopoMap',
    maxZoom: 17,
    isNativeDark: false,
  },
  satellite: {
    id: 'satellite',
    label: 'Satellite Imagery',
    shortLabel: 'Satellite',
    url:
      readViteEnv('VITE_MAP_SATELLITE_TILE_URL') ||
      (mapTilerKey
        ? `https://api.maptiler.com/maps/satellite/{z}/{x}/{y}.jpg?key=${mapTilerKey}`
        : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'),
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    maxZoom: 18,
    isNativeDark: false,
  },
  hybrid: {
    id: 'hybrid',
    label: 'Hybrid (Satellite + Labels)',
    shortLabel: 'Hybrid',
    url:
      readViteEnv('VITE_MAP_HYBRID_TILE_URL') ||
      readViteEnv('VITE_MAP_SATELLITE_TILE_URL') ||
      (mapTilerKey
        ? `https://api.maptiler.com/maps/hybrid/{z}/{x}/{y}.jpg?key=${mapTilerKey}`
        : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'),
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    maxZoom: 18,
    overlayUrl: mapTilerKey
      ? undefined
      : readViteEnv('VITE_MAP_HYBRID_LABELS_URL') ||
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    overlayAttribution: 'Labels &copy; Esri',
    isNativeDark: false,
  },
};

export function resolveBasemapPreset(
  requested: BasemapId | 'auto',
  resolvedTheme: 'light' | 'dark'
): BasemapPreset {
  if (requested === 'auto') {
    return resolvedTheme === 'dark' ? BASEMAP_PRESETS.dark : BASEMAP_PRESETS.street;
  }
  return BASEMAP_PRESETS[requested] ?? BASEMAP_PRESETS.street;
}

export interface FieldRoutePlan {
  stops: CivicIssue[];
  totalDistanceKm: number;
}

/**
 * Greedy nearest-neighbor itinerary across open/pending geo-tagged issues for field inspection routing.
 */
export function buildNearestNeighborRoute(
  issues: CivicIssue[],
  origin?: { latitude: number; longitude: number },
  maxStops = 10
): FieldRoutePlan {
  const candidates = issues.filter(
    (i) =>
      i.status !== 'Verified' &&
      i.status !== 'Resolved' &&
      isValidCoordinatePair(i.latitude, i.longitude)
  );
  if (candidates.length === 0) {
    return { stops: [], totalDistanceKm: 0 };
  }

  const remaining = [...candidates];
  const ordered: CivicIssue[] = [];
  let totalDistanceMeters = 0;

  let currentLat: number;
  let currentLng: number;

  if (origin && isValidCoordinatePair(origin.latitude, origin.longitude)) {
    currentLat = origin.latitude;
    currentLng = origin.longitude;
  } else {
    // Seed at highest severity pending issue
    remaining.sort((a, b) => PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]);
    const first = remaining.shift()!;
    ordered.push(first);
    currentLat = first.latitude;
    currentLng = first.longitude;
  }

  while (remaining.length > 0 && ordered.length < maxStops) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let idx = 0; idx < remaining.length; idx++) {
      const candidate = remaining[idx];
      const dist = haversineDistanceMeters(
        currentLat,
        currentLng,
        candidate.latitude,
        candidate.longitude
      );
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    }
    const next = remaining.splice(bestIdx, 1)[0];
    if (ordered.length > 0 || (origin && isValidCoordinatePair(origin.latitude, origin.longitude))) {
      totalDistanceMeters += Number.isFinite(bestDist) ? bestDist : 0;
    }
    ordered.push(next);
    currentLat = next.latitude;
    currentLng = next.longitude;
  }

  return {
    stops: ordered,
    totalDistanceKm: Number((totalDistanceMeters / 1000).toFixed(2)),
  };
}

export function buildExternalDirectionsUrl(
  stops: Array<{ latitude: number; longitude: number }>
): string | null {
  const valid = stops.filter((s) => isValidCoordinatePair(s.latitude, s.longitude));
  if (valid.length === 0) return null;
  const dest = valid[valid.length - 1];
  const url = new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api', '1');
  url.searchParams.set('destination', `${dest.latitude.toFixed(6)},${dest.longitude.toFixed(6)}`);
  if (valid.length > 1) {
    const waypoints = valid
      .slice(0, -1)
      .slice(0, 8)
      .map((s) => `${s.latitude.toFixed(6)},${s.longitude.toFixed(6)}`)
      .join('|');
    if (waypoints) {
      url.searchParams.set('waypoints', waypoints);
    }
  }
  return url.toString();
}

