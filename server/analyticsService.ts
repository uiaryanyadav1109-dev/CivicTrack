import type {
  AdminAnalyticsPayload,
  AnalyticsFilterState,
  AuthorityMember,
  CivicIssue,
  Department,
  IssueCategory,
  PlatformSettings,
  PublicTransparencyPayload,
} from '../src/types/civic';
import { DEFAULT_CATEGORIES, DEFAULT_DEPARTMENTS } from '../src/utils/civicLogic';
import { DEFAULT_PLATFORM_SETTINGS } from '../src/utils/authorityLogic';
import {
  buildAdminAnalyticsPayload,
  buildPublicTransparencyPayload,
  DEFAULT_ANALYTICS_FILTERS,
  detectRecurringCivicHotspots,
  filterIssuesForAnalytics,
  normalizeAnalyticsFilters,
} from '../src/utils/analyticsLogic';
import {
  fetchCollectionRest,
  fetchIssuesFromFirestoreRest,
  fetchPlatformSettingsRest,
  type VerifiedActorRole,
} from './firestorePublicReader';
import { sanitizePlainText } from './validation';

const CACHE_TTL_MS = 45_000;
const MAX_CACHE_ENTRIES = 60;

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const analyticsCache = new Map<string, CacheEntry<unknown>>();

export function invalidateAnalyticsCache(): void {
  analyticsCache.clear();
}

export function getAnalyticsCacheSize(): number {
  return analyticsCache.size;
}

function getCachedValue<T>(key: string, nowMs = Date.now()): T | null {
  const hit = analyticsCache.get(key);
  if (!hit) return null;
  if (nowMs >= hit.expiresAt) {
    analyticsCache.delete(key);
    return null;
  }
  return hit.data as T;
}

function setCachedValue<T>(key: string, data: T, nowMs = Date.now()): void {
  if (analyticsCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = analyticsCache.keys().next().value;
    if (oldestKey) analyticsCache.delete(oldestKey);
  }
  analyticsCache.set(key, {
    expiresAt: nowMs + CACHE_TTL_MS,
    data,
  });
}

const ISO_DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export class AnalyticsQueryError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function parseAnalyticsFiltersFromQuery(
  query: Record<string, unknown>
): AnalyticsFilterState {
  const rawPreset = sanitizePlainText(query.datePreset ?? query.preset, 20);
  const datePreset = rawPreset || DEFAULT_ANALYTICS_FILTERS.datePreset;
  if (!['7d', '30d', '90d', '365d', 'all', 'custom'].includes(datePreset)) {
    throw new AnalyticsQueryError('Invalid datePreset. Allowed: 7d, 30d, 90d, 365d, all, custom.');
  }

  const rawGranularity = sanitizePlainText(query.granularity, 20) || DEFAULT_ANALYTICS_FILTERS.granularity;
  if (!['daily', 'weekly', 'monthly', 'yearly'].includes(rawGranularity)) {
    throw new AnalyticsQueryError('Invalid granularity. Allowed: daily, weekly, monthly, yearly.');
  }

  const fromDate = sanitizePlainText(query.fromDate ?? query.from, 20);
  const toDate = sanitizePlainText(query.toDate ?? query.to, 20);
  if (fromDate && !ISO_DATE_ONLY.test(fromDate)) {
    throw new AnalyticsQueryError('Invalid fromDate format. Expected YYYY-MM-DD.');
  }
  if (toDate && !ISO_DATE_ONLY.test(toDate)) {
    throw new AnalyticsQueryError('Invalid toDate format. Expected YYYY-MM-DD.');
  }
  if (fromDate && toDate && Date.parse(fromDate) > Date.parse(toDate)) {
    throw new AnalyticsQueryError('fromDate cannot be later than toDate.');
  }

  return normalizeAnalyticsFilters({
    datePreset: datePreset as AnalyticsFilterState['datePreset'],
    fromDate,
    toDate,
    departmentId: sanitizePlainText(query.departmentId, 128) || 'all',
    categoryId: sanitizePlainText(query.categoryId ?? query.category, 128) || 'all',
    status: sanitizePlainText(query.status, 40) || 'all',
    priority: sanitizePlainText(query.priority, 20) || 'all',
    areaWard: sanitizePlainText(query.areaWard ?? query.area, 120) || 'all',
    stateUt: sanitizePlainText(query.stateUt, 80) || 'all',
    officerId: sanitizePlainText(query.officerId, 128) || 'all',
    granularity: rawGranularity as AnalyticsFilterState['granularity'],
  });
}

