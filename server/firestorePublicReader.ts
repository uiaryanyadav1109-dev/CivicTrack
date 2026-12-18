import fs from 'fs';
import path from 'path';
import type {
  AuthorityLevel,
  AuthorityMember,
  CivicIssue,
  Department,
  IssuePriority,
  IssueStatus,
  Jurisdiction,
  OfficerInvitation,
  Organization,
  PlatformSettings,
  RoutingRule,
  UserRole,
} from '../src/types/civic';
import { BOOTSTRAP_ADMIN_EMAIL, DEMONSTRATION_ISSUES } from '../src/utils/civicLogic';
import { DEFAULT_PLATFORM_SETTINGS } from '../src/utils/authorityLogic';
import { DEFAULT_JURISDICTIONS, DEFAULT_ORGANIZATIONS } from '../src/utils/routingLogic';
import { getConfiguredProjectId } from './authMiddleware';

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function readFirebaseAppletConfig(): FirebaseAppletConfig {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return {};
    return JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseAppletConfig;
  } catch {
    return {};
  }
}

export function getDatabaseId(): string {
  const cfg = readFirebaseAppletConfig();
  return cfg.firestoreDatabaseId || '(default)';
}

type FirestoreValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } }
  | { nullValue: null };

export function decodeFirestoreValue(val: FirestoreValue | undefined): unknown {
  if (!val || 'nullValue' in val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values ?? []).map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields ?? {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

export function decodeFirestoreDocument(doc: {
  name?: string;
  fields?: Record<string, FirestoreValue>;
}): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields ?? {})) {
    out[k] = decodeFirestoreValue(v);
  }
  if (doc.name && !out.id) {
    out.id = doc.name.split('/').pop();
  }
  return out;
}

