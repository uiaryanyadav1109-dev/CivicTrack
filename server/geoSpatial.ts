import type { CivicIssue, IssuePriority, IssueStatus } from '../src/types/civic';
import { isIssueOverdue } from '../src/utils/civicLogic';
import {
  buildHeatmapCells,
  filterIssuesSpatial,
  haversineDistanceMeters,
  isValidCoordinatePair,
  type GeoBounds,
} from '../src/utils/geoLogic';
import { INDIA_STATES_AND_UTS } from '../src/utils/indiaGeo';
import { sanitizePlainText } from './validation';

export interface PublicMapIssue {
  id: string;
  complaintNumber: string;
  title: string;
  description: string;
  categoryId: string;
  categoryName: string;
  subcategory?: string;
  latitude: number;
  longitude: number;
  locationAddress: string;
  areaWard: string;
  stateUt?: string;
  district?: string;
  cityTown?: string;
  municipalityType?: CivicIssue['municipalityType'];
  pinCode?: string;
  landmark?: string;
  priority: IssuePriority;
  status: IssueStatus;
  assignedDepartmentId?: string;
  assignedDepartmentName?: string;
  supportCount: number;
  thumbnailUrl?: string;
  citizenVerified: boolean;
  isDemoSeed: boolean;
  overdue: boolean;
  aiRecommendedPriority?: IssuePriority;
  aiAnalysisStatus?: CivicIssue['aiAnalysisStatus'];
  createdAt: string;
  updatedAt: string;
}

export interface AuthorityMapIssue extends PublicMapIssue {
  officialRemarks?: string;
  assignedAuthorityId?: string;
}

export function toPublicMapIssue(issue: CivicIssue): PublicMapIssue {
  return {
    id: issue.id,
    complaintNumber: issue.complaintNumber,
    title: issue.title,
    description: issue.description,
    categoryId: issue.categoryId,
    categoryName: issue.categoryName,
    subcategory: issue.subcategory,
    latitude: Number(issue.latitude.toFixed(4)),
    longitude: Number(issue.longitude.toFixed(4)),
    locationAddress: issue.locationAddress,
    areaWard: issue.areaWard,
    stateUt: issue.stateUt,
    district: issue.district,
    cityTown: issue.cityTown,
    municipalityType: issue.municipalityType,
    pinCode: issue.pinCode,
    landmark: issue.landmark,
    priority: issue.priority,
    status: issue.status,
    assignedDepartmentId: issue.assignedDepartmentId,
    assignedDepartmentName: issue.assignedDepartmentName,
    supportCount: issue.supportCount,
    thumbnailUrl: issue.imageUrls?.[0] || issue.afterImageUrl || issue.beforeImageUrl,
    citizenVerified: issue.citizenVerified,
    isDemoSeed: issue.isDemoSeed,
    overdue: isIssueOverdue(issue),
    aiRecommendedPriority: issue.aiRecommendedPriority,
    aiAnalysisStatus: issue.aiAnalysisStatus,
    createdAt: issue.createdAt,
    updatedAt: issue.updatedAt,
  };
}

export function toAuthorityMapIssue(issue: CivicIssue): AuthorityMapIssue {
  return {
    ...toPublicMapIssue(issue),
    latitude: issue.latitude,
    longitude: issue.longitude,
    officialRemarks: issue.officialRemarks,
    assignedAuthorityId: issue.assignedAuthorityId,
  };
}

export function parseBoundedNumber(raw: unknown): number | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

export function validateCoordinateQuery(
  rawLat: unknown,
  rawLng: unknown
): { valid: true; lat: number; lng: number } | { valid: false; error: string } {
  const lat = parseBoundedNumber(rawLat);
  const lng = parseBoundedNumber(rawLng);
  if (lat === null || lng === null || !isValidCoordinatePair(lat, lng)) {
    return {
      valid: false,
      error: 'Invalid coordinates: latitude must be between -90 and 90, longitude between -180 and 180.',
    };
  }
  return { valid: true, lat, lng };
}

