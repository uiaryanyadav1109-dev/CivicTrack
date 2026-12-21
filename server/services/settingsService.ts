import type {
  ConnectedServiceStatus,
  UserSettings,
} from '../../src/types/civic';
import { isValidMapTilerKey } from '../../src/utils/mapConfig';
import { getConfiguredProjectId } from '../authMiddleware';
import { getSafeEnvDiagnostics, validateServerEnv } from '../env';
import { isGeniffyConfigured } from './geniffyService';

function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function getDefaultUserSettings(uid: string): UserSettings {
  return {
    uid,
    displayName: '',
    bio: '',
    locality: '',
    dateOfBirth: '',
    profileVisibility: 'authority_only',
    showDisplayName: true,
    showLocality: false,
    themePreference: 'system',
    colorTheme: 'aurora',
    interfaceDensity: 'comfortable',
    textScale: '100',
    highContrast: false,
    reducedMotion: false,
    language: 'en',
    dateFormat: 'DD/MM/YYYY',
    timeFormat: '12h',
    timezone: 'Asia/Kolkata',
    simpleLanguage: false,
    voiceInputEnabled: true,
    readAloudEnabled: true,
    defaultMapStyle: 'street',
    defaultMapZoom: 12,
    locationSharingEnabled: true,
    defaultSearchArea: '',
    distanceUnit: 'km',
    publicLocationPrecision: 'ward_area',
    complaintVisibilityDefault: 'public_anonymized',
    notificationPrivacy: 'full_preview',
    defaultDashboardView: 'overview',
    autoSaveDrafts: true,
    showNearbyAlerts: true,
    defaultQueueSort: 'priority',
    showUnassignedFirst: true,
    autoOpenNavigation: true,
    preferLowDataUploads: false,
    requireReasonForOverrides: true,
    updatedAt: new Date().toISOString(),
  };
}

function cleanText(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== 'string') return undefined;
  return val.trim().slice(0, maxLen);
}

function pickEnum<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  return typeof val === 'string' && (allowed as readonly string[]).includes(val)
    ? (val as T)
    : fallback;
}

/**
 * Strictly sanitizes incoming user settings payloads and strips any privileged
 * or identity fields (uid, role, organizationId, departmentId, authorityLevel).
 */