function mapDepartments(docs: Record<string, unknown>[]): Department[] {
  if (!docs.length) return DEFAULT_DEPARTMENTS;
  return docs.map((d) => ({
    id: String(d.id ?? ''),
    departmentName: String(d.departmentName ?? ''),
    description: String(d.description ?? ''),
    contactEmail: String(d.contactEmail ?? ''),
    municipalityType: d.municipalityType
      ? (String(d.municipalityType) as Department['municipalityType'])
      : undefined,
    stateUt: d.stateUt ? String(d.stateUt) : undefined,
    cityTown: d.cityTown ? String(d.cityTown) : undefined,
    wardCoverage: d.wardCoverage ? String(d.wardCoverage) : undefined,
    isActive: d.isActive !== undefined ? Boolean(d.isActive) : true,
    headOfficerId: d.headOfficerId ? String(d.headOfficerId) : undefined,
    headOfficerName: d.headOfficerName ? String(d.headOfficerName) : undefined,
    authorizedCategoryIds: Array.isArray(d.authorizedCategoryIds)
      ? d.authorizedCategoryIds.map(String)
      : undefined,
    createdAt: String(d.createdAt ?? new Date().toISOString()),
  }));
}

function mapCategories(docs: Record<string, unknown>[]): IssueCategory[] {
  if (!docs.length) return DEFAULT_CATEGORIES;
  return docs.map((d) => ({
    id: String(d.id ?? ''),
    name: String(d.name ?? ''),
    description: String(d.description ?? ''),
    icon: String(d.icon ?? 'FileText'),
    subcategories: Array.isArray(d.subcategories) ? d.subcategories.map(String) : undefined,
    defaultDepartmentId: d.defaultDepartmentId ? String(d.defaultDepartmentId) : undefined,
    isActive: d.isActive !== undefined ? Boolean(d.isActive) : true,
  }));
}

function mapAuthorities(docs: Record<string, unknown>[]): AuthorityMember[] {
  return docs
    .filter((d) => d.departmentId && d.uid)
    .map((d) => ({
      uid: String(d.uid),
      departmentId: String(d.departmentId),
      title: String(d.title ?? 'Municipal Officer'),
      officerName: d.officerName ? String(d.officerName) : undefined,
      authorityLevel:
        d.authorityLevel === 'officer' || d.authorityLevel === 'department_head'
          ? d.authorityLevel
          : 'officer',
      permissions: Array.isArray(d.permissions) ? d.permissions.map(String) : [],
      isActive: d.isActive !== false,
      assignedAt: String(d.assignedAt ?? new Date().toISOString()),
    }));
}

export interface AnalyticsDataset {
  issues: CivicIssue[];
  source: 'firestore' | 'demonstration';
  departments: Department[];
  categories: IssueCategory[];
  authorities: AuthorityMember[];
  settings: PlatformSettings;
}

export async function loadAnalyticsDataset(options: {
  idToken?: string;
  includeAuthorities?: boolean;
} = {}): Promise<AnalyticsDataset> {
  const [{ issues, source }, rawDepts, rawCats, settings, rawAuths] = await Promise.all([
    fetchIssuesFromFirestoreRest(),
    fetchCollectionRest('departments', options.idToken, 80),
    fetchCollectionRest('categories', options.idToken, 80),
    fetchPlatformSettingsRest(),
    options.includeAuthorities && options.idToken
      ? fetchCollectionRest('authorities', options.idToken, 120)
      : Promise.resolve([] as Record<string, unknown>[]),
  ]);

  return {
    issues,
    source,
    departments: mapDepartments(rawDepts),
    categories: mapCategories(rawCats),
    authorities: mapAuthorities(rawAuths),
    settings: settings || DEFAULT_PLATFORM_SETTINGS,
  };
}

export async function getPublicAnalyticsService(params: {
  filters: AnalyticsFilterState;
  datasetLoader?: () => Promise<AnalyticsDataset>;
  nowMs?: number;
}): Promise<PublicTransparencyPayload> {
  const nowMs = params.nowMs ?? Date.now();
  const safeFilters = { ...params.filters, officerId: 'all' };
  const cacheKey = `public:${JSON.stringify(safeFilters)}`;
  const cached = getCachedValue<PublicTransparencyPayload>(cacheKey, nowMs);
  if (cached) {
    return { ...cached, cached: true };
  }

  const dataset = params.datasetLoader
    ? await params.datasetLoader()
    : await loadAnalyticsDataset({ includeAuthorities: false });

  const payload = buildPublicTransparencyPayload({
    issues: dataset.issues,
    source: dataset.source,
    filters: safeFilters,
    categories: dataset.categories,
    departments: dataset.departments,
    settings: dataset.settings,
    nowMs,
    cached: false,
  });

  setCachedValue(cacheKey, payload, nowMs);
  return payload;
}