export function validateBoundsQuery(query: Record<string, unknown>):
  | { valid: true; bounds: GeoBounds }
  | { valid: false; error: string } {
  const north = parseBoundedNumber(query.north);
  const south = parseBoundedNumber(query.south);
  const east = parseBoundedNumber(query.east);
  const west = parseBoundedNumber(query.west);

  if (
    north === null ||
    south === null ||
    east === null ||
    west === null ||
    !isValidCoordinatePair(north, east) ||
    !isValidCoordinatePair(south, west)
  ) {
    return {
      valid: false,
      error: 'Invalid bounds: north, south, east, and west must be valid numeric coordinates.',
    };
  }

  if (south > north) {
    return {
      valid: false,
      error: 'Invalid bounds: south latitude cannot exceed north latitude.',
    };
  }

  return { valid: true, bounds: { north, south, east, west } };
}

export function paginateList<T>(
  items: T[],
  rawPage: unknown,
  rawLimit: unknown
): {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
} {
  const pageNum = Math.max(1, Math.floor(Number(rawPage) || 1));
  const limitNum = Math.min(200, Math.max(1, Math.floor(Number(rawLimit) || 50)));
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limitNum));
  const safePage = Math.min(pageNum, totalPages);
  const start = (safePage - 1) * limitNum;
  return {
    items: items.slice(start, start + limitNum),
    total,
    page: safePage,
    limit: limitNum,
    totalPages,
  };
}

export interface AreaSummaryStat {
  areaWard: string;
  stateUt?: string;
  total: number;
  resolved: number;
  pending: number;
  criticalOrHigh: number;
  overdue: number;
  resolutionRatePercent: number;
  topCategory: string;
  centerLatitude: number;
  centerLongitude: number;
}