export function sanitizeUserSettingsPayload(
  uid: string,
  raw: Record<string, unknown>,
  existing?: Partial<UserSettings>
): UserSettings {
  const base: UserSettings = {
    ...getDefaultUserSettings(uid),
    ...(existing || {}),
    uid,
  };

  const zoomRaw = typeof raw.defaultMapZoom === 'number' ? raw.defaultMapZoom : base.defaultMapZoom;
  const clampedZoom = Math.min(18, Math.max(5, Math.round(zoomRaw)));

  const dobRaw = cleanText(raw.dateOfBirth, 16);
  const validDob =
    dobRaw === undefined
      ? base.dateOfBirth
      : dobRaw === '' || /^\d{4}-\d{2}-\d{2}$/.test(dobRaw)
        ? dobRaw
        : base.dateOfBirth;

  return {
    uid,
    displayName: cleanText(raw.displayName, 80) ?? base.displayName,
    bio: cleanText(raw.bio, 400) ?? base.bio,
    locality: cleanText(raw.locality, 120) ?? base.locality,
    dateOfBirth: validDob,
    profileVisibility: pickEnum(
      raw.profileVisibility,
      ['public_minimal', 'authority_only', 'private'] as const,
      base.profileVisibility
    ),
    showDisplayName:
      typeof raw.showDisplayName === 'boolean' ? raw.showDisplayName : base.showDisplayName,
    showLocality:
      typeof raw.showLocality === 'boolean' ? raw.showLocality : base.showLocality,
    themePreference: pickEnum(
      raw.themePreference,
      ['light', 'dark', 'system'] as const,
      base.themePreference
    ),
    colorTheme: pickEnum(
      raw.colorTheme,
      ['aurora', 'emerald', 'sunset', 'midnight', 'paper', 'tricolour'] as const,
      base.colorTheme
    ),
    interfaceDensity: pickEnum(
      raw.interfaceDensity,
      ['comfortable', 'compact'] as const,
      base.interfaceDensity
    ),
    textScale: pickEnum(raw.textScale, ['100', '112', '125'] as const, base.textScale),
    highContrast: typeof raw.highContrast === 'boolean' ? raw.highContrast : base.highContrast,
    reducedMotion:
      typeof raw.reducedMotion === 'boolean' ? raw.reducedMotion : base.reducedMotion,
    language: pickEnum(raw.language, ['en', 'hi', 'bn'] as const, base.language),
    dateFormat: pickEnum(
      raw.dateFormat,
      ['DD/MM/YYYY', 'YYYY-MM-DD', 'DD MMM YYYY'] as const,
      base.dateFormat
    ),
    timeFormat: pickEnum(raw.timeFormat, ['12h', '24h'] as const, base.timeFormat),
    timezone: cleanText(raw.timezone, 64) || base.timezone || 'Asia/Kolkata',
    simpleLanguage:
      typeof raw.simpleLanguage === 'boolean' ? raw.simpleLanguage : base.simpleLanguage,
    voiceInputEnabled:
      typeof raw.voiceInputEnabled === 'boolean'
        ? raw.voiceInputEnabled
        : base.voiceInputEnabled,
    readAloudEnabled:
      typeof raw.readAloudEnabled === 'boolean' ? raw.readAloudEnabled : base.readAloudEnabled,
    defaultMapStyle: pickEnum(
      raw.defaultMapStyle,
      ['street', 'light', 'dark', 'terrain', 'satellite', 'hybrid'] as const,
      base.defaultMapStyle
    ),
    defaultMapZoom: clampedZoom,
    locationSharingEnabled:
      typeof raw.locationSharingEnabled === 'boolean'
        ? raw.locationSharingEnabled
        : base.locationSharingEnabled,
    defaultSearchArea: cleanText(raw.defaultSearchArea, 120) ?? base.defaultSearchArea,
    distanceUnit: pickEnum(raw.distanceUnit, ['km', 'm'] as const, base.distanceUnit),
    publicLocationPrecision: pickEnum(
      raw.publicLocationPrecision,
      ['ward_area', 'city_only'] as const,
      base.publicLocationPrecision
    ),
    complaintVisibilityDefault: pickEnum(
      raw.complaintVisibilityDefault,
      ['public_anonymized', 'ward_aggregated'] as const,
      base.complaintVisibilityDefault
    ),
    notificationPrivacy: pickEnum(
      raw.notificationPrivacy,
      ['full_preview', 'hide_sensitive'] as const,
      base.notificationPrivacy
    ),
    defaultDashboardView: pickEnum(
      raw.defaultDashboardView,
      ['overview', 'map', 'reports'] as const,
      base.defaultDashboardView
    ),
    autoSaveDrafts:
      typeof raw.autoSaveDrafts === 'boolean' ? raw.autoSaveDrafts : base.autoSaveDrafts,
    showNearbyAlerts:
      typeof raw.showNearbyAlerts === 'boolean' ? raw.showNearbyAlerts : base.showNearbyAlerts,
    defaultQueueSort: pickEnum(
      raw.defaultQueueSort,
      ['priority', 'newest', 'sla_due'] as const,
      base.defaultQueueSort
    ),
    showUnassignedFirst:
      typeof raw.showUnassignedFirst === 'boolean'
        ? raw.showUnassignedFirst
        : base.showUnassignedFirst,
    autoOpenNavigation:
      typeof raw.autoOpenNavigation === 'boolean'
        ? raw.autoOpenNavigation
        : base.autoOpenNavigation,
    preferLowDataUploads:
      typeof raw.preferLowDataUploads === 'boolean'
        ? raw.preferLowDataUploads
        : base.preferLowDataUploads,
    requireReasonForOverrides:
      typeof raw.requireReasonForOverrides === 'boolean'
        ? raw.requireReasonForOverrides
        : base.requireReasonForOverrides,
    deletionRequestedAt: base.deletionRequestedAt,
    deletionReason: base.deletionReason,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Returns real, non-secret status of integrations actually configured in CivicTrack.
 */
export function getConnectedServicesStatus(): ConnectedServiceStatus[] {
  const projectId = getConfiguredProjectId() || null;
  const diag = getSafeEnvDiagnostics(validateServerEnv(process.env, projectId));
  const maptilerReady = isValidMapTilerKey(process.env.VITE_MAPTILER_KEY);
  const geniffyReady = isGeniffyConfigured();

  return [
    {
      id: 'firebase-auth',
      name: 'Firebase Authentication & Cloud Firestore',
      category: 'authentication',
      status: projectId ? 'connected' : 'not_configured',
      purpose: 'Identity verification, role-based access control, and civic complaint persistence.',
      detail: projectId
        ? `Active Firebase project (${projectId})`
        : 'Firebase project ID is not configured.',
      canDisconnect: false,
    },
    {
      id: 'gemini-ai',
      name: 'Google Gemini AI',
      category: 'ai',
      status: diag.geminiConfigured ? 'connected' : 'not_configured',
      purpose: 'Advisory complaint triage, writing assistance, translation, and civic insights.',
      detail: diag.geminiConfigured
        ? 'Server-side Gemini API key configured (never exposed to browser).'
        : 'GEMINI_API_KEY not configured on server; AI endpoints return advisory fallback.',
      canDisconnect: false,
    },
    {
      id: 'geniffy-memory',
      name: 'Geniffy Memory',
      category: 'ai',
      status: geniffyReady ? 'connected' : 'not_configured',
      purpose: 'Server-side contextual memory & recurring civic pattern recall for AI workflows.',
      detail: geniffyReady
        ? 'GENIFFY_API_KEY configured on server.'
        : 'GENIFFY_API_KEY not set; AI routes run without external memory recall.',
      canDisconnect: false,
    },
    {
      id: 'map-tiles',
      name: maptilerReady ? 'MapTiler Vector & Raster Tiles' : 'OpenStreetMap / Esri / OpenTopoMap',
      category: 'maps',
      status: maptilerReady ? 'connected' : 'fallback',
      purpose: 'Interactive GIS basemaps (Street, Light, Dark, Terrain, Satellite, Hybrid).',
      detail: maptilerReady
        ? 'MapTiler key active for enhanced high-DPI tiles.'
        : 'Using public OSM, CARTO, OpenTopoMap, and Esri basemap fallback.',
      canDisconnect: false,
    },
    {
      id: 'email-smtp',
      name: 'Transactional Email (SMTP)',
      category: 'email',
      status: diag.emailConfigured ? 'connected' : 'not_configured',
      purpose: 'Email notifications for complaint status and account alerts.',
      detail: diag.emailConfigured
        ? 'SMTP transport configured on server.'
        : 'SMTP credentials not configured; email channel remains disabled.',
      canDisconnect: false,
    },
    {
      id: 'media-uploads',
      name: 'CivicTrack Media Gateway',
      category: 'storage',
      status: 'connected',
      purpose: 'EXIF-stripped image upload validation and storage for evidence & avatars.',
      detail: 'Active on /api/uploads/image (5 MB limit, JPEG/PNG/WebP magic-byte verified).',
      canDisconnect: false,
    },
  ];
}

export function buildUserIssuesCsv(
  issues: Array<Record<string, unknown>>
): string {
  const headers = [
    'Complaint Number',
    'Title',
    'Category',
    'Status',
    'Priority',
    'Area / Ward',
    'City / Town',
    'State / UT',
    'Created At',
    'Updated At',
  ];
  const rows = issues.map((issue) =>
    [
      issue.complaintNumber ?? '',
      issue.title ?? '',
      issue.categoryName ?? issue.categoryId ?? '',
      issue.status ?? '',
      issue.priority ?? '',
      issue.areaWard ?? '',
      issue.cityTown ?? '',
      issue.stateUt ?? '',
      issue.createdAt ?? '',
      issue.updatedAt ?? '',
    ]
      .map((cell) => escapeCsvCell(cell))
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}