export function mapRestRecordToIssue(data: Record<string, unknown>): CivicIssue {
  return {
    id: String(data.id ?? ''),
    complaintNumber: String(data.complaintNumber ?? ''),
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    categoryId: String(data.categoryId ?? ''),
    categoryName: String(data.categoryName ?? ''),
    subcategory: data.subcategory ? String(data.subcategory) : undefined,
    citizenId: String(data.citizenId ?? ''),
    citizenName: String(data.citizenName ?? 'Citizen'),
    latitude: Number(data.latitude ?? 0),
    longitude: Number(data.longitude ?? 0),
    locationAddress: String(data.locationAddress ?? ''),
    areaWard: String(data.areaWard ?? ''),
    country: data.country ? String(data.country) : undefined,
    stateUt: data.stateUt ? String(data.stateUt) : undefined,
    district: data.district ? String(data.district) : undefined,
    cityTown: data.cityTown ? String(data.cityTown) : undefined,
    municipalityType: data.municipalityType
      ? (String(data.municipalityType) as CivicIssue['municipalityType'])
      : undefined,
    pinCode: data.pinCode ? String(data.pinCode) : undefined,
    landmark: data.landmark ? String(data.landmark) : undefined,
    houseNumber: data.houseNumber ? String(data.houseNumber) : undefined,
    priority: (data.priority as IssuePriority) ?? 'Medium',
    status: (data.status as IssueStatus) ?? 'Submitted',
    assignedOrganizationId: data.assignedOrganizationId
      ? String(data.assignedOrganizationId)
      : undefined,
    assignedOrganizationName: data.assignedOrganizationName
      ? String(data.assignedOrganizationName)
      : undefined,
    assignedDepartmentId: data.assignedDepartmentId ? String(data.assignedDepartmentId) : undefined,
    assignedDepartmentName: data.assignedDepartmentName ? String(data.assignedDepartmentName) : undefined,
    assignedAuthorityId: data.assignedAuthorityId ? String(data.assignedAuthorityId) : undefined,
    assignedOfficerName: data.assignedOfficerName ? String(data.assignedOfficerName) : undefined,
    routingStatus: data.routingStatus
      ? (String(data.routingStatus) as CivicIssue['routingStatus'])
      : undefined,
    routingReason: data.routingReason ? String(data.routingReason) : undefined,
    matchedRuleId: data.matchedRuleId ? String(data.matchedRuleId) : undefined,
    acknowledgedByOfficerAt: data.acknowledgedByOfficerAt
      ? String(data.acknowledgedByOfficerAt)
      : undefined,
    inspectionDeadline: data.inspectionDeadline ? String(data.inspectionDeadline) : undefined,
    reopenCount: typeof data.reopenCount === 'number' ? data.reopenCount : undefined,
    escalated: typeof data.escalated === 'boolean' ? data.escalated : undefined,
    escalationLevel:
      data.escalationLevel === 1 || data.escalationLevel === 2 || data.escalationLevel === 3
        ? data.escalationLevel
        : undefined,
    officialRemarks: data.officialRemarks ? String(data.officialRemarks) : undefined,
    rejectionReason: data.rejectionReason ? String(data.rejectionReason) : undefined,
    unableToResolveReason: data.unableToResolveReason
      ? String(data.unableToResolveReason)
      : undefined,
    duplicateOfIssueId: data.duplicateOfIssueId ? String(data.duplicateOfIssueId) : undefined,
    infoRequestPrompt: data.infoRequestPrompt ? String(data.infoRequestPrompt) : undefined,
    citizenResponseText: data.citizenResponseText ? String(data.citizenResponseText) : undefined,
    closurePolicyApplied: data.closurePolicyApplied
      ? (String(data.closurePolicyApplied) as CivicIssue['closurePolicyApplied'])
      : undefined,
    idempotencyKey: data.idempotencyKey ? String(data.idempotencyKey) : undefined,
    supportCount: Number(data.supportCount ?? 0),
    followerCount: typeof data.followerCount === 'number' ? data.followerCount : 0,
    imageUrls: Array.isArray(data.imageUrls) ? data.imageUrls.map(String) : [],
    photoEvidence: Array.isArray(data.photoEvidence)
      ? (data.photoEvidence as CivicIssue['photoEvidence'])
      : undefined,
    locationSource: data.locationSource
      ? (String(data.locationSource) as CivicIssue['locationSource'])
      : undefined,
    beforeImageUrl: data.beforeImageUrl ? String(data.beforeImageUrl) : undefined,
    afterImageUrl: data.afterImageUrl ? String(data.afterImageUrl) : undefined,
    resolutionDescription: data.resolutionDescription ? String(data.resolutionDescription) : undefined,
    resolvedBy: data.resolvedBy ? String(data.resolvedBy) : undefined,
    resolvedAt: data.resolvedAt ? String(data.resolvedAt) : undefined,
    citizenVerified: Boolean(data.citizenVerified),
    verificationDate: data.verificationDate ? String(data.verificationDate) : undefined,
    resolutionRating: typeof data.resolutionRating === 'number' ? data.resolutionRating : undefined,
    resolutionFeedback: data.resolutionFeedback ? String(data.resolutionFeedback) : undefined,
    fieldCheckInAt: data.fieldCheckInAt ? String(data.fieldCheckInAt) : undefined,
    aiExplainabilitySummary: data.aiExplainabilitySummary
      ? String(data.aiExplainabilitySummary)
      : undefined,
    aiAnalysisStatus: data.aiAnalysisStatus
      ? (String(data.aiAnalysisStatus) as CivicIssue['aiAnalysisStatus'])
      : undefined,
    aiRecommendedCategory: data.aiRecommendedCategory
      ? String(data.aiRecommendedCategory)
      : undefined,
    aiRecommendedPriority: data.aiRecommendedPriority
      ? (String(data.aiRecommendedPriority) as IssuePriority)
      : undefined,
    aiConfidence: typeof data.aiConfidence === 'number' ? data.aiConfidence : undefined,
    aiSummary: data.aiSummary ? String(data.aiSummary) : undefined,
    isDemoSeed: Boolean(data.isDemoSeed),
    createdAt: String(data.createdAt ?? new Date().toISOString()),
    updatedAt: String(data.updatedAt ?? new Date().toISOString()),
  };
}

function firestoreDocumentsBase(): string | null {
  const projectId = getConfiguredProjectId();
  const databaseId = getDatabaseId();
  if (!projectId) return null;
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/${encodeURIComponent(databaseId)}/documents`;
}

export async function fetchDocRest(
  docPath: string,
  idToken?: string
): Promise<Record<string, unknown> | null> {
  const base = firestoreDocumentsBase();
  if (!base) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(`${base}/${docPath}`, {
      headers: idToken ? { Authorization: `Bearer ${idToken}` } : undefined,
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = (await res.json()) as { name?: string; fields?: Record<string, FirestoreValue> };
    return decodeFirestoreDocument(json);
  } catch {
    return null;
  }
}

export async function fetchCollectionRest(
  collectionPath: string,
  idToken?: string,
  pageSize = 150
): Promise<Record<string, unknown>[]> {
  const base = firestoreDocumentsBase();
  if (!base) return [];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${base}/${collectionPath}?pageSize=${pageSize}`, {
      headers: idToken ? { Authorization: `Bearer ${idToken}` } : undefined,
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const payload = (await res.json()) as {
      documents?: Array<{ name?: string; fields?: Record<string, FirestoreValue> }>;
    };
    return (payload.documents ?? []).map((d) => decodeFirestoreDocument(d));
  } catch {
    return [];
  }
}