export function computeAreaSummaries(issues: CivicIssue[]): {
  areas: AreaSummaryStat[];
  reportingBiasNotice: string;
} {
  const groups = new Map<string, CivicIssue[]>();
  for (const issue of issues) {
    const key = issue.areaWard || 'Unassigned Ward';
    const list = groups.get(key) ?? [];
    list.push(issue);
    groups.set(key, list);
  }

  const areas: AreaSummaryStat[] = Array.from(groups.entries())
    .map(([areaWard, group]) => {
      const resolved = group.filter(
        (i) => i.status === 'Resolved' || i.status === 'Verified'
      ).length;
      const pending = group.length - resolved;
      const criticalOrHigh = group.filter(
        (i) => i.priority === 'Critical' || i.priority === 'High'
      ).length;
      const overdue = group.filter((i) => isIssueOverdue(i)).length;

      const catCount = new Map<string, number>();
      let latSum = 0;
      let lngSum = 0;
      for (const item of group) {
        catCount.set(item.categoryName, (catCount.get(item.categoryName) ?? 0) + 1);
        latSum += item.latitude;
        lngSum += item.longitude;
      }

      const topCategory =
        Array.from(catCount.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'General';
      const stateUt = group.find((i) => i.stateUt)?.stateUt;

      return {
        areaWard,
        ...(stateUt ? { stateUt } : {}),
        total: group.length,
        resolved,
        pending,
        criticalOrHigh,
        overdue,
        resolutionRatePercent: group.length > 0 ? Math.round((resolved / group.length) * 100) : 0,
        topCategory,
        centerLatitude: Number((latSum / group.length).toFixed(5)),
        centerLongitude: Number((lngSum / group.length).toFixed(5)),
      };
    })
    .sort((a, b) => b.total - a.total);

  return {
    areas,
    reportingBiasNotice:
      'Area totals reflect submitted citizen reports rather than exhaustive municipal field audits. Lower complaint counts in an area may indicate under-reporting rather than fewer infrastructure issues.',
  };
}

export interface SpatialDuplicateCandidate {
  issue: CivicIssue;
  geographicDistanceMeters: number;
  sameCategory: boolean;
}

/**
 * Hybrid pre-filter: narrows candidate issues using geographic radius and optional category match
 * before sending compact candidates to Gemini for semantic comparison.
 */
export function findSpatialDuplicateCandidates(params: {
  latitude: number | null;
  longitude: number | null;
  categoryId?: string;
  existingIssues: CivicIssue[];
  maxRadiusMeters?: number;
  limit?: number;
}): SpatialDuplicateCandidate[] {
  const maxRadius = params.maxRadiusMeters ?? 1500;
  const maxItems = params.limit ?? 12;

  const active = params.existingIssues.filter(
    (issue) => issue.status !== 'Verified'
  );

  if (
    params.latitude === null ||
    params.longitude === null ||
    !isValidCoordinatePair(params.latitude, params.longitude)
  ) {
    return active.slice(0, maxItems).map((issue) => ({
      issue,
      geographicDistanceMeters: 0,
      sameCategory: Boolean(params.categoryId && issue.categoryId === params.categoryId),
    }));
  }

  const lat = params.latitude;
  const lng = params.longitude;

  const scored = active
    .filter((issue) => isValidCoordinatePair(issue.latitude, issue.longitude))
    .map((issue) => {
      const dist = haversineDistanceMeters(lat, lng, issue.latitude, issue.longitude);
      const sameCategory = Boolean(params.categoryId && issue.categoryId === params.categoryId);
      return { issue, geographicDistanceMeters: dist, sameCategory };
    })
    .filter((entry) => entry.geographicDistanceMeters <= maxRadius || entry.sameCategory)
    .sort((a, b) => {
      // Prioritize same category within radius, then nearest distance
      const aScore = a.geographicDistanceMeters - (a.sameCategory ? 400 : 0);
      const bScore = b.geographicDistanceMeters - (b.sameCategory ? 400 : 0);
      return aScore - bScore;
    });

  if (scored.length === 0) {
    return active.slice(0, Math.min(8, maxItems)).map((issue) => ({
      issue,
      geographicDistanceMeters: haversineDistanceMeters(lat, lng, issue.latitude, issue.longitude),
      sameCategory: Boolean(params.categoryId && issue.categoryId === params.categoryId),
    }));
  }

  return scored.slice(0, maxItems);
}

export function toGeoJsonFeatureCollection(
  issues: Array<PublicMapIssue | AuthorityMapIssue>
) {
  return {
    type: 'FeatureCollection' as const,
    features: issues.map((issue) => ({
      type: 'Feature' as const,
      id: issue.id,
      geometry: {
        type: 'Point' as const,
        coordinates: [issue.longitude, issue.latitude],
      },
      properties: {
        id: issue.id,
        complaintNumber: issue.complaintNumber,
        title: issue.title,
        categoryId: issue.categoryId,
        categoryName: issue.categoryName,
        priority: issue.priority,
        status: issue.status,
        areaWard: issue.areaWard,
        stateUt: issue.stateUt ?? null,
        cityTown: issue.cityTown ?? null,
        assignedDepartmentId: issue.assignedDepartmentId ?? null,
        supportCount: issue.supportCount,
        overdue: issue.overdue,
        createdAt: issue.createdAt,
      },
    })),
  };
}

export function getIndiaBoundaryReference() {
  return {
    country: 'India',
    defaultCenter: { latitude: 22.5937, longitude: 78.9629 },
    statesAndUts: INDIA_STATES_AND_UTS.map((s) => ({
      code: s.code,
      name: s.name,
      nameHi: s.nameHi,
      type: s.type,
      center: s.center,
      zoom: s.zoom,
      districtCount: s.sampleDistricts.length,
    })),
  };
}

export function toPhotoEvidencePoints(issues: CivicIssue[]) {
  return issues
    .filter((issue) => (issue.imageUrls && issue.imageUrls.length > 0) || issue.afterImageUrl)
    .map((issue) => ({
      issueId: issue.id,
      complaintNumber: issue.complaintNumber,
      title: issue.title,
      categoryName: issue.categoryName,
      status: issue.status,
      priority: issue.priority,
      areaWard: issue.areaWard,
      latitude: issue.latitude,
      longitude: issue.longitude,
      locationSource: issue.locationSource ?? 'map_pin',
      imageUrls: issue.imageUrls.slice(0, 3),
      afterImageUrl: issue.afterImageUrl ?? null,
      createdAt: issue.createdAt,
    }));
}

export function buildSpatialQueryResult(params: {
  issues: CivicIssue[];
  query: Record<string, unknown>;
  mode: 'public' | 'authority';
  departmentFilter?: string;
}) {
  const category = sanitizePlainText(params.query.category, 80) || undefined;
  const status = sanitizePlainText(params.query.status, 40) || undefined;
  const priority = sanitizePlainText(params.query.priority, 20) || undefined;
  const area = sanitizePlainText(params.query.area, 100) || undefined;
  const stateUt = sanitizePlainText(params.query.stateUt, 80) || undefined;
  const search = sanitizePlainText(params.query.search, 120) || undefined;
  const openOnly = params.query.openOnly === 'true' || params.query.openOnly === true;
  const escalatedOnly =
    params.query.escalatedOnly === 'true' || params.query.escalatedOnly === true;
  const overdueOnly = params.query.overdueOnly === 'true' || params.query.overdueOnly === true;
  const unassignedOnly =
    params.query.unassignedOnly === 'true' || params.query.unassignedOnly === true;
  const assignedToUid = sanitizePlainText(params.query.assignedToUid, 128) || undefined;
  const minSupportParsed = parseBoundedNumber(params.query.minSupport);
  const minSupport = minSupportParsed !== null && minSupportParsed > 0 ? minSupportParsed : undefined;
  const dateFrom = sanitizePlainText(params.query.dateFrom, 40) || undefined;
  const dateTo = sanitizePlainText(params.query.dateTo, 40) || undefined;

  let center: { latitude: number; longitude: number } | undefined;
  let radiusKm: number | undefined;
  if (params.query.lat !== undefined || params.query.lng !== undefined) {
    const coordCheck = validateCoordinateQuery(params.query.lat, params.query.lng);
    if (!coordCheck.valid) {
      throw new SpatialQueryError(coordCheck.error, 400);
    }
    const r = parseBoundedNumber(params.query.radiusKm);
    radiusKm = r !== null ? Math.min(50, Math.max(0.1, r)) : 5;
    center = { latitude: coordCheck.lat, longitude: coordCheck.lng };
  }

  let bounds: GeoBounds | undefined;
  if (
    params.query.north !== undefined ||
    params.query.south !== undefined ||
    params.query.east !== undefined ||
    params.query.west !== undefined
  ) {
    const boundsCheck = validateBoundsQuery(params.query);
    if (!boundsCheck.valid) {
      throw new SpatialQueryError(boundsCheck.error, 400);
    }
    bounds = boundsCheck.bounds;
  }

  const filtered = filterIssuesSpatial(params.issues, {
    category,
    status,
    priority,
    area,
    stateUt,
    search,
    bounds,
    center,
    radiusKm,
    departmentId: params.departmentFilter,
    openOnly,
    escalatedOnly,
    overdueOnly,
    unassignedOnly,
    assignedToUid: params.mode === 'authority' ? assignedToUid : undefined,
    minSupport,
    dateFrom,
    dateTo,
  });

  const paged = paginateList(filtered, params.query.page, params.query.limit);
  const mapped =
    params.mode === 'authority'
      ? paged.items.map(toAuthorityMapIssue)
      : paged.items.map(toPublicMapIssue);

  return {
    issues: mapped,
    geojson:
      params.query.format === 'geojson' ? toGeoJsonFeatureCollection(mapped) : undefined,
    pagination: {
      total: paged.total,
      page: paged.page,
      limit: paged.limit,
      totalPages: paged.totalPages,
    },
    heatmap: buildHeatmapCells(filtered, Number(params.query.zoom) || 13),
  };
}

export class SpatialQueryError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

// --- Nominatim Geocoding Proxy with TTL Cache & Sequential 1100ms Rate Queue ---
interface CachedEntry<T> {
  expiresAt: number;
  value: T;
}

const GEOCODE_CACHE_TTL_MS = 15 * 60 * 1000;
const NOMINATIM_MIN_INTERVAL_MS = 1100;
const geocodeCache = new Map<string, CachedEntry<GeocodeSuggestion[]>>();
const reverseCache = new Map<string, CachedEntry<ReverseGeocodeResult>>();

let nominatimQueueTail: Promise<void> = Promise.resolve();
let lastNominatimCallMs = 0;

async function enqueueNominatim<T>(task: () => Promise<T>): Promise<T> {
  const previous = nominatimQueueTail;
  let release!: () => void;
  nominatimQueueTail = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    const elapsed = Date.now() - lastNominatimCallMs;
    if (elapsed < NOMINATIM_MIN_INTERVAL_MS) {
      await new Promise((r) => setTimeout(r, NOMINATIM_MIN_INTERVAL_MS - elapsed));
    }
    lastNominatimCallMs = Date.now();
    return await task();
  } finally {
    release();
  }
}

