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
  ConnectedServiceStatus,
  DepartmentRecommendationResponse,
  FieldOfficerTasksResponse,
  GeocodeSuggestion,
  IssueCategory,
  IssuePriority,
  NotificationPreferences,
  PublicTransparencyPayload,
  RecurringHotspotTrend,
  ReverseGeocodeResult,
  UserSessionSummary,
  UserSettings,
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
  emailConfigured?: boolean;
  mapProviderMode?: 'maptiler_enhanced' | 'esri_opentopo';
}> {
  const res = await fetch('/api/health');
  return parseJsonResponse(res);
}

export async function uploadIssueImage(file: File): Promise<{
  url: string;
  filename: string;
  mimeType: string;
  size: number;
  metadataStripped?: boolean;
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

export async function deleteUploadedImage(filename: string): Promise<{ deleted: boolean }> {
  const headers = await getAuthHeaders();
  const cleanName = filename.split('/').pop() || filename;
  const res = await fetch(`/api/uploads/${encodeURIComponent(cleanName)}`, {
    method: 'DELETE',
    headers,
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
  openOnly?: boolean;
  escalatedOnly?: boolean;
  overdueOnly?: boolean;
  unassignedOnly?: boolean;
  assignedToUid?: string;
  minSupport?: number;
  dateFrom?: string;
  dateTo?: string;
  format?: 'json' | 'geojson';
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
  geojson?: { type: 'FeatureCollection'; features: unknown[] };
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
  if (params.openOnly) qs.set('openOnly', 'true');
  if (params.escalatedOnly) qs.set('escalatedOnly', 'true');
  if (params.overdueOnly) qs.set('overdueOnly', 'true');
  if (params.unassignedOnly) qs.set('unassignedOnly', 'true');
  if (params.assignedToUid) qs.set('assignedToUid', params.assignedToUid);
  if (typeof params.minSupport === 'number' && params.minSupport > 0) {
    qs.set('minSupport', String(params.minSupport));
  }
  if (params.dateFrom) qs.set('dateFrom', params.dateFrom);
  if (params.dateTo) qs.set('dateTo', params.dateTo);
  if (params.format) qs.set('format', params.format);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));

  const headers = params.mode === 'authority' ? await getOptionalAuthHeaders() : {};
  const res = await fetch(`/api/map/issues?${qs.toString()}`, { headers });
  return parseJsonResponse(res);
}

export async function fetchMapBoundaries(): Promise<{
  country: string;
  bounds: { north: number; south: number; east: number; west: number };
  states: Array<{
    code: string;
    name: string;
    nameHi: string;
    center: { lat: number; lng: number };
    zoom: number;
  }>;
}> {
  const res = await fetch('/api/map/boundaries');
  return parseJsonResponse(res);
}

export async function fetchMapPhotoEvidence(): Promise<{
  source: 'firestore' | 'demonstration';
  total: number;
  points: Array<{
    issueId: string;
    complaintNumber: string;
    title: string;
    status: string;
    url: string;
    origin: string;
    latitude: number;
    longitude: number;
    capturedAt: string;
  }>;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/map/photo-evidence', { headers });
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

// --- Issue Validation, Routing & Field Officer Operations ---

export async function validateIssueDraftApi(params: {
  title: string;
  description: string;
  categoryId: string;
  areaWard: string;
  pinCode?: string;
  latitude: number;
  longitude: number;
  imageUrls: string[];
  whenStarted?: string;
  isOngoing?: boolean;
}): Promise<{
  valid: boolean;
  errors?: string[];
  normalized?: Record<string, unknown>;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/issues/validate', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse(res);
}

export async function recommendDepartmentApi(params: {
  issueId: string;
  title?: string;
  description?: string;
  categoryName?: string;
  areaWard?: string;
}): Promise<DepartmentRecommendationResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch(
    `/api/issues/${encodeURIComponent(params.issueId)}/recommend-department`,
    {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: params.title,
        description: params.description,
        categoryName: params.categoryName,
        areaWard: params.areaWard,
      }),
    }
  );
  return parseJsonResponse(res);
}

export async function fetchFieldOfficerTasksApi(origin?: {
  latitude: number;
  longitude: number;
}): Promise<FieldOfficerTasksResponse> {
  const headers = await getAuthHeaders();
  const qs = new URLSearchParams();
  if (origin) {
    qs.set('lat', String(origin.latitude));
    qs.set('lng', String(origin.longitude));
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const res = await fetch(`/api/field-officer/tasks${suffix}`, { headers });
  return parseJsonResponse(res);
}

// --- SSE Notification Tickets & Preferences API ---

export async function requestNotificationStreamTicket(): Promise<{
  ticket: string;
  expiresInSeconds: number;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/notifications/stream-token', {
    method: 'POST',
    headers,
  });
  return parseJsonResponse(res);
}