/**
 * Fetches civic issues from Firestore REST API using public read permissions (`allow list: if true`),
 * avoiding IAM limitations on Starter-tier projects. Falls back to demonstration data only when zero
 * real records exist, labeling source as 'demonstration'.
 */
export async function fetchIssuesFromFirestoreRest(): Promise<{
  issues: CivicIssue[];
  source: 'firestore' | 'demonstration';
}> {
  const base = firestoreDocumentsBase();
  if (!base) {
    return { issues: DEMONSTRATION_ISSUES, source: 'demonstration' };
  }

  try {
    const url = `${base}/issues?pageSize=200`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) {
      return { issues: DEMONSTRATION_ISSUES, source: 'demonstration' };
    }

    const payload = (await res.json()) as {
      documents?: Array<{ name?: string; fields?: Record<string, FirestoreValue> }>;
    };

    const docs = payload.documents ?? [];
    if (docs.length === 0) {
      return { issues: DEMONSTRATION_ISSUES, source: 'demonstration' };
    }

    const issues = docs
      .map((doc) => mapRestRecordToIssue(decodeFirestoreDocument(doc)))
      .filter((issue) => Boolean(issue.id && issue.complaintNumber));

    if (issues.length === 0) {
      return { issues: DEMONSTRATION_ISSUES, source: 'demonstration' };
    }

    issues.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return { issues, source: 'firestore' };
  } catch {
    return { issues: DEMONSTRATION_ISSUES, source: 'demonstration' };
  }
}

export async function fetchDepartmentByIdRest(departmentId: string): Promise<Department | null> {
  const data = await fetchDocRest(`departments/${encodeURIComponent(departmentId)}`);
  if (!data) return null;
  return {
    id: String(data.id ?? departmentId),
    organizationId: data.organizationId ? String(data.organizationId) : undefined,
    organizationName: data.organizationName ? String(data.organizationName) : undefined,
    departmentName: String(data.departmentName ?? departmentId),
    description: String(data.description ?? ''),
    contactEmail: String(data.contactEmail ?? ''),
    municipalityType: data.municipalityType
      ? (String(data.municipalityType) as Department['municipalityType'])
      : undefined,
    stateUt: data.stateUt ? String(data.stateUt) : undefined,
    cityTown: data.cityTown ? String(data.cityTown) : undefined,
    wardCoverage: data.wardCoverage ? String(data.wardCoverage) : undefined,
    isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
    headOfficerId: data.headOfficerId ? String(data.headOfficerId) : undefined,
    headOfficerName: data.headOfficerName ? String(data.headOfficerName) : undefined,
    authorizedCategoryIds: Array.isArray(data.authorizedCategoryIds)
      ? data.authorizedCategoryIds.map(String)
      : undefined,
    createdAt: String(data.createdAt ?? new Date().toISOString()),
  };
}

export async function fetchOrganizationByIdRest(organizationId: string): Promise<Organization | null> {
  const data = await fetchDocRest(`organizations/${encodeURIComponent(organizationId)}`);
  if (!data) {
    return DEFAULT_ORGANIZATIONS.find((o) => o.id === organizationId) ?? null;
  }
  return {
    id: String(data.id ?? organizationId),
    name: String(data.name ?? organizationId),
    shortCode: String(data.shortCode ?? 'ORG'),
    organizationType: (String(data.organizationType ?? 'Urban Local Body') as Organization['organizationType']),
    officialEmail: String(data.officialEmail ?? ''),
    contactPhone: data.contactPhone ? String(data.contactPhone) : undefined,
    stateUt: String(data.stateUt ?? ''),
    district: data.district ? String(data.district) : undefined,
    cityTown: String(data.cityTown ?? ''),
    address: data.address ? String(data.address) : undefined,
    verificationStatus: (String(data.verificationStatus ?? 'pending') as Organization['verificationStatus']),
    verifiedBy: data.verifiedBy ? String(data.verifiedBy) : undefined,
    verifiedAt: data.verifiedAt ? String(data.verifiedAt) : undefined,
    rejectionReason: data.rejectionReason ? String(data.rejectionReason) : undefined,
    isActive: data.isActive !== false,
    headAdminUid: data.headAdminUid ? String(data.headAdminUid) : undefined,
    createdAt: String(data.createdAt ?? new Date().toISOString()),
    updatedAt: String(data.updatedAt ?? new Date().toISOString()),
  };
}