export interface GeocodeSuggestion {
  displayName: string;
  shortLabel: string;
  areaWard: string;
  stateUt?: string;
  district?: string;
  cityTown?: string;
  pinCode?: string;
  latitude: number;
  longitude: number;
}

export interface ReverseGeocodeResult {
  locationAddress: string;
  areaWard: string;
  stateUt?: string;
  district?: string;
  cityTown?: string;
  pinCode?: string;
  latitude: number;
  longitude: number;
}

function formatIndianShortAddress(
  displayName: string,
  addr?: Record<string, string | undefined>
): {
  shortLabel: string;
  areaWard: string;
  stateUt?: string;
  district?: string;
  cityTown?: string;
  pinCode?: string;
} {
  const road = [addr?.house_number, addr?.road].filter(Boolean).join(' ').trim();
  const locality =
    addr?.neighbourhood ||
    addr?.suburb ||
    addr?.residential ||
    addr?.quarter ||
    addr?.city_district ||
    '';
  const cityTown = addr?.city || addr?.town || addr?.village || addr?.municipality || '';
  const district = (addr?.state_district || addr?.county || cityTown || '').replace(/\s+District$/i, '').trim();
  const stateUt = addr?.state || addr?.region || '';
  const rawPostcode = (addr?.postcode || '').replace(/\s+/g, '');
  const pinCode = /^[1-9][0-9]{5}$/.test(rawPostcode) ? rawPostcode : undefined;

  const parts = [road || displayName.split(',')[0], locality, cityTown, stateUt].filter(Boolean);
  const shortLabel = parts.join(', ').slice(0, 280) || displayName.slice(0, 280);
  const areaWard = (locality || cityTown || district || 'Municipal Ward').slice(0, 100);
  return {
    shortLabel,
    areaWard,
    ...(stateUt ? { stateUt } : {}),
    ...(district ? { district } : {}),
    ...(cityTown ? { cityTown } : {}),
    ...(pinCode ? { pinCode } : {}),
  };
}