export async function fetchNotificationSummaryApi(): Promise<{
  uid: string;
  realtimeMode: string;
  preferences: NotificationPreferences;
  checkedAt: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/notifications/summary', { headers });
  return parseJsonResponse(res);
}

export async function fetchNotificationPreferencesApi(): Promise<{
  preferences: NotificationPreferences;
  source: 'firestore' | 'default';
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/notifications/preferences', { headers });
  return parseJsonResponse(res);
}

export async function saveNotificationPreferencesApi(
  preferences: Partial<NotificationPreferences>
): Promise<{
  valid: boolean;
  preferences: NotificationPreferences;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/notifications/preferences', {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(preferences),
  });
  return parseJsonResponse(res);
}

// --- User Profile, Settings, Connected Services & Data Export API ---

export async function fetchUserSettingsApi(): Promise<{
  settings: UserSettings;
  source: 'firestore' | 'default';
  actor: {
    role: string;
    authorityLevel: string | null;
    organizationId: string | null;
    organizationName: string | null;
    departmentId: string | null;
    isActive: boolean;
  };
  session: UserSessionSummary;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/settings/me', { headers });
  return parseJsonResponse(res);
}

export async function saveUserSettingsApi(
  settings: Partial<UserSettings>
): Promise<{ valid: boolean; settings: UserSettings }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/settings/me', {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  });
  return parseJsonResponse(res);
}

export async function fetchConnectedServicesApi(): Promise<{
  services: ConnectedServiceStatus[];
  checkedAt: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/settings/connected-services', { headers });
  return parseJsonResponse(res);
}

export async function exportUserDataApi(format: 'json' | 'csv'): Promise<Blob> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/settings/export?format=${format}`, { headers });
  if (!res.ok) {
    throw new Error(`Export failed with status ${res.status}`);
  }
  return res.blob();
}

export async function requestAccountDeletionApi(params: {
  confirmation: string;
  reason?: string;
}): Promise<{
  accepted: boolean;
  uid: string;
  requestedAt: string;
  retentionNotice: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/settings/deletion-request', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse(res);
}

export async function revokeSessionsApi(): Promise<{
  revoked: boolean;
  mode: string;
  message: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/settings/revoke-sessions', {
    method: 'POST',
    headers,
  });
  return parseJsonResponse(res);
}

// --- Authentication Lifecycle API ---

export async function fetchAuthMeApi(): Promise<{
  role: string;
  departmentId?: string;
  organizationId?: string | null;
  organizationName?: string | null;
  authorityLevel?: string;
  isActive: boolean;
  dashboardRoute: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/auth/me', { headers });
  return parseJsonResponse(res);
}

export async function validateRegistrationApi(params: {
  fullName: string;
  email: string;
  phone?: string;
  password: string;
  acceptedTerms: boolean;
}): Promise<{ valid: boolean; assignedRole: 'citizen' }> {
  const res = await fetch('/api/auth/registration-check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  return parseJsonResponse(res);
}

export async function requestPasswordResetAuditApi(
  email: string
): Promise<{ accepted: boolean; message: string }> {
  const res = await fetch('/api/auth/password-reset-request', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  return parseJsonResponse(res);
}

export async function requestRoleChangeApi(params: {
  requestedRole: string;
  justification?: string;
}): Promise<{
  accepted: boolean;
  status: string;
  currentRole: string;
  message: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/auth/role-change-request', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(params),
  });
  return parseJsonResponse(res);
}

export async function logoutBackendApi(): Promise<{
  loggedOut: boolean;
  revokedRefreshTokens: boolean;
  clearedAt: string;
}> {
  const headers = await getOptionalAuthHeaders();
  if (!headers.Authorization) {
    return { loggedOut: true, revokedRefreshTokens: false, clearedAt: new Date().toISOString() };
  }
  const res = await fetch('/api/auth/logout', {
    method: 'POST',
    headers,
  });
  return parseJsonResponse(res);
}

// --- Backend-Mediated Complaint & Private Draft APIs ---

export async function createIssueApi(payload: Record<string, unknown>): Promise<{
  id: string;
  complaintNumber: string;
  deduplicated?: boolean;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/issues', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export async function saveCloudDraftApi(
  payload: Record<string, unknown>
): Promise<{ draft: Record<string, unknown> }> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/issues/drafts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export async function fetchCloudDraftsApi(): Promise<{
  drafts: Array<Record<string, unknown>>;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/issues/drafts', {
    method: 'GET',
    headers,
  });
  return parseJsonResponse(res);
}

export async function updateCloudDraftApi(
  draftId: string,
  payload: Record<string, unknown>
): Promise<{ draft: Record<string, unknown> }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/issues/drafts/${encodeURIComponent(draftId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export async function deleteCloudDraftApi(
  draftId: string
): Promise<{ deleted: boolean }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/issues/drafts/${encodeURIComponent(draftId)}`, {
    method: 'DELETE',
    headers,
  });
  return parseJsonResponse(res);
}