export async function fetchOrganizationsRest(): Promise<Organization[]> {
  const raw = await fetchCollectionRest('organizations', undefined, 100);
  if (raw.length === 0) return DEFAULT_ORGANIZATIONS;
  return raw.map((data) => ({
    id: String(data.id ?? ''),
    name: String(data.name ?? ''),
    shortCode: String(data.shortCode ?? 'ORG'),
    organizationType: (String(data.organizationType ?? 'Urban Local Body') as Organization['organizationType']),
    officialEmail: String(data.officialEmail ?? ''),
    contactPhone: data.contactPhone ? String(data.contactPhone) : undefined,
    stateUt: String(data.stateUt ?? ''),
    district: data.district ? String(data.district) : undefined,
    cityTown: String(data.cityTown ?? ''),
    address: data.address ? String(data.address) : undefined,
    verificationStatus: (String(data.verificationStatus ?? 'pending') as Organization['verificationStatus']),
    verifiedBy: data.verifiedBy ? String(data.verifiedBy) : undefined,
    verifiedAt: data.verifiedAt ? String(data.verifiedAt) : undefined,
    rejectionReason: data.rejectionReason ? String(data.rejectionReason) : undefined,
    isActive: data.isActive !== false,
    headAdminUid: data.headAdminUid ? String(data.headAdminUid) : undefined,
    createdAt: String(data.createdAt ?? new Date().toISOString()),
    updatedAt: String(data.updatedAt ?? new Date().toISOString()),
  }));
}

export async function fetchJurisdictionsRest(): Promise<Jurisdiction[]> {
  const raw = await fetchCollectionRest('jurisdictions', undefined, 150);
  if (raw.length === 0) return DEFAULT_JURISDICTIONS;
  return raw.map((data) => ({
    id: String(data.id ?? ''),
    organizationId: String(data.organizationId ?? ''),
    departmentId: data.departmentId ? String(data.departmentId) : undefined,
    name: String(data.name ?? ''),
    stateUt: String(data.stateUt ?? ''),
    district: data.district ? String(data.district) : undefined,
    cityTown: String(data.cityTown ?? ''),
    wardNames: Array.isArray(data.wardNames) ? data.wardNames.map(String) : [],
    pinCodes: Array.isArray(data.pinCodes) ? data.pinCodes.map(String) : [],
    isActive: data.isActive !== false,
    createdAt: String(data.createdAt ?? new Date().toISOString()),
    updatedAt: String(data.updatedAt ?? new Date().toISOString()),
  }));
}

export async function fetchRoutingRulesRest(): Promise<RoutingRule[]> {
  const raw = await fetchCollectionRest('routing_rules', undefined, 150);
  return raw.map((data) => ({
    id: String(data.id ?? ''),
    organizationId: String(data.organizationId ?? ''),
    organizationName: data.organizationName ? String(data.organizationName) : undefined,
    departmentId: String(data.departmentId ?? ''),
    departmentName: data.departmentName ? String(data.departmentName) : undefined,
    jurisdictionId: data.jurisdictionId ? String(data.jurisdictionId) : undefined,
    name: String(data.name ?? ''),
    stateUt: data.stateUt ? String(data.stateUt) : undefined,
    district: data.district ? String(data.district) : undefined,
    cityTown: data.cityTown ? String(data.cityTown) : undefined,
    wardKeywords: Array.isArray(data.wardKeywords) ? data.wardKeywords.map(String) : [],
    pinCodes: Array.isArray(data.pinCodes) ? data.pinCodes.map(String) : [],
    categoryIds: Array.isArray(data.categoryIds) ? data.categoryIds.map(String) : [],
    priorityWeight: Number(data.priorityWeight ?? 10),
    isActive: data.isActive !== false,
    createdBy: data.createdBy ? String(data.createdBy) : undefined,
    createdAt: String(data.createdAt ?? new Date().toISOString()),
    updatedAt: String(data.updatedAt ?? new Date().toISOString()),
  }));
}