export async function geocodeAddressNominatim(
  rawQuery: string,
  limitCount = 5
): Promise<GeocodeSuggestion[]> {
  const q = sanitizePlainText(rawQuery, 180);
  if (q.length < 3) {
    throw new SpatialQueryError('Enter at least 3 characters to search a location in India.', 400);
  }
  const safeLimit = Math.min(8, Math.max(1, Math.floor(limitCount)));
  const cacheKey = `in::${q.toLowerCase()}::${safeLimit}`;
  const cached = geocodeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  return enqueueNominatim(async () => {
    const recheck = geocodeCache.get(cacheKey);
    if (recheck && recheck.expiresAt > Date.now()) {
      return recheck.value;
    }

    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&addressdetails=1&limit=${safeLimit}&q=${encodeURIComponent(
      q
    )}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'CivicTrack-India-Portal/1.0 (civic-issue-mapping)',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.status === 429) {
        throw new SpatialQueryError('Geocoding rate limit reached. Please retry in a few seconds.', 429);
      }
      if (!res.ok) {
        throw new SpatialQueryError('Geocoding provider is temporarily unavailable.', 502);
      }

      const raw = (await res.json()) as Array<{
        display_name?: string;
        lat?: string;
        lon?: string;
        address?: Record<string, string | undefined>;
      }>;

      const suggestions: GeocodeSuggestion[] = raw
        .map((item) => {
          const latitude = Number(item.lat);
          const longitude = Number(item.lon);
          const displayName = sanitizePlainText(item.display_name, 300);
          const parsed = formatIndianShortAddress(displayName, item.address);
          return {
            displayName,
            shortLabel: parsed.shortLabel,
            areaWard: parsed.areaWard,
            stateUt: parsed.stateUt,
            district: parsed.district,
            cityTown: parsed.cityTown,
            pinCode: parsed.pinCode,
            latitude,
            longitude,
          };
        })
        .filter((s) => isValidCoordinatePair(s.latitude, s.longitude));

      geocodeCache.set(cacheKey, {
        expiresAt: Date.now() + GEOCODE_CACHE_TTL_MS,
        value: suggestions,
      });
      return suggestions;
    } catch (error) {
      clearTimeout(timer);
      if (error instanceof SpatialQueryError) throw error;
      throw new SpatialQueryError(
        'Unable to reach OpenStreetMap geocoding service right now. You can still place your pin directly on the map.',
        502
      );
    }
  });
}

