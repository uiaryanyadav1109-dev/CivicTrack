import { auth } from '../lib/firebase';
import type {
  AdminAnalyticsPayload,
  AiCategorySuggestion,
  AiInsightsReport,
  AiIssueSummary,
  AiPriorityRecommendation,
  AiTriageAnalysis,
  AiWritingAssistResponse,
  AnalyticsFilterState,
  AreaSummaryStat,
  AuthorityAssistantResponse,
  CivicAiInsightsSummary,
  CivicHelpAssistantResponse,
  CivicIssue,
  GeocodeSuggestion,
  IssueCategory,
  IssuePriority,
  PublicTransparencyPayload,
  RecurringHotspotTrend,
  ReverseGeocodeResult,
} from '../types/civic';
import type { HeatmapPoint } from '../utils/geoLogic';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required. Please sign in to use this service.');
  }
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
  };
}

async function getOptionalAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) return {};
  try {
    const token = await user.getIdToken();
    return { Authorization: `Bearer ${token}` };
  } catch {
    return {};
  }
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed with status ${res.status}`;
    throw new Error(msg);
  }
  return data as T;
}

export async function checkBackendHealth(): Promise<{
  status: string;
  firebaseProjectId: string | null;
  geminiConfigured: boolean;
}> {
  const res = await fetch('/api/health');
  return parseJsonResponse(res);
}

export async function uploadIssueImage(file: File): Promise<{
  url: string;
  filename: string;
  mimeType: string;
  size: number;
}> {
  const headers = await getAuthHeaders();
  const formData = new FormData();
  formData.append('image', file);

  const res = await fetch('/api/uploads/image', {
    method: 'POST',
    headers,
    body: formData,
  });
  return parseJsonResponse(res);
}

// --- Geospatial Map & Geocoding API ---

export async function fetchMapIssues(params: {
  mode?: 'public' | 'authority';
  category?: string;
  status?: string;
  priority?: string;
  area?: string;
  stateUt?: string;
  search?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  bounds?: { north: number; south: number; east: number; west: number };
  zoom?: number;
  myDepartment?: boolean;
  page?: number;
  limit?: number;
}): Promise<{
  issues: Array<
    Omit<CivicIssue, 'citizenId' | 'citizenName'> & {
      citizenId?: string;
      citizenName?: string;
      thumbnailUrl?: string;
      overdue?: boolean;
    }
  >;
  pagination: { total: number; page: number; limit: number; totalPages: number };
  heatmap: HeatmapPoint[];
  source: 'firestore' | 'demonstration';
  mode: 'public' | 'authority';
}> {
  const qs = new URLSearchParams();
  if (params.mode) qs.set('mode', params.mode);
  if (params.category && params.category !== 'all') qs.set('category', params.category);
  if (params.status && params.status !== 'all') qs.set('status', params.status);
  if (params.priority && params.priority !== 'all') qs.set('priority', params.priority);
  if (params.area && params.area !== 'all') qs.set('area', params.area);
  if (params.stateUt && params.stateUt !== 'all') qs.set('stateUt', params.stateUt);
  if (params.search?.trim()) qs.set('search', params.search.trim());
  if (typeof params.lat === 'number' && typeof params.lng === 'number') {
    qs.set('lat', String(params.lat));
    qs.set('lng', String(params.lng));
    if (params.radiusKm) qs.set('radiusKm', String(params.radiusKm));
  }
  if (params.bounds) {
    qs.set('north', String(params.bounds.north));
    qs.set('south', String(params.bounds.south));
    qs.set('east', String(params.bounds.east));
    qs.set('west', String(params.bounds.west));
  }
  if (params.zoom) qs.set('zoom', String(params.zoom));
  if (params.myDepartment) qs.set('myDepartment', 'true');
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));

  const headers = params.mode === 'authority' ? await getOptionalAuthHeaders() : {};
  const res = await fetch(`/api/map/issues?${qs.toString()}`, { headers });
  return parseJsonResponse(res);
}

export async function fetchMapAreaSummaries(): Promise<{
  areas: AreaSummaryStat[];
  reportingBiasNotice: string;
  source: 'firestore' | 'demonstration';
  totalIssues: number;
}> {
  const res = await fetch('/api/map/areas/summary');
  return parseJsonResponse(res);
}

export async function geocodeAddress(query: string, limit = 5): Promise<GeocodeSuggestion[]> {
  const res = await fetch(
    `/api/map/geocode?q=${encodeURIComponent(query)}&limit=${encodeURIComponent(String(limit))}`
  );
  const data = await parseJsonResponse<{ suggestions: GeocodeSuggestion[] }>(res);
  return data.suggestions;
}

export async function reverseGeocodeCoords(
  lat: number,
  lng: number
): Promise<ReverseGeocodeResult> {
  const res = await fetch(
    `/api/map/reverse?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`
  );
  return parseJsonResponse(res);
}

// --- Gemini AI Intelligence API ---

export async function aiCategorizeIssue(params: {
  title: string;
  description: string;
  categories: IssueCategory[];
}): Promise<AiCategorySuggestion> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/categorize', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: params.title,
      description: params.description,
      categories: params.categories.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
      })),
    }),
  });
  return parseJsonResponse(res);
}

export async function aiAnalyzeIssue(params: {
  title: string;
  description: string;
  locationAddress: string;
  latitude?: number | null;
  longitude?: number | null;
  selectedCategoryId?: string;
  categories: IssueCategory[];
  existingIssues: CivicIssue[];
}): Promise<AiTriageAnalysis> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/analyze', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: params.title,
      description: params.description,
      locationAddress: params.locationAddress,
      latitude: params.latitude ?? null,
      longitude: params.longitude ?? null,
      selectedCategoryId: params.selectedCategoryId,
      categories: params.categories.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
      })),
      existingIssues: params.existingIssues.slice(0, 35).map((i) => ({
        id: i.id,
        complaintNumber: i.complaintNumber,
        title: i.title,
        description: i.description,
        categoryId: i.categoryId,
        categoryName: i.categoryName,
        areaWard: i.areaWard,
        status: i.status,
        latitude: i.latitude,
        longitude: i.longitude,
      })),
    }),
  });
  return parseJsonResponse(res);
}

export async function aiRecommendPriority(params: {
  title: string;
  description: string;
  categoryName: string;
  locationAddress?: string;
}): Promise<AiPriorityRecommendation> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/priority', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse(res);
}

export async function aiSummarizeIssue(params: {
  complaintNumber: string;
  title: string;
  description: string;
  status: string;
  priority: IssuePriority;
  officialRemarks?: string;
  resolutionDescription?: string;
}): Promise<AiIssueSummary> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/summarize', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse(res);
}

export async function aiGenerateAuthorityInsights(params: {
  issues: CivicIssue[];
  roleContext: 'authority' | 'admin';
}): Promise<AiInsightsReport> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/insights', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      roleContext: params.roleContext,
      issues: params.issues.slice(0, 45).map((i) => ({
        id: i.id,
        complaintNumber: i.complaintNumber,
        title: i.title,
        description: i.description,
        categoryId: i.categoryId,
        categoryName: i.categoryName,
        areaWard: i.areaWard,
        status: i.status,
      })),
    }),
  });
  return parseJsonResponse(res);
}

export async function aiAskAuthorityAssistant(
  question: string
): Promise<AuthorityAssistantResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/assistant', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ question }),
  });
  return parseJsonResponse(res);
}

export async function aiAssistComplaintWriting(params: {
  title: string;
  description: string;
  locationAddress?: string;
  areaWard?: string;
  targetLanguage?: 'en' | 'hi';
  categories: IssueCategory[];
}): Promise<AiWritingAssistResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/assist-writing', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: params.title,
      description: params.description,
      locationAddress: params.locationAddress,
      areaWard: params.areaWard,
      targetLanguage: params.targetLanguage ?? 'en',
      categories: params.categories.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
      })),
    }),
  });
  return parseJsonResponse(res);
}

export async function askCivicHelpAssistant(params: {
  question: string;
  language?: 'en' | 'hi';
}): Promise<CivicHelpAssistantResponse> {
  const headers = await getOptionalAuthHeaders();
  const res = await fetch('/api/help/ask', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse(res);
}

// --- Phase 7 Authority & Admin Validation APIs ---

export async function fetchAuthorityWorkspaceSummary(): Promise<{
  actor: {
    uid: string;
    role: string;
    departmentId?: string;
    authorityLevel?: 'officer' | 'department_head';
  };
  source: 'firestore' | 'demonstration';
  settings: import('../types/civic').PlatformSettings;
  metrics: import('../utils/authorityLogic').AuthorityMetricsSummary;
  escalationAlerts: import('../utils/authorityLogic').EscalationCandidate[];
  scopedIssueCount: number;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/authority/workspace', { headers });
  return parseJsonResponse(res);
}

export async function validateIssueAssignmentApi(params: {
  issueId: string;
  departmentId: string;
  officerUid: string;
  inspectionDeadline?: string;
  assignmentNote?: string;
}) {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/authority/issues/${encodeURIComponent(params.issueId)}/assign`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<{ valid: boolean }>(res);
}