export async function getAuthorizedAnalyticsService(params: {
  actor: VerifiedActorRole & { uid: string };
  filters: AnalyticsFilterState;
  scope: 'admin' | 'departments' | 'officers';
  idToken?: string;
  datasetLoader?: () => Promise<AnalyticsDataset>;
  nowMs?: number;
}): Promise<AdminAnalyticsPayload> {
  const nowMs = params.nowMs ?? Date.now();
  if (params.actor.isActive === false) {
    throw new AnalyticsQueryError('Account is deactivated.', 403);
  }
  if (params.scope === 'admin' && params.actor.role !== 'admin') {
    throw new AnalyticsQueryError('Administrator access is required for executive analytics.', 403);
  }
  if (params.scope === 'departments' && params.actor.role !== 'admin' && params.actor.role !== 'authority') {
    throw new AnalyticsQueryError('Authority or Administrator access is required for department analytics.', 403);
  }
  if (params.scope === 'officers') {
    const isDeptHead =
      params.actor.role === 'authority' && params.actor.authorityLevel === 'department_head';
    if (params.actor.role !== 'admin' && !isDeptHead) {
      throw new AnalyticsQueryError(
        'Administrator or Department Head permission is required for officer performance insights.',
        403
      );
    }
  }

  const allowedDept =
    params.actor.role === 'authority' ? params.actor.departmentId : undefined;
  const scopedFilters: AnalyticsFilterState =
    allowedDept && params.scope !== 'departments'
      ? { ...params.filters, departmentId: allowedDept }
      : params.filters;

  const cacheKey = `${params.scope}:${params.actor.role}:${allowedDept ?? 'all'}:${JSON.stringify(scopedFilters)}`;
  const cached = getCachedValue<AdminAnalyticsPayload>(cacheKey, nowMs);
  if (cached) {
    return { ...cached, cached: true };
  }

  const dataset = params.datasetLoader
    ? await params.datasetLoader()
    : await loadAnalyticsDataset({
        idToken: params.idToken,
        includeAuthorities: true,
      });

  const payload = buildAdminAnalyticsPayload({
    issues: dataset.issues,
    source: dataset.source,
    filters: scopedFilters,
    categories: dataset.categories,
    departments: dataset.departments,
    authorities: dataset.authorities,
    settings: dataset.settings,
    allowedOfficerDepartmentId: allowedDept,
    nowMs,
    cached: false,
  });

  if (params.scope === 'departments' && params.actor.role === 'authority') {
    // Field officers get department comparison aggregates without individual officer rows
    if (params.actor.authorityLevel !== 'department_head') {
      payload.officerPerformance = [];
      payload.officerScopeNotice = 'Officer-level breakdown requires Department Head or Admin permissions.';
    }
  }

  setCachedValue(cacheKey, payload, nowMs);
  return payload;
}

export async function getTrendsAnalyticsService(params: {
  filters: AnalyticsFilterState;
  actor?: VerifiedActorRole;
  datasetLoader?: () => Promise<AnalyticsDataset>;
  nowMs?: number;
}) {
  const nowMs = params.nowMs ?? Date.now();
  const isStaff = params.actor?.role === 'admin' || params.actor?.role === 'authority';
  const scopedFilters: AnalyticsFilterState =
    params.actor?.role === 'authority' && params.actor.departmentId
      ? { ...params.filters, departmentId: params.actor.departmentId }
      : { ...params.filters, officerId: isStaff ? params.filters.officerId : 'all' };

  const dataset = params.datasetLoader
    ? await params.datasetLoader()
    : await loadAnalyticsDataset({ includeAuthorities: false });

  const filtered = filterIssuesForAnalytics(dataset.issues, scopedFilters, {
    nowMs,
    allowOfficerFilter: isStaff,
  });

  const hotspots = detectRecurringCivicHotspots(filtered, nowMs);
  return {
    source: dataset.source,
    generatedAt: new Date(nowMs).toISOString(),
    totalAnalyzed: filtered.length,
    hotspots,
    methodologyNote:
      'Recurring hotspots group multi-incident area/category patterns over time and are distinct from duplicate reports.',
  };
}