// --- SLA Management & Automatic Escalation APIs ---

export async function fetchSlaPoliciesApi(): Promise<{
  policies: import('../types/civic').SlaPolicy[];
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/sla/policies', { headers });
  return parseJsonResponse(res);
}

export async function createSlaPolicyApi(
  payload: Partial<import('../types/civic').SlaPolicy> & { changeSummary?: string }
): Promise<{
  policy: import('../types/civic').SlaPolicy;
  versionRecord: import('../types/civic').SlaPolicyVersion;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/sla/policies', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export async function updateSlaPolicyApi(
  policyId: string,
  payload: Partial<import('../types/civic').SlaPolicy> & { changeSummary?: string }
): Promise<{
  policy: import('../types/civic').SlaPolicy;
  versionRecord: import('../types/civic').SlaPolicyVersion;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/sla/policies/${encodeURIComponent(policyId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export async function fetchSlaPolicyVersionsApi(policyId: string): Promise<{
  versions: import('../types/civic').SlaPolicyVersion[];
}> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/sla/policies/${encodeURIComponent(policyId)}/versions`, { headers });
  return parseJsonResponse(res);
}

export async function fetchSlaDashboardApi(params?: {
  departmentId?: string;
  categoryId?: string;
  priority?: string;
  stateUt?: string;
  escalationLevel?: number;
  dateFrom?: string;
  dateTo?: string;
}): Promise<{
  summary: import('../utils/slaLogic').SlaDashboardSummary;
}> {
  const headers = await getAuthHeaders();
  const qs = new URLSearchParams();
  if (params?.departmentId && params.departmentId !== 'all') qs.set('departmentId', params.departmentId);
  if (params?.categoryId && params.categoryId !== 'all') qs.set('categoryId', params.categoryId);
  if (params?.priority && params.priority !== 'all') qs.set('priority', params.priority);
  if (params?.stateUt && params.stateUt !== 'all') qs.set('stateUt', params.stateUt);
  if (params?.escalationLevel) qs.set('escalationLevel', String(params.escalationLevel));
  if (params?.dateFrom) qs.set('dateFrom', params.dateFrom);
  if (params?.dateTo) qs.set('dateTo', params.dateTo);
  const res = await fetch(`/api/sla/dashboard?${qs.toString()}`, { headers });
  return parseJsonResponse(res);
}

export async function fetchIssueSlaApi(issueId: string): Promise<{
  sla: import('../types/civic').SlaLifecycleEvaluation;
  escalations: import('../types/civic').EscalationRecord[];
}> {
  const res = await fetch(`/api/sla/issues/${encodeURIComponent(issueId)}`);
  return parseJsonResponse(res);
}

export async function pauseIssueSlaApi(
  issueId: string,
  payload: { pauseType: import('../types/civic').SlaPauseType; reason: string }
): Promise<{ pausedAt: string; pauseType: string; reason: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/sla/issues/${encodeURIComponent(issueId)}/pause`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export async function resumeIssueSlaApi(
  issueId: string,
  note?: string
): Promise<{ resumedAt: string; totalPausedMs: number; newDeadlineAt: string }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/sla/issues/${encodeURIComponent(issueId)}/resume`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ note }),
  });
  return parseJsonResponse(res);
}

export async function triggerSlaEvaluationApi(): Promise<{
  evaluatedCount: number;
  escalationsCreated: number;
  notificationsCreated: number;
  skippedLocked: boolean;
  ranAt: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/sla/evaluate', { method: 'POST', headers });
  return parseJsonResponse(res);
}

// --- Advanced Report Generation & Export APIs ---

export async function downloadAuthenticatedReportBlob(
  url: string,
  fallbackFilename: string
): Promise<void> {
  const headers = await getAuthHeaders();
  const res = await fetch(url, { headers });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(
      typeof (errBody as { error?: unknown }).error === 'string'
        ? (errBody as { error: string }).error
        : `Report download failed with status ${res.status}`
    );
  }
  const blob = await res.blob();
  const disp = res.headers.get('Content-Disposition') || '';
  const match = disp.match(/filename="([^"]+)"/);
  const filename = match?.[1] || fallbackFilename;
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objUrl);
}

export async function downloadIssuePdfApi(issueId: string, complaintNumber?: string) {
  const safe = (complaintNumber || issueId).replace(/[^a-zA-Z0-9_-]/g, '');
  return downloadAuthenticatedReportBlob(
    `/api/reports/issues/${encodeURIComponent(issueId)}/pdf`,
    `CivicTrack-${safe}.pdf`
  );
}

export async function downloadIssueHistoryPdfApi(issueId: string, complaintNumber?: string) {
  const safe = (complaintNumber || issueId).replace(/[^a-zA-Z0-9_-]/g, '');
  return downloadAuthenticatedReportBlob(
    `/api/reports/issues/${encodeURIComponent(issueId)}/history-pdf`,
    `CivicTrack-History-${safe}.pdf`
  );
}

export interface ReportBuilderFilterPayload {
  reportType?: string;
  dateFrom?: string;
  dateTo?: string;
  categoryId?: string;
  departmentId?: string;
  priority?: string;
  status?: string;
  slaStatus?: string;
  outputFormat?: 'pdf' | 'csv' | 'xlsx';
  fields?: string[];
}

export async function previewReportBuilderApi(payload: ReportBuilderFilterPayload): Promise<{
  estimatedCount: number;
  permittedFields: string[];
  selectedFields: string[];
  sampleRows: Array<Record<string, string | number>>;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/reports/builder/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export interface ReportExportJobItem {
  jobId: string;
  reportType: string;
  format: string;
  filename: string;
  recordCount: number;
  status: string;
  expiresAt: string;
  createdAt: string;
  downloadUrl: string;
}

export async function createReportExportJobApi(
  payload: ReportBuilderFilterPayload
): Promise<ReportExportJobItem> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/reports/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
  return parseJsonResponse(res);
}

export async function fetchUserReportExportsApi(): Promise<{
  exports: ReportExportJobItem[];
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/reports/exports', { headers });
  return parseJsonResponse(res);
}

export async function revokeReportJobApi(jobId: string): Promise<{ revoked: boolean }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/reports/downloads/${encodeURIComponent(jobId)}`, {
    method: 'DELETE',
    headers,
  });
  return parseJsonResponse(res);
}

export async function deleteNotificationApi(id: string): Promise<{ deleted: boolean }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/notifications/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers,
  });
  return parseJsonResponse(res);
}