export async function validateIssueStatusApi(params: {
  issueId: string;
  nextStatus: string;
  nextPriority: string;
  officialRemarks: string;
  priorityOverrideReason?: string;
  resolutionDescription?: string;
  afterImageUrl?: string;
}) {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/authority/issues/${encodeURIComponent(params.issueId)}/status`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<{ valid: boolean }>(res);
}

export async function validateInspectionApi(params: {
  issueId: string;
  mode: 'schedule' | 'complete';
  scheduledAt?: string;
  findings?: string;
  locationObservations?: string;
  recommendedNextAction?: string;
  evidenceUrls?: string[];
}) {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/authority/issues/${encodeURIComponent(params.issueId)}/inspect`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<{ valid: boolean }>(res);
}

export async function validateInternalNoteApi(params: {
  issueId: string;
  note: string;
  noteType: 'assignment' | 'inspection' | 'escalation' | 'general';
}) {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/authority/issues/${encodeURIComponent(params.issueId)}/notes`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<{ valid: boolean }>(res);
}

export async function validateEscalationApi(params: {
  issueId: string;
  level: 1 | 2 | 3;
  reason: string;
  triggerType: string;
}) {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/authority/issues/${encodeURIComponent(params.issueId)}/escalate`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<{ valid: boolean }>(res);
}