export async function fetchOfficerInvitationByIdRest(
  invitationId: string,
  idToken: string
): Promise<OfficerInvitation | null> {
  const data = await fetchDocRest(`officer_invitations/${encodeURIComponent(invitationId)}`, idToken);
  if (!data) return null;
  return {
    id: String(data.id ?? invitationId),
    inviteCode: String(data.inviteCode ?? ''),
    organizationId: String(data.organizationId ?? ''),
    organizationName: String(data.organizationName ?? ''),
    departmentId: String(data.departmentId ?? ''),
    departmentName: String(data.departmentName ?? ''),
    invitedEmail: String(data.invitedEmail ?? ''),
    invitedName: String(data.invitedName ?? ''),
    targetAuthorityLevel: (String(data.targetAuthorityLevel ?? 'field_officer') as OfficerInvitation['targetAuthorityLevel']),
    designationTitle: String(data.designationTitle ?? 'Officer'),
    supervisorUid: data.supervisorUid ? String(data.supervisorUid) : undefined,
    invitedByUid: String(data.invitedByUid ?? ''),
    invitedByName: String(data.invitedByName ?? 'Admin'),
    status: (String(data.status ?? 'pending') as OfficerInvitation['status']),
    expiresAt: String(data.expiresAt ?? ''),
    acceptedByUid: data.acceptedByUid ? String(data.acceptedByUid) : undefined,
    acceptedAt: data.acceptedAt ? String(data.acceptedAt) : undefined,
    createdAt: String(data.createdAt ?? new Date().toISOString()),
  };
}

function parseAuthorityLevel(raw: unknown): AuthorityLevel {
  if (raw === 'field_officer' || raw === 'authority_officer' || raw === 'department_head' || raw === 'officer') {
    return raw;
  }
  return 'department_head';
}

export async function fetchAuthorityMemberRest(
  uid: string,
  idToken: string
): Promise<AuthorityMember | null> {
  const data = await fetchDocRest(`authorities/${encodeURIComponent(uid)}`, idToken);
  if (!data || !data.departmentId) return null;
  return {
    uid: String(data.uid ?? uid),
    organizationId: data.organizationId ? String(data.organizationId) : undefined,
    organizationName: data.organizationName ? String(data.organizationName) : undefined,
    departmentId: String(data.departmentId),
    title: String(data.title ?? 'Municipal Officer'),
    officerName: data.officerName ? String(data.officerName) : undefined,
    authorityLevel: parseAuthorityLevel(data.authorityLevel),
    supervisorUid: data.supervisorUid ? String(data.supervisorUid) : undefined,
    permissions: Array.isArray(data.permissions) ? data.permissions.map(String) : [],
    isActive: data.isActive !== false,
    invitationId: data.invitationId ? String(data.invitationId) : undefined,
    grantedBy: data.grantedBy ? String(data.grantedBy) : undefined,
    assignedAt: String(data.assignedAt ?? new Date().toISOString()),
  };
}

export async function fetchPlatformSettingsRest(): Promise<PlatformSettings> {
  const data = await fetchDocRest('platform_settings/global');
  if (!data) return DEFAULT_PLATFORM_SETTINGS;
  return {
    id: 'global',
    criticalSlaHours: Number(data.criticalSlaHours ?? DEFAULT_PLATFORM_SETTINGS.criticalSlaHours),
    highSlaHours: Number(data.highSlaHours ?? DEFAULT_PLATFORM_SETTINGS.highSlaHours),
    mediumSlaHours: Number(data.mediumSlaHours ?? DEFAULT_PLATFORM_SETTINGS.mediumSlaHours),
    lowSlaHours: Number(data.lowSlaHours ?? DEFAULT_PLATFORM_SETTINGS.lowSlaHours),
    inactivityEscalationHours: Number(
      data.inactivityEscalationHours ?? DEFAULT_PLATFORM_SETTINGS.inactivityEscalationHours
    ),
    repeatedReopenThreshold: Number(
      data.repeatedReopenThreshold ?? DEFAULT_PLATFORM_SETTINGS.repeatedReopenThreshold
    ),
    autoEscalateCriticalAfterHours: Number(
      data.autoEscalateCriticalAfterHours ?? DEFAULT_PLATFORM_SETTINGS.autoEscalateCriticalAfterHours
    ),
    workingHoursPolicy:
      data.workingHoursPolicy === 'working_hours_ist' || data.workingHoursPolicy === '24x7_calendar'
        ? data.workingHoursPolicy
        : DEFAULT_PLATFORM_SETTINGS.workingHoursPolicy,
    closurePolicy:
      data.closurePolicy === 'citizen_or_head' ||
      data.closurePolicy === 'auto_after_grace' ||
      data.closurePolicy === 'authority_head_confirmed'
        ? data.closurePolicy
        : DEFAULT_PLATFORM_SETTINGS.closurePolicy,
    citizenConfirmationWindowHours: Number(
      data.citizenConfirmationWindowHours ?? DEFAULT_PLATFORM_SETTINGS.citizenConfirmationWindowHours
    ),
    notifyOnAssignment:
      data.notifyOnAssignment !== undefined
        ? Boolean(data.notifyOnAssignment)
        : DEFAULT_PLATFORM_SETTINGS.notifyOnAssignment,
    notifyOnEscalation:
      data.notifyOnEscalation !== undefined
        ? Boolean(data.notifyOnEscalation)
        : DEFAULT_PLATFORM_SETTINGS.notifyOnEscalation,
    notifyOnResolution:
      data.notifyOnResolution !== undefined
        ? Boolean(data.notifyOnResolution)
        : DEFAULT_PLATFORM_SETTINGS.notifyOnResolution,
    notifyOnReopen:
      data.notifyOnReopen !== undefined
        ? Boolean(data.notifyOnReopen)
        : DEFAULT_PLATFORM_SETTINGS.notifyOnReopen,
    updatedBy: String(data.updatedBy ?? 'system'),
    updatedAt: String(data.updatedAt ?? new Date().toISOString()),
  };
}