export async function fetchComplaintTimelineApi(params: {
  issueId: string;
  category?: string;
  limit?: number;
  offset?: number;
}): Promise<{
  issueId: string;
  currentStatus: string;
  events: import('../utils/timelineLogic').SmartTimelineEvent[];
  totalCount: number;
  hasMore: boolean;
}> {
  const headers = await getAuthHeaders();
  const qs = new URLSearchParams();
  if (params.category && params.category !== 'all') qs.set('category', params.category);
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.offset) qs.set('offset', String(params.offset));
  const res = await fetch(
    `/api/issues/${encodeURIComponent(params.issueId)}/timeline${qs.toString() ? `?${qs.toString()}` : ''}`,
    { headers }
  );
  return parseJsonResponse(res);
}

export async function submitResolutionApi(params: {
  issueId: string;
  workSummary: string;
  workPerformed: string;
  actionTaken?: string;
  materialsUsed?: string;
  remainingWork?: string;
  afterImageUrls: string[];
  beforeImageUrl?: string;
  idempotencyKey?: string;
}): Promise<{ resolutionId: string; newStatus: string; deduplicated: boolean }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/issues/${encodeURIComponent(params.issueId)}/resolution`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(params),
  });
  return parseJsonResponse(res);
}

export async function verifyResolutionApi(params: {
  issueId: string;
  decision: 'confirm' | 'dispute';
  reason?: string;
  rating?: number;
  feedback?: string;
  counterEvidenceUrls?: string[];
  idempotencyKey?: string;
}): Promise<{ verificationId: string; newStatus: string; deduplicated: boolean }> {
  const headers = await getAuthHeaders();
  const res = await fetch(`/api/issues/${encodeURIComponent(params.issueId)}/verify-resolution`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(params),
  });
  return parseJsonResponse(res);
}