export async function validateAdminDepartmentApi(params: {
  action: 'create' | 'update' | 'deactivate' | 'delete';
  departmentId?: string;
  departmentName?: string;
  description?: string;
  contactEmail?: string;
}) {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/admin/departments/validate', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse<{ valid: boolean }>(res);
}

export async function validatePlatformSettingsApi(
  settings: Omit<import('../types/civic').PlatformSettings, 'updatedBy' | 'updatedAt'>
) {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/admin/settings/validate', {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  });
  return parseJsonResponse<{ valid: boolean }>(res);
}

// --- Phase 10: Analytics, Public Transparency & Civic Intelligence APIs ---

function buildAnalyticsQueryParams(filters: Partial<AnalyticsFilterState>): URLSearchParams {
  const qs = new URLSearchParams();
  if (filters.datePreset) qs.set('datePreset', filters.datePreset);
  if (filters.fromDate) qs.set('fromDate', filters.fromDate);
  if (filters.toDate) qs.set('toDate', filters.toDate);
  if (filters.departmentId && filters.departmentId !== 'all') {
    qs.set('departmentId', filters.departmentId);
  }
  if (filters.categoryId && filters.categoryId !== 'all') {
    qs.set('categoryId', filters.categoryId);
  }
  if (filters.status && filters.status !== 'all') qs.set('status', filters.status);
  if (filters.priority && filters.priority !== 'all') qs.set('priority', filters.priority);
  if (filters.areaWard && filters.areaWard !== 'all') qs.set('areaWard', filters.areaWard);
  if (filters.stateUt && filters.stateUt !== 'all') qs.set('stateUt', filters.stateUt);
  if (filters.officerId && filters.officerId !== 'all') qs.set('officerId', filters.officerId);
  if (filters.granularity) qs.set('granularity', filters.granularity);
  return qs;
}