export interface VerifiedActorRole {
  role: UserRole;
  organizationId?: string;
  organizationName?: string;
  organizationVerified?: boolean;
  departmentId?: string;
  authorityLevel?: AuthorityLevel;
  title?: string;
  isActive?: boolean;
  fullName?: string;
}

/**
 * Verifies the caller's effective CivicTrack role, organization verification status, authority level,
 * and department using their verified Firebase ID token forwarded to Firestore REST API.
 */
export async function resolveActorRoleFromToken(params: {
  uid: string;
  email?: string;
  emailVerified?: boolean;
  idToken: string;
}): Promise<VerifiedActorRole> {
  if (
    params.emailVerified &&
    params.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()
  ) {
    return { role: 'admin', isActive: true };
  }

  const base = firestoreDocumentsBase();
  if (!base) return { role: 'citizen', isActive: true };

  const headers = { Authorization: `Bearer ${params.idToken}` };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);

    const [adminRes, authRes, userRes] = await Promise.all([
      fetch(`${base}/admins/${encodeURIComponent(params.uid)}`, { headers, signal: controller.signal }),
      fetch(`${base}/authorities/${encodeURIComponent(params.uid)}`, { headers, signal: controller.signal }),
      fetch(`${base}/users/${encodeURIComponent(params.uid)}`, { headers, signal: controller.signal }),
    ]);
    clearTimeout(timer);

    let fullName: string | undefined;
    let userIsActive = true;

    if (userRes.ok) {
      const uDoc = decodeFirestoreDocument(
        (await userRes.json()) as { fields?: Record<string, FirestoreValue> }
      );
      if (uDoc.fullName) fullName = String(uDoc.fullName);
      if (uDoc.isActive === false) userIsActive = false;
    }

    if (!userIsActive) {
      return { role: 'citizen', isActive: false, fullName };
    }

    if (adminRes.ok) {
      return { role: 'admin', isActive: true, fullName };
    }

    if (authRes.ok) {
      const doc = decodeFirestoreDocument(
        (await authRes.json()) as { fields?: Record<string, FirestoreValue> }
      );
      if (doc.isActive !== false && doc.departmentId) {
        const organizationId = doc.organizationId ? String(doc.organizationId) : undefined;
        let organizationVerified = true;
        let organizationName = doc.organizationName ? String(doc.organizationName) : undefined;
        if (organizationId) {
          const org = await fetchOrganizationByIdRest(organizationId);
          organizationVerified = Boolean(org && org.verificationStatus === 'verified' && org.isActive !== false);
          organizationName = org?.name ?? organizationName;
        }
        return {
          role: 'authority',
          organizationId,
          organizationName,
          organizationVerified,
          departmentId: String(doc.departmentId),
          authorityLevel: parseAuthorityLevel(doc.authorityLevel),
          title: doc.title ? String(doc.title) : 'Municipal Officer',
          isActive: true,
          fullName: doc.officerName ? String(doc.officerName) : fullName,
        };
      }
    }

    return { role: 'citizen', isActive: true, fullName };
  } catch {
    return { role: 'citizen', isActive: true };
  }
}