export async function reverseGeocodeNominatim(
  lat: number,
  lng: number
): Promise<ReverseGeocodeResult> {
  if (!isValidCoordinatePair(lat, lng)) {
    throw new SpatialQueryError('Invalid coordinates for reverse geocoding.', 400);
  }

  const cacheKey = `${lat.toFixed(4)}:${lng.toFixed(4)}`;
  const cached = reverseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  return enqueueNominatim(async () => {
    const recheck = reverseCache.get(cacheKey);
    if (recheck && recheck.expiresAt > Date.now()) {
      return recheck.value;
    }

    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${lat}&lon=${lng}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'CivicTrack-India-Portal/1.0 (civic-issue-mapping)',
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        throw new SpatialQueryError('Reverse geocoding service unavailable.', 502);
      }

      const raw = (await res.json()) as {
        display_name?: string;
        address?: Record<string, string | undefined>;
      };
      const displayName = sanitizePlainText(raw.display_name, 300) || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      const parsed = formatIndianShortAddress(displayName, raw.address);

      const result: ReverseGeocodeResult = {
        locationAddress: parsed.shortLabel,
        areaWard: parsed.areaWard,
        stateUt: parsed.stateUt,
        district: parsed.district,
        cityTown: parsed.cityTown,
        pinCode: parsed.pinCode,
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lng.toFixed(6)),
      };

      reverseCache.set(cacheKey, {
        expiresAt: Date.now() + GEOCODE_CACHE_TTL_MS,
        value: result,
      });
      return result;
    } catch (error) {
      clearTimeout(timer);
      if (error instanceof SpatialQueryError) throw error;
      throw new SpatialQueryError(
        'Unable to reverse-geocode coordinates right now. Please enter the street address manually.',
        502
      );
    }
  });
}