export async function fetchPublicAnalytics(
  filters: Partial<AnalyticsFilterState> = {}
): Promise<PublicTransparencyPayload> {
  const qs = buildAnalyticsQueryParams(filters);
  const res = await fetch(`/api/analytics/public?${qs.toString()}`);
  return parseJsonResponse(res);
}

export async function fetchAdminAnalytics(
  filters: Partial<AnalyticsFilterState> = {}
): Promise<AdminAnalyticsPayload> {
  const headers = await getAuthHeaders();
  const qs = buildAnalyticsQueryParams(filters);
  const res = await fetch(`/api/analytics/admin?${qs.toString()}`, { headers });
  return parseJsonResponse(res);
}

export async function fetchDepartmentAnalytics(
  filters: Partial<AnalyticsFilterState> = {}
): Promise<AdminAnalyticsPayload> {
  const headers = await getAuthHeaders();
  const qs = buildAnalyticsQueryParams(filters);
  const res = await fetch(`/api/analytics/departments?${qs.toString()}`, { headers });
  return parseJsonResponse(res);
}

export async function fetchOfficerAnalytics(
  filters: Partial<AnalyticsFilterState> = {}
): Promise<AdminAnalyticsPayload> {
  const headers = await getAuthHeaders();
  const qs = buildAnalyticsQueryParams(filters);
  const res = await fetch(`/api/analytics/officers?${qs.toString()}`, { headers });
  return parseJsonResponse(res);
}

export async function fetchAnalyticsTrends(
  filters: Partial<AnalyticsFilterState> = {},
  useAuthorityToken = false
): Promise<{
  source: 'firestore' | 'demonstration';
  generatedAt: string;
  totalAnalyzed: number;
  hotspots: RecurringHotspotTrend[];
  methodologyNote: string;
}> {
  const headers = useAuthorityToken ? await getOptionalAuthHeaders() : {};
  const qs = buildAnalyticsQueryParams(filters);
  const res = await fetch(`/api/analytics/trends?${qs.toString()}`, { headers });
  return parseJsonResponse(res);
}

export async function generateAnalyticsAiSummary(
  filters: Partial<AnalyticsFilterState> = {}
): Promise<CivicAiInsightsSummary> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/analytics/ai-summary', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ filters }),
  });
  return parseJsonResponse(res);
}

export function buildPublicAnalyticsCsvUrl(filters: Partial<AnalyticsFilterState> = {}): string {
  const qs = buildAnalyticsQueryParams(filters);
  qs.set('scope', 'public');
  qs.set('format', 'csv');
  return `/api/analytics/export?${qs.toString()}`;
}

export async function downloadExecutiveAnalyticsCsv(
  filters: Partial<AnalyticsFilterState> = {}
): Promise<void> {
  const headers = await getAuthHeaders();
  const qs = buildAnalyticsQueryParams(filters);
  qs.set('scope', 'executive');
  qs.set('format', 'csv');

  const res = await fetch(`/api/analytics/export?${qs.toString()}`, { headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Export failed.' }));
    throw new Error(typeof err.error === 'string' ? err.error : 'Export failed.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `civictrack-executive-analytics.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function invalidateAnalyticsCacheClient(): Promise<void> {
  const headers = await getOptionalAuthHeaders();
  if (!headers.Authorization) return;
  await fetch('/api/analytics/cache/invalidate', { method: 'POST', headers }).catch(() => {});
}
