import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AbuseReportRecord,
  AiAnalysisRecord,
  AiAnalysisStatus,
  AiPriorityRecommendationRecord,
  AiTriageAnalysis,
  AppealRecord,
  AuditLogEntry,
  AuthorityLevel,
  AuthorityMember,
  CategorySlaOverride,
  CivicIssue,
  Department,
  DuplicateCandidateRecord,
  EscalationRecord,
  EscalationTriggerType,
  FieldCheckInRecord,
  InspectionRecord,
  InternalNoteRecord,
  IssueAssignmentRecord,
  IssueCategory,
  IssueComment,
  IssuePriority,
  IssueStatus,
  IssueStatusHistoryEntry,
  NotificationItem,
  PlatformSettings,
  RecurringIssueInsightRecord,
  UserPrivateInfo,
  UserProfile,
  UserRole,
  WorkingHoursPolicy,
} from '../types/civic';
import {
  aiAnalyzeIssue,
  invalidateAnalyticsCacheClient,
  validateAdminDepartmentApi,
  validateEscalationApi,
  validateInspectionApi,
  validateInternalNoteApi,
  validateIssueAssignmentApi,
  validateIssueStatusApi,
  validatePlatformSettingsApi,
} from './apiClient';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  DEFAULT_CATEGORIES,
  DEFAULT_DEPARTMENTS,
  DEMONSTRATION_ISSUES,
  generateComplaintNumber,
} from '../utils/civicLogic';
import {
  AUTHORITY_PERMISSIONS_BY_LEVEL,
  DEFAULT_PLATFORM_SETTINGS,
} from '../utils/authorityLogic';
import { formatIstDate } from '../utils/indiaFormat';

function toIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') {
    return val;
  }
  if (val && typeof val === 'object' && 'seconds' in val) {
    const secs = Number((val as { seconds: number }).seconds);
    return new Date(secs * 1000).toISOString();
  }
  return new Date().toISOString();
}

export function isSafeClientMediaUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 512) return false;
  if (/^\/api\/uploads\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(trimmed)) return true;
  if (/^\/src\/assets\/images\/[a-zA-Z0-9_.-]+\.(jpg|jpeg|png|webp)$/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    return !parsed.pathname.toLowerCase().endsWith('.svg');
  } catch {
    return false;
  }
}

function filterSafeMediaUrls(urls: string[], max = 5): string[] {
  return urls.filter((u) => isSafeClientMediaUrl(u)).map((u) => u.trim().slice(0, 512)).slice(0, max);
}

function mapIssueDoc(id: string, data: Record<string, unknown>): CivicIssue {
  return {
    id,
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
    assignedDepartmentId: data.assignedDepartmentId ? String(data.assignedDepartmentId) : undefined,
    assignedDepartmentName: data.assignedDepartmentName ? String(data.assignedDepartmentName) : undefined,
    assignedAuthorityId: data.assignedAuthorityId ? String(data.assignedAuthorityId) : undefined,
    assignedOfficerName: data.assignedOfficerName ? String(data.assignedOfficerName) : undefined,
    inspectionDeadline: data.inspectionDeadline ? String(data.inspectionDeadline) : undefined,
    reopenCount: typeof data.reopenCount === 'number' ? data.reopenCount : undefined,
    escalated: typeof data.escalated === 'boolean' ? data.escalated : undefined,
    escalationLevel:
      data.escalationLevel === 1 || data.escalationLevel === 2 || data.escalationLevel === 3
        ? data.escalationLevel
        : undefined,
    officialRemarks: data.officialRemarks ? String(data.officialRemarks) : undefined,
    whenStarted: data.whenStarted ? String(data.whenStarted) : undefined,
    isOngoing: typeof data.isOngoing === 'boolean' ? data.isOngoing : undefined,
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
    resolvedAt: data.resolvedAt ? toIso(data.resolvedAt) : undefined,
    citizenVerified: Boolean(data.citizenVerified),
    verificationDate: data.verificationDate ? toIso(data.verificationDate) : undefined,
    resolutionRating:
      typeof data.resolutionRating === 'number' ? data.resolutionRating : undefined,
    resolutionFeedback: data.resolutionFeedback ? String(data.resolutionFeedback) : undefined,
    fieldCheckInAt: data.fieldCheckInAt ? toIso(data.fieldCheckInAt) : undefined,
    aiExplainabilitySummary: data.aiExplainabilitySummary
      ? String(data.aiExplainabilitySummary)
      : undefined,
    aiAnalysisStatus: data.aiAnalysisStatus ? (String(data.aiAnalysisStatus) as AiAnalysisStatus) : undefined,
    aiRecommendedCategory: data.aiRecommendedCategory ? String(data.aiRecommendedCategory) : undefined,
    aiRecommendedPriority: data.aiRecommendedPriority
      ? (String(data.aiRecommendedPriority) as IssuePriority)
      : undefined,
    aiConfidence: typeof data.aiConfidence === 'number' ? data.aiConfidence : undefined,
    aiSummary: data.aiSummary ? String(data.aiSummary) : undefined,
    isDemoSeed: Boolean(data.isDemoSeed),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

const inflightEnsureUserPromises = new Map<
  string,
  Promise<{ profile: UserProfile; privateInfo: UserPrivateInfo }>
>();

async function ensureUserDocumentsInternal(params: {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  photoURL?: string;
}): Promise<{ profile: UserProfile; privateInfo: UserPrivateInfo }> {
  const userRef = doc(db, 'users', params.uid);
  const privateRef = doc(db, 'users', params.uid, 'private', 'info');

  let existingSnap;
  let existingPrivateSnap;
  try {
    [existingSnap, existingPrivateSnap] = await Promise.all([getDoc(userRef), getDoc(privateRef)]);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${params.uid}`);
  }

  const normalizedEmail = params.email.trim().slice(0, 254);
  const resolvedFullName =
    (
      params.displayName.trim() ||
      normalizedEmail.split('@')[0]?.trim() ||
      'CivicTrack User'
    ).slice(0, 120) || 'CivicTrack User';
  const isBootstrapAdmin =
    params.emailVerified &&
    normalizedEmail.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

  let needsRefresh = false;

  if (!existingSnap.exists()) {
    const initialRole: UserRole = isBootstrapAdmin ? 'admin' : 'citizen';
    const profilePayload: Record<string, unknown> = {
      uid: params.uid,
      fullName: resolvedFullName,
      role: initialRole,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (params.photoURL && isSafeClientMediaUrl(params.photoURL)) {
      profilePayload.profileImage = params.photoURL.trim().slice(0, 512);
    }

    try {
      const batch = writeBatch(db);
      batch.set(userRef, profilePayload);
      if (normalizedEmail.length >= 3 && !existingPrivateSnap.exists()) {
        batch.set(privateRef, {
          uid: params.uid,
          email: normalizedEmail,
          updatedAt: serverTimestamp(),
        });
      }
      if (isBootstrapAdmin) {
        batch.set(doc(db, 'admins', params.uid), {
          uid: params.uid,
          grantedBy: 'bootstrap',
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
      needsRefresh = true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
    }
  } else {
    const existingData = (existingSnap.data() ?? {}) as Record<string, unknown>;
    const repairBatch = writeBatch(db);
    let hasRepair = false;

    if (!existingPrivateSnap.exists() && normalizedEmail.length >= 3) {
      repairBatch.set(privateRef, {
        uid: params.uid,
        email: normalizedEmail,
        updatedAt: serverTimestamp(),
      });
      hasRepair = true;
    }

    if (isBootstrapAdmin && existingData.role !== 'admin') {
      repairBatch.update(userRef, {
        role: 'admin',
        departmentId: deleteField(),
        updatedAt: serverTimestamp(),
      });
      repairBatch.set(doc(db, 'admins', params.uid), {
        uid: params.uid,
        grantedBy: 'bootstrap',
        createdAt: serverTimestamp(),
      });
      hasRepair = true;
    }

    if (hasRepair) {
      try {
        await repairBatch.commit();
        needsRefresh = true;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
      }
    }
  }

  let profileSnap = existingSnap;
  let privateSnap = existingPrivateSnap;
  if (needsRefresh) {
    try {
      [profileSnap, privateSnap] = await Promise.all([getDoc(userRef), getDoc(privateRef)]);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${params.uid}`);
    }
  }

  const pData = (profileSnap.data() ?? {}) as Record<string, unknown>;
  const privData = (privateSnap.data() ?? {}) as Record<string, unknown>;

  const profile: UserProfile = {
    uid: params.uid,
    fullName: String(pData.fullName ?? resolvedFullName),
    role: (pData.role as UserRole) ?? (isBootstrapAdmin ? 'admin' : 'citizen'),
    departmentId: pData.departmentId ? String(pData.departmentId) : undefined,
    profileImage: pData.profileImage ? String(pData.profileImage) : undefined,
    isActive: pData.isActive !== undefined ? Boolean(pData.isActive) : true,
    createdAt: toIso(pData.createdAt),
    updatedAt: toIso(pData.updatedAt),
  };

  const privateInfo: UserPrivateInfo = {
    uid: params.uid,
    email: String(privData.email ?? normalizedEmail),
    phone: privData.phone ? String(privData.phone) : undefined,
    address: privData.address ? String(privData.address) : undefined,
    pinCode: privData.pinCode ? String(privData.pinCode) : undefined,
    stateUt: privData.stateUt ? String(privData.stateUt) : undefined,
    district: privData.district ? String(privData.district) : undefined,
    cityTown: privData.cityTown ? String(privData.cityTown) : undefined,
    updatedAt: toIso(privData.updatedAt),
  };

  return { profile, privateInfo };
}

export async function ensureUserDocuments(params: {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  photoURL?: string;
}): Promise<{ profile: UserProfile; privateInfo: UserPrivateInfo }> {
  const existingPromise = inflightEnsureUserPromises.get(params.uid);
  if (existingPromise) {
    return existingPromise;
  }
  const promise = ensureUserDocumentsInternal(params).finally(() => {
    inflightEnsureUserPromises.delete(params.uid);
  });
  inflightEnsureUserPromises.set(params.uid, promise);
  return promise;
}

export async function updateUserProfileAndPrivateInfo(params: {
  uid: string;
  fullName: string;
  phone?: string;
  address?: string;
  pinCode?: string;
  stateUt?: string;
  district?: string;
  cityTown?: string;
  profileImage?: string;
  isActive?: boolean;
}): Promise<void> {
  const userRef = doc(db, 'users', params.uid);
  const privateRef = doc(db, 'users', params.uid, 'private', 'info');

  try {
    const [uSnap, pSnap] = await Promise.all([getDoc(userRef), getDoc(privateRef)]);
    const existingUser = (uSnap.data() ?? {}) as Record<string, unknown>;
    const existingPrivate = (pSnap.data() ?? {}) as Record<string, unknown>;

    const cleanFullName = params.fullName.trim().slice(0, 120) || 'CivicTrack User';
    const nextIsActive =
      params.isActive !== undefined ? params.isActive : Boolean(existingUser.isActive ?? true);

    const batch = writeBatch(db);
    if (uSnap.exists()) {
      const userUpdate: Record<string, unknown> = {
        fullName: cleanFullName,
        isActive: nextIsActive,
        updatedAt: serverTimestamp(),
      };
      if (params.profileImage === '') {
        userUpdate.profileImage = deleteField();
      } else if (params.profileImage !== undefined && isSafeClientMediaUrl(params.profileImage)) {
        userUpdate.profileImage = params.profileImage.trim().slice(0, 512);
      }
      batch.update(userRef, userUpdate);
    } else {
      const userCreate: Record<string, unknown> = {
        uid: params.uid,
        fullName: cleanFullName,
        role: 'citizen',
        isActive: nextIsActive,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (params.profileImage !== undefined && isSafeClientMediaUrl(params.profileImage)) {
        userCreate.profileImage = params.profileImage.trim().slice(0, 512);
      }
      batch.set(userRef, userCreate);
    }

    const resolvedEmail = String(existingPrivate.email ?? auth.currentUser?.email ?? '')
      .trim()
      .slice(0, 254);
    if (resolvedEmail.length >= 3) {
      const privateUpdate: Record<string, unknown> = {
        uid: params.uid,
        email: resolvedEmail,
        updatedAt: serverTimestamp(),
      };
      if (params.phone !== undefined && params.phone.trim()) {
        privateUpdate.phone = params.phone.trim().slice(0, 32);
      }
      if (params.address !== undefined && params.address.trim()) {
        privateUpdate.address = params.address.trim().slice(0, 240);
      }
      if (params.pinCode !== undefined && params.pinCode.trim()) {
        privateUpdate.pinCode = params.pinCode.trim().slice(0, 10);
      }
      if (params.stateUt !== undefined && params.stateUt.trim()) {
        privateUpdate.stateUt = params.stateUt.trim().slice(0, 80);
      }
      if (params.district !== undefined && params.district.trim()) {
        privateUpdate.district = params.district.trim().slice(0, 100);
      }
      if (params.cityTown !== undefined && params.cityTown.trim()) {
        privateUpdate.cityTown = params.cityTown.trim().slice(0, 100);
      }
      batch.set(privateRef, privateUpdate, { merge: false });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${params.uid}`);
  }
}

export async function fetchDepartments(): Promise<Department[]> {
  try {
    const q = query(collection(db, 'departments'), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return DEFAULT_DEPARTMENTS;
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        departmentName: String(data.departmentName ?? ''),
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
        createdAt: toIso(data.createdAt),
      };
    });
  } catch {
    return DEFAULT_DEPARTMENTS;
  }
}

export async function fetchCategories(): Promise<IssueCategory[]> {
  try {
    const q = query(collection(db, 'categories'), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) return DEFAULT_CATEGORIES;
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name ?? ''),
        description: String(data.description ?? ''),
        icon: String(data.icon ?? 'FileText'),
        subcategories: Array.isArray(data.subcategories)
          ? data.subcategories.map(String)
          : DEFAULT_CATEGORIES.find((c) => c.id === d.id)?.subcategories,
        defaultDepartmentId: data.defaultDepartmentId ? String(data.defaultDepartmentId) : undefined,
        isActive: Boolean(data.isActive ?? true),
      };
    });
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

export async function fetchIssuesWithSource(): Promise<{
  issues: CivicIssue[];
  source: 'firestore' | 'demonstration';
}> {
  try {
    const q = query(collection(db, 'issues'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { issues: DEMONSTRATION_ISSUES, source: 'demonstration' };
    }
    const items = snap.docs.map((d) => mapIssueDoc(d.id, d.data() as Record<string, unknown>));
    return { issues: items, source: 'firestore' };
  } catch {
    return { issues: DEMONSTRATION_ISSUES, source: 'demonstration' };
  }
}

export function subscribeIssuesWithSource(
  onData: (result: { issues: CivicIssue[]; source: 'firestore' | 'demonstration' }) => void
): Unsubscribe {
  const q = query(collection(db, 'issues'), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onData({ issues: DEMONSTRATION_ISSUES, source: 'demonstration' });
        return;
      }
      const items = snap.docs.map((d) => mapIssueDoc(d.id, d.data() as Record<string, unknown>));
      onData({ issues: items, source: 'firestore' });
    },
    () => {
      onData({ issues: DEMONSTRATION_ISSUES, source: 'demonstration' });
    }
  );
}

export async function fetchIssueById(issueId: string): Promise<{
  issue: CivicIssue | null;
  source: 'firestore' | 'demonstration';
}> {
  const demoMatch = DEMONSTRATION_ISSUES.find((i) => i.id === issueId);
  try {
    const snap = await getDoc(doc(db, 'issues', issueId));
    if (snap.exists()) {
      return {
        issue: mapIssueDoc(snap.id, snap.data() as Record<string, unknown>),
        source: 'firestore',
      };
    }
    return { issue: demoMatch ?? null, source: demoMatch ? 'demonstration' : 'firestore' };
  } catch {
    return { issue: demoMatch ?? null, source: demoMatch ? 'demonstration' : 'firestore' };
  }
}

export function subscribeIssueById(
  issueId: string,
  onData: (result: { issue: CivicIssue | null; source: 'firestore' | 'demonstration' }) => void
): Unsubscribe {
  const demoMatch = DEMONSTRATION_ISSUES.find((i) => i.id === issueId);
  if (issueId.startsWith('demo-')) {
    onData({ issue: demoMatch ?? null, source: 'demonstration' });
    return () => {};
  }
  return onSnapshot(
    doc(db, 'issues', issueId),
    (snap) => {
      if (snap.exists()) {
        onData({
          issue: mapIssueDoc(snap.id, snap.data() as Record<string, unknown>),
          source: 'firestore',
        });
      } else {
        onData({ issue: demoMatch ?? null, source: demoMatch ? 'demonstration' : 'firestore' });
      }
    },
    () => {
      onData({ issue: demoMatch ?? null, source: demoMatch ? 'demonstration' : 'firestore' });
    }
  );
}

export async function fetchCitizenIssues(uid: string): Promise<CivicIssue[]> {
  try {
    const q = query(
      collection(db, 'issues'),
      where('citizenId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapIssueDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'issues');
  }
}

export function subscribeCitizenIssues(
  uid: string,
  onData: (issues: CivicIssue[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'issues'),
    where('citizenId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapIssueDoc(d.id, d.data() as Record<string, unknown>)));
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function createCivicIssue(params: {
  idempotentId?: string;
  title: string;
  description: string;
  categoryId: string;
  categoryName: string;
  subcategory?: string;
  citizenId: string;
  citizenName: string;
  latitude: number;
  longitude: number;
  locationAddress: string;
  areaWard: string;
  country?: string;
  stateUt?: string;
  district?: string;
  cityTown?: string;
  municipalityType?: CivicIssue['municipalityType'];
  pinCode?: string;
  landmark?: string;
  houseNumber?: string;
  priority: IssuePriority;
  whenStarted?: string;
  isOngoing?: boolean;
  imageUrls: string[];
  photoEvidence?: CivicIssue['photoEvidence'];
  locationSource?: CivicIssue['locationSource'];
  aiExplainabilitySummary?: string;
  aiAnalysis?: AiTriageAnalysis | null;
  aiAnalysisStatus?: AiAnalysisStatus;
}): Promise<{ id: string; complaintNumber: string }> {
  const id =
    params.idempotentId && /^[a-zA-Z0-9_-]{8,64}$/.test(params.idempotentId)
      ? params.idempotentId
      : `issue-${crypto.randomUUID().slice(0, 12)}`;
  const complaintNumber = generateComplaintNumber(new Date());
  const issueRef = doc(db, 'issues', id);
  const historyRef = doc(db, 'issues', id, 'history', `hist-${id.slice(-8)}`);
  const auditRef = doc(db, 'audit_logs', `log-${id.slice(-10)}`);
  const notifRef = doc(db, 'notifications', `notif-sub-${id.slice(-10)}`);

  const safeUrls = filterSafeMediaUrls(params.imageUrls, 5);
  const safeEvidence = Array.isArray(params.photoEvidence)
    ? params.photoEvidence
        .filter((e) => isSafeClientMediaUrl(e.url))
        .slice(0, 5)
        .map((e) => ({
          url: e.url.trim().slice(0, 512),
          ...(e.caption?.trim() ? { caption: e.caption.trim().slice(0, 160) } : {}),
          origin: e.origin,
          capturedAt: e.capturedAt.slice(0, 64),
          ...(typeof e.exifLatitude === 'number' ? { exifLatitude: e.exifLatitude } : {}),
          ...(typeof e.exifLongitude === 'number' ? { exifLongitude: e.exifLongitude } : {}),
        }))
    : undefined;

  const issuePayload: Record<string, unknown> = {
    id,
    complaintNumber,
    title: params.title.trim().slice(0, 160),
    description: params.description.trim().slice(0, 4000),
    categoryId: params.categoryId,
    categoryName: params.categoryName.slice(0, 80),
    citizenId: params.citizenId,
    citizenName: (params.citizenName || 'Citizen').slice(0, 120),
    latitude: params.latitude,
    longitude: params.longitude,
    locationAddress: params.locationAddress.trim().slice(0, 300),
    areaWard: params.areaWard.trim().slice(0, 100),
    country: (params.country || 'India').slice(0, 40),
    priority: params.priority,
    status: 'Submitted',
    supportCount: 0,
    followerCount: 0,
    imageUrls: safeUrls,
    citizenVerified: false,
    aiAnalysisStatus: params.aiAnalysis ? 'completed' : params.aiAnalysisStatus ?? 'pending',
    isDemoSeed: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (safeEvidence && safeEvidence.length > 0) issuePayload.photoEvidence = safeEvidence;
  if (params.locationSource) issuePayload.locationSource = params.locationSource;
  if (params.subcategory?.trim()) issuePayload.subcategory = params.subcategory.trim().slice(0, 100);
  if (params.stateUt?.trim()) issuePayload.stateUt = params.stateUt.trim().slice(0, 80);
  if (params.district?.trim()) issuePayload.district = params.district.trim().slice(0, 100);
  if (params.cityTown?.trim()) issuePayload.cityTown = params.cityTown.trim().slice(0, 100);
  if (params.municipalityType) issuePayload.municipalityType = params.municipalityType;
  if (params.pinCode?.trim()) issuePayload.pinCode = params.pinCode.trim().slice(0, 10);
  if (params.landmark?.trim()) issuePayload.landmark = params.landmark.trim().slice(0, 160);
  if (params.houseNumber?.trim()) issuePayload.houseNumber = params.houseNumber.trim().slice(0, 80);
  if (params.whenStarted?.trim()) issuePayload.whenStarted = params.whenStarted.trim().slice(0, 40);
  if (typeof params.isOngoing === 'boolean') issuePayload.isOngoing = params.isOngoing;

  if (params.aiExplainabilitySummary) {
    issuePayload.aiExplainabilitySummary = params.aiExplainabilitySummary.slice(0, 1500);
  }
  if (params.aiAnalysis) {
    issuePayload.aiRecommendedCategory = params.aiAnalysis.suggestedCategoryName.slice(0, 80);
    issuePayload.aiRecommendedPriority = params.aiAnalysis.recommendedPriority;
    issuePayload.aiConfidence = Number(
      Math.max(0, Math.min(1, params.aiAnalysis.categoryConfidence ?? 0.75)).toFixed(2)
    );
    issuePayload.aiSummary = params.aiAnalysis.summaryAnalysis.slice(0, 1500);
  }

  try {
    await setDoc(issueRef, issuePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `issues/${id}`);
  }

  try {
    await setDoc(historyRef, {
      issueId: id,
      previousStatus: 'New',
      newStatus: 'Submitted',
      changedBy: params.citizenId,
      changedByName: (params.citizenName || 'Citizen').slice(0, 120),
      changedByRole: 'citizen',
      remarks: 'Complaint registered by citizen via CivicTrack India intake.',
      createdAt: serverTimestamp(),
    });
  } catch (historyError) {
    console.warn('Initial issue history write skipped:', historyError);
  }

  try {
    const auxBatch = writeBatch(db);
    auxBatch.set(notifRef, {
      userId: params.citizenId,
      title: `Complaint ${complaintNumber} registered`,
      message: `Your report "${params.title.trim().slice(0, 100)}" has been logged for ${params.areaWard.trim()}${
        params.cityTown ? `, ${params.cityTown.trim()}` : ''
      }.`,
      notificationType: 'issue_submitted',
      category: 'issues',
      issueId: id,
      complaintNumber,
      destinationRoute: `/issues/${id}`,
      isRead: false,
      deliveryStatus: 'in_app',
      createdAt: serverTimestamp(),
    });
    auxBatch.set(auditRef, {
      userId: params.citizenId,
      actorName: (params.citizenName || 'Citizen').slice(0, 120),
      action: 'CREATE_ISSUE',
      entityType: 'issue',
      entityId: id,
      details: `Submitted ${complaintNumber}: ${params.title.slice(0, 80)}`,
      createdAt: serverTimestamp(),
    });

    if (params.aiAnalysis) {
      const analysisId = `aia-${crypto.randomUUID().slice(0, 10)}`;
      auxBatch.set(doc(db, 'ai_analyses', analysisId), {
        id: analysisId,
        issueId: id,
        citizenId: params.citizenId,
        analysisType: 'triage',
        modelName: (params.aiAnalysis.modelName || 'gemini-4-hydrogen').slice(0, 80),
        inputReference: complaintNumber,
        resultSummary: params.aiAnalysis.summaryAnalysis.slice(0, 2000),
        recommendedCategory: params.aiAnalysis.suggestedCategoryName.slice(0, 80),
        confidence: Number(
          Math.max(0, Math.min(1, params.aiAnalysis.categoryConfidence ?? 0.75)).toFixed(2)
        ),
        reviewStatus: 'pending_review',
        createdAt: serverTimestamp(),
      });

      const recId = `aip-${crypto.randomUUID().slice(0, 10)}`;
      auxBatch.set(doc(db, 'ai_priority_recommendations', recId), {
        id: recId,
        issueId: id,
        citizenId: params.citizenId,
        recommendedPriority: params.aiAnalysis.recommendedPriority,
        explanation: params.aiAnalysis.severityRationale.slice(0, 1000),
        recommendedAction: (params.aiAnalysis.suggestedActions[0] || 'Inspect field hazard').slice(
          0,
          500
        ),
        confidence: Number(
          Math.max(0, Math.min(1, params.aiAnalysis.priorityConfidence ?? 0.75)).toFixed(2)
        ),
        requiresHumanReview: Boolean(params.aiAnalysis.requiresManualReview),
        createdAt: serverTimestamp(),
      });

      for (const dup of params.aiAnalysis.potentialDuplicates.slice(0, 3)) {
        const dupId = `aid-${crypto.randomUUID().slice(0, 10)}`;
        auxBatch.set(doc(db, 'duplicate_candidates', dupId), {
          id: dupId,
          sourceIssueId: id,
          citizenId: params.citizenId,
          candidateIssueId: dup.id,
          candidateComplaintNumber: dup.complaintNumber.slice(0, 32),
          similarityScore: Number(Math.max(0, Math.min(1, dup.similarityScore)).toFixed(2)),
          geographicDistanceMeters: Math.max(0, Math.round(dup.geographicDistanceMeters ?? 0)),
          explanation: dup.similarityReason.slice(0, 600),
          reviewStatus: 'pending_review',
          createdAt: serverTimestamp(),
        });
      }
    }

    await auxBatch.commit();
  } catch (auxError) {
    console.warn('Auxiliary post-submission records skipped:', auxError);
  }

  void invalidateAnalyticsCacheClient();
  return { id, complaintNumber };
}

export async function fetchIssueHistory(issueId: string): Promise<IssueStatusHistoryEntry[]> {
  if (issueId.startsWith('demo-')) {
    const demo = DEMONSTRATION_ISSUES.find((i) => i.id === issueId);
    if (!demo) return [];
    const entries: IssueStatusHistoryEntry[] = [
      {
        id: 'demo-h1',
        issueId,
        previousStatus: 'New',
        newStatus: 'Submitted',
        changedBy: demo.citizenId,
        changedByName: demo.citizenName,
        changedByRole: 'citizen',
        remarks: 'Initial public infrastructure report submitted with geolocation.',
        createdAt: demo.createdAt,
      },
    ];
    if (demo.status !== 'Submitted') {
      entries.push({
        id: 'demo-h2',
        issueId,
        previousStatus: 'Submitted',
        newStatus: demo.status,
        changedBy: demo.assignedAuthorityId ?? 'demo-auth',
        changedByName: demo.assignedDepartmentName ?? 'Municipal Operations',
        changedByRole: 'authority',
        remarks: demo.officialRemarks ?? 'Assigned for inspection.',
        createdAt: demo.updatedAt,
      });
    }
    return entries;
  }

  try {
    const q = query(
      collection(db, 'issues', issueId, 'history'),
      orderBy('createdAt', 'asc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        issueId: String(data.issueId ?? issueId),
        previousStatus: String(data.previousStatus ?? ''),
        newStatus: (data.newStatus as IssueStatus) ?? 'Submitted',
        changedBy: String(data.changedBy ?? ''),
        changedByName: String(data.changedByName ?? ''),
        changedByRole: (data.changedByRole as UserRole) ?? 'citizen',
        remarks: String(data.remarks ?? ''),
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `issues/${issueId}/history`);
  }
}

export async function fetchIssueComments(issueId: string): Promise<IssueComment[]> {
  if (issueId.startsWith('demo-')) {
    return [
      {
        id: 'demo-c1',
        issueId,
        userId: 'demo-citizen-2',
        authorName: 'Neighborhood Watch Liaison',
        authorRole: 'citizen',
        comment: 'Confirmed this location affects daily school commute foot traffic.',
        createdAt: '2026-12-13T14:00:00.000Z',
      },
    ];
  }

  try {
    const q = query(
      collection(db, 'issues', issueId, 'comments'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        issueId: String(data.issueId ?? issueId),
        userId: String(data.userId ?? ''),
        authorName: String(data.authorName ?? 'Citizen'),
        authorRole: (data.authorRole as UserRole) ?? 'citizen',
        commentType: data.commentType
          ? (String(data.commentType) as IssueComment['commentType'])
          : 'public_comment',
        comment: String(data.comment ?? ''),
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `issues/${issueId}/comments`);
  }
}

export function subscribeIssueHistory(
  issueId: string,
  onData: (entries: IssueStatusHistoryEntry[]) => void
): Unsubscribe {
  if (issueId.startsWith('demo-')) {
    void fetchIssueHistory(issueId).then(onData);
    return () => {};
  }
  const q = query(
    collection(db, 'issues', issueId, 'history'),
    orderBy('createdAt', 'asc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            issueId: String(data.issueId ?? issueId),
            previousStatus: String(data.previousStatus ?? ''),
            newStatus: (data.newStatus as IssueStatus) ?? 'Submitted',
            changedBy: String(data.changedBy ?? ''),
            changedByName: String(data.changedByName ?? ''),
            changedByRole: (data.changedByRole as UserRole) ?? 'citizen',
            remarks: String(data.remarks ?? ''),
            createdAt: toIso(data.createdAt),
          };
        })
      );
    },
    () => {}
  );
}

export function subscribeIssueComments(
  issueId: string,
  onData: (comments: IssueComment[]) => void
): Unsubscribe {
  if (issueId.startsWith('demo-')) {
    void fetchIssueComments(issueId).then(onData);
    return () => {};
  }
  const q = query(
    collection(db, 'issues', issueId, 'comments'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            issueId: String(data.issueId ?? issueId),
            userId: String(data.userId ?? ''),
            authorName: String(data.authorName ?? 'Citizen'),
            authorRole: (data.authorRole as UserRole) ?? 'citizen',
            commentType: data.commentType
              ? (String(data.commentType) as IssueComment['commentType'])
              : 'public_comment',
            comment: String(data.comment ?? ''),
            createdAt: toIso(data.createdAt),
          };
        })
      );
    },
    () => {}
  );
}

export async function addIssueComment(params: {
  issueId: string;
  complaintNumber?: string;
  issueCitizenId?: string;
  assignedAuthorityId?: string;
  userId: string;
  authorName: string;
  authorRole: UserRole;
  commentType?: IssueComment['commentType'];
  comment: string;
}): Promise<void> {
  const commentId = `cmt-${crypto.randomUUID().slice(0, 10)}`;
  const ref = doc(db, 'issues', params.issueId, 'comments', commentId);
  const safeCommentType: IssueComment['commentType'] =
    params.authorRole === 'authority' || params.authorRole === 'admin'
      ? params.commentType ?? 'authority_update'
      : 'public_comment';

  try {
    const batch = writeBatch(db);
    batch.set(ref, {
      issueId: params.issueId,
      userId: params.userId,
      authorName: params.authorName.slice(0, 120),
      authorRole: params.authorRole,
      commentType: safeCommentType,
      comment: params.comment.trim().slice(0, 1500),
      createdAt: serverTimestamp(),
    });

    const recipientSet = new Set<string>();
    if (
      params.issueCitizenId &&
      params.issueCitizenId !== params.userId &&
      !params.issueCitizenId.startsWith('demo-')
    ) {
      recipientSet.add(params.issueCitizenId);
    }
    if (
      params.assignedAuthorityId &&
      params.assignedAuthorityId !== params.userId &&
      !params.assignedAuthorityId.startsWith('demo-')
    ) {
      recipientSet.add(params.assignedAuthorityId);
    }

    for (const targetUid of recipientSet) {
      const notifId = `notif-${crypto.randomUUID().slice(0, 10)}`;
      batch.set(doc(db, 'notifications', notifId), {
        userId: targetUid,
        title: `New comment on ${params.complaintNumber || 'Civic Issue'}`,
        message: `${params.authorName.slice(0, 60)}: ${params.comment.trim().slice(0, 220)}`,
        notificationType: 'comment',
        category: 'updates',
        issueId: params.issueId,
        ...(params.complaintNumber ? { complaintNumber: params.complaintNumber.slice(0, 32) } : {}),
        destinationRoute: `/issues/${params.issueId}`,
        isRead: false,
        deliveryStatus: 'in_app',
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `issues/${params.issueId}/comments/${commentId}`);
  }
}

export async function checkUserSupportedIssue(issueId: string, uid: string): Promise<boolean> {
  if (issueId.startsWith('demo-')) return false;
  try {
    const snap = await getDoc(doc(db, 'issues', issueId, 'supporters', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function toggleIssueSupport(params: {
  issueId: string;
  uid: string;
  currentlySupported: boolean;
  currentCount: number;
}): Promise<number> {
  const issueRef = doc(db, 'issues', params.issueId);
  const supporterRef = doc(db, 'issues', params.issueId, 'supporters', params.uid);
  const nextCount = params.currentlySupported
    ? Math.max(0, params.currentCount - 1)
    : params.currentCount + 1;

  try {
    const batch = writeBatch(db);
    if (params.currentlySupported) {
      batch.delete(supporterRef);
    } else {
      batch.set(supporterRef, {
        issueId: params.issueId,
        userId: params.uid,
        createdAt: serverTimestamp(),
      });
    }
    batch.update(issueRef, {
      supportCount: nextCount,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    void invalidateAnalyticsCacheClient();
    return nextCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `issues/${params.issueId}/supporters/${params.uid}`);
  }
}

export async function authorityUpdateIssue(params: {
  issue: CivicIssue;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  nextStatus: IssueStatus;
  priority: IssuePriority;
  priorityOverrideReason?: string;
  departmentId?: string;
  departmentName?: string;
  officialRemarks: string;
  beforeImageUrl?: string;
  afterImageUrl?: string;
  resolutionDescription?: string;
}): Promise<void> {
  if (!params.issue.isDemoSeed) {
    await validateIssueStatusApi({
      issueId: params.issue.id,
      nextStatus: params.nextStatus,
      nextPriority: params.priority,
      officialRemarks: params.officialRemarks,
      priorityOverrideReason: params.priorityOverrideReason,
      resolutionDescription: params.resolutionDescription,
      afterImageUrl: params.afterImageUrl,
    });
  }

  const issueRef = doc(db, 'issues', params.issue.id);
  const historyRef = doc(
    db,
    'issues',
    params.issue.id,
    'history',
    `hist-${crypto.randomUUID().slice(0, 8)}`
  );
  const notifRef = doc(db, 'notifications', `notif-${crypto.randomUUID().slice(0, 10)}`);
  const auditRef = doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`);

  const updateFields: Record<string, unknown> = {
    status: params.nextStatus,
    priority: params.priority,
    officialRemarks: params.officialRemarks.trim().slice(0, 2000),
    updatedAt: serverTimestamp(),
  };

  if (params.departmentId) {
    updateFields.assignedDepartmentId = params.departmentId;
    updateFields.assignedDepartmentName = params.departmentName ?? params.departmentId;
    if (!params.issue.assignedAuthorityId) {
      updateFields.assignedAuthorityId = params.actorUid;
      updateFields.assignedOfficerName = params.actorName.slice(0, 120);
    }
  }

  if (params.nextStatus === 'Resolved') {
    updateFields.resolvedBy = params.actorUid;
    updateFields.resolvedAt = serverTimestamp();
    if (params.resolutionDescription) {
      updateFields.resolutionDescription = params.resolutionDescription.trim().slice(0, 2000);
    }
    if (params.beforeImageUrl && isSafeClientMediaUrl(params.beforeImageUrl)) {
      updateFields.beforeImageUrl = params.beforeImageUrl.trim().slice(0, 512);
    }
    if (params.afterImageUrl && isSafeClientMediaUrl(params.afterImageUrl)) {
      updateFields.afterImageUrl = params.afterImageUrl.trim().slice(0, 512);
    }
  }

  const priorityNote =
    params.priority !== params.issue.priority && params.priorityOverrideReason
      ? ` [Priority ${params.issue.priority} -> ${params.priority}: ${params.priorityOverrideReason.trim()}]`
      : '';

  try {
    const batch = writeBatch(db);
    batch.update(issueRef, updateFields);
    batch.set(historyRef, {
      issueId: params.issue.id,
      previousStatus: params.issue.status,
      newStatus: params.nextStatus,
      changedBy: params.actorUid,
      changedByName: params.actorName.slice(0, 120),
      changedByRole: params.actorRole,
      remarks: `${params.officialRemarks.trim() || `Status updated to ${params.nextStatus}.`}${priorityNote}`.slice(
        0,
        1000
      ),
      createdAt: serverTimestamp(),
    });
    if (!params.issue.isDemoSeed && params.issue.citizenId) {
      batch.set(notifRef, {
        userId: params.issue.citizenId,
        title: `${params.issue.complaintNumber} updated to ${params.nextStatus}`,
        message:
          params.officialRemarks.trim().slice(0, 400) ||
          `Your report "${params.issue.title}" is now ${params.nextStatus}.`,
        notificationType: params.nextStatus === 'Resolved' ? 'resolution' : 'status_update',
        category: 'issues',
        issueId: params.issue.id,
        complaintNumber: params.issue.complaintNumber.slice(0, 32),
        destinationRoute: `/issues/${params.issue.id}`,
        isRead: false,
        deliveryStatus: 'in_app',
        createdAt: serverTimestamp(),
      });
    }
    if (!params.issue.isDemoSeed) {
      try {
        const followersSnap = await getDocs(
          query(collection(db, 'issues', params.issue.id, 'followers'), limit(40))
        );
        for (const fDoc of followersSnap.docs) {
          const fUid = String(fDoc.data().userId ?? fDoc.id);
          if (fUid && fUid !== params.issue.citizenId && fUid !== params.actorUid) {
            batch.set(doc(db, 'notifications', `notif-fol-${crypto.randomUUID().slice(0, 10)}`), {
              userId: fUid,
              title: `Followed issue ${params.issue.complaintNumber}: ${params.nextStatus}`,
              message:
                params.officialRemarks.trim().slice(0, 360) ||
                `"${params.issue.title}" moved to ${params.nextStatus}.`,
              notificationType: params.nextStatus === 'Resolved' ? 'resolution' : 'status_update',
              category: 'updates',
              issueId: params.issue.id,
              complaintNumber: params.issue.complaintNumber.slice(0, 32),
              destinationRoute: `/issues/${params.issue.id}`,
              isRead: false,
              deliveryStatus: 'in_app',
              createdAt: serverTimestamp(),
            });
          }
        }
      } catch {
        // Skip follower fanout gracefully if permission or collection read fails
      }
    }
    batch.set(auditRef, {
      userId: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      action:
        params.priority !== params.issue.priority
          ? 'AUTHORITY_UPDATE_STATUS_AND_PRIORITY'
          : 'AUTHORITY_UPDATE_ISSUE',
      entityType: 'issue',
      entityId: params.issue.id,
      details: `${params.issue.complaintNumber}: ${params.issue.status} -> ${params.nextStatus}${priorityNote}`.slice(
        0,
        600
      ),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    void invalidateAnalyticsCacheClient();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `issues/${params.issue.id}`);
  }
}

export async function citizenVerifyOrReopenIssue(params: {
  issue: CivicIssue;
  actorUid: string;
  actorName: string;
  action: 'verify' | 'reopen';
  remarks: string;
  resolutionRating?: number;
  resolutionFeedback?: string;
}): Promise<void> {
  const issueRef = doc(db, 'issues', params.issue.id);
  const historyRef = doc(
    db,
    'issues',
    params.issue.id,
    'history',
    `hist-${crypto.randomUUID().slice(0, 8)}`
  );
  const nextStatus: IssueStatus = params.action === 'verify' ? 'Verified' : 'Reopened';
  const nextReopenCount =
    params.action === 'reopen'
      ? (params.issue.reopenCount ?? 0) + 1
      : params.issue.reopenCount ?? 0;

  const issueUpdatePayload: Record<string, unknown> = {
    status: nextStatus,
    citizenVerified: params.action === 'verify',
    verificationDate: serverTimestamp(),
    reopenCount: nextReopenCount,
    updatedAt: serverTimestamp(),
  };

  if (
    typeof params.resolutionRating === 'number' &&
    params.resolutionRating >= 1 &&
    params.resolutionRating <= 5
  ) {
    issueUpdatePayload.resolutionRating = Math.round(params.resolutionRating);
  }
  if (params.resolutionFeedback?.trim()) {
    issueUpdatePayload.resolutionFeedback = params.resolutionFeedback.trim().slice(0, 1000);
  }

  try {
    const batch = writeBatch(db);
    batch.update(issueRef, issueUpdatePayload);
    batch.set(historyRef, {
      issueId: params.issue.id,
      previousStatus: params.issue.status,
      newStatus: nextStatus,
      changedBy: params.actorUid,
      changedByName: params.actorName.slice(0, 120),
      changedByRole: 'citizen',
      remarks:
        params.remarks.trim().slice(0, 1000) ||
        (params.action === 'verify'
          ? 'Citizen confirmed resolution quality and verified closure.'
          : 'Citizen reopened complaint due to incomplete resolution.'),
      createdAt: serverTimestamp(),
    });
    if (
      !params.issue.isDemoSeed &&
      params.issue.assignedAuthorityId &&
      params.issue.assignedAuthorityId !== params.actorUid &&
      !params.issue.assignedAuthorityId.startsWith('demo-')
    ) {
      batch.set(doc(db, 'notifications', `notif-${crypto.randomUUID().slice(0, 10)}`), {
        userId: params.issue.assignedAuthorityId,
        title:
          params.action === 'verify'
            ? `${params.issue.complaintNumber} verified by citizen`
            : `${params.issue.complaintNumber} reopened by citizen`,
        message:
          params.remarks.trim().slice(0, 400) ||
          (params.action === 'verify'
            ? `Citizen confirmed satisfactory completion of "${params.issue.title}".`
            : `Citizen reopened "${params.issue.title}" for follow-up inspection.`),
        notificationType: params.action === 'verify' ? 'verification' : 'status_update',
        category: 'issues',
        issueId: params.issue.id,
        complaintNumber: params.issue.complaintNumber.slice(0, 32),
        destinationRoute: `/issues/${params.issue.id}`,
        isRead: false,
        deliveryStatus: 'in_app',
        createdAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`), {
      userId: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      action: params.action === 'verify' ? 'CITIZEN_VERIFY_ISSUE' : 'CITIZEN_REOPEN_ISSUE',
      entityType: 'issue',
      entityId: params.issue.id,
      details: `${params.issue.complaintNumber}: ${params.issue.status} -> ${nextStatus}`.slice(0, 600),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    void invalidateAnalyticsCacheClient();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `issues/${params.issue.id}`);
  }
}

function mapNotificationDoc(id: string, data: Record<string, unknown>, fallbackUid: string): NotificationItem {
  return {
    id,
    userId: String(data.userId ?? fallbackUid),
    title: String(data.title ?? ''),
    message: String(data.message ?? ''),
    notificationType: (data.notificationType as NotificationItem['notificationType']) ?? 'system',
    category: data.category ? (String(data.category) as NotificationItem['category']) : undefined,
    issueId: data.issueId ? String(data.issueId) : undefined,
    complaintNumber: data.complaintNumber ? String(data.complaintNumber) : undefined,
    departmentId: data.departmentId ? String(data.departmentId) : undefined,
    destinationRoute: data.destinationRoute ? String(data.destinationRoute) : undefined,
    isRead: Boolean(data.isRead),
    readAt: data.readAt ? toIso(data.readAt) : undefined,
    deliveryStatus: data.deliveryStatus ? String(data.deliveryStatus) : undefined,
    createdAt: toIso(data.createdAt),
  };
}

export async function fetchUserNotifications(uid: string): Promise<NotificationItem[]> {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapNotificationDoc(d.id, d.data() as Record<string, unknown>, uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export function subscribeUserNotifications(
  uid: string,
  onData: (items: NotificationItem[]) => void
): Unsubscribe {
  const q = query(
    collection(db, 'notifications'),
    where('userId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapNotificationDoc(d.id, d.data() as Record<string, unknown>, uid)));
    },
    () => {}
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      isRead: true,
      readAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(unreadIds: string[]): Promise<void> {
  if (unreadIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of unreadIds.slice(0, 50)) {
      batch.update(doc(db, 'notifications', id), {
        isRead: true,
        readAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications/batch-read');
  }
}

// --- Admin Management Operations ---

export async function fetchAllUsersForAdmin(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        fullName: String(data.fullName ?? 'User'),
        role: (data.role as UserRole) ?? 'citizen',
        departmentId: data.departmentId ? String(data.departmentId) : undefined,
        profileImage: data.profileImage ? String(data.profileImage) : undefined,
        isActive: Boolean(data.isActive ?? true),
        createdAt: toIso(data.createdAt),
        updatedAt: toIso(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function adminUpdateUserRole(params: {
  targetUser: UserProfile;
  newRole: UserRole;
  departmentId?: string;
  authorityLevel?: AuthorityLevel;
  title?: string;
  actorUid: string;
  actorName: string;
}): Promise<void> {
  const userRef = doc(db, 'users', params.targetUser.uid);
  const adminRef = doc(db, 'admins', params.targetUser.uid);
  const authRef = doc(db, 'authorities', params.targetUser.uid);
  const auditRef = doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`);

  const level: AuthorityLevel = params.authorityLevel ?? 'officer';
  const title = (
    params.title?.trim() || (level === 'department_head' ? 'Department Head' : 'Field Officer')
  ).slice(0, 120);

  if (params.newRole === 'authority') {
    if (!params.departmentId) {
      throw new Error('Select a municipal department before assigning authority role.');
    }
    const deptRef = doc(db, 'departments', params.departmentId);
    const deptSnap = await getDoc(deptRef);
    if (!deptSnap.exists()) {
      const defaultDept = DEFAULT_DEPARTMENTS.find((d) => d.id === params.departmentId);
      if (defaultDept) {
        await setDoc(deptRef, {
          ...defaultDept,
          createdAt: serverTimestamp(),
        });
      }
    }
  }

  try {
    const batch = writeBatch(db);
    const updatePayload: Record<string, unknown> = {
      role: params.newRole,
      updatedAt: serverTimestamp(),
    };
    if (params.newRole === 'authority' && params.departmentId) {
      updatePayload.departmentId = params.departmentId;
    } else {
      updatePayload.departmentId = deleteField();
    }
    batch.update(userRef, updatePayload);

    if (params.newRole === 'admin') {
      batch.set(adminRef, {
        uid: params.targetUser.uid,
        grantedBy: params.actorUid,
        createdAt: serverTimestamp(),
      });
    } else {
      batch.delete(adminRef);
    }

    if (params.newRole === 'authority' && params.departmentId) {
      batch.set(authRef, {
        uid: params.targetUser.uid,
        departmentId: params.departmentId,
        title,
        officerName: (params.targetUser.fullName.trim() || 'Municipal Officer').slice(0, 120),
        authorityLevel: level,
        permissions: AUTHORITY_PERMISSIONS_BY_LEVEL[level],
        isActive: params.targetUser.isActive,
        assignedAt: serverTimestamp(),
      });
    } else {
      batch.delete(authRef);
    }

    batch.set(auditRef, {
      userId: params.actorUid,
      actorName: (params.actorName.trim() || 'Administrator').slice(0, 120),
      action: 'UPDATE_USER_ROLE',
      entityType: 'user',
      entityId: params.targetUser.uid,
      details: `Role changed from ${params.targetUser.role} to ${params.newRole}${
        params.newRole === 'authority' ? ` (${level} in ${params.departmentId})` : ''
      }`.slice(0, 600),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.targetUser.uid}`);
  }
}

export async function adminToggleUserActive(params: {
  targetUser: UserProfile;
  isActive: boolean;
  actorUid: string;
  actorName: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', params.targetUser.uid), {
      isActive: params.isActive,
      updatedAt: serverTimestamp(),
    });
    if (params.targetUser.role === 'authority') {
      batch.update(doc(db, 'authorities', params.targetUser.uid), {
        isActive: params.isActive,
      });
    }
    batch.set(doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`), {
      userId: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      action: params.isActive ? 'ACTIVATE_USER' : 'DEACTIVATE_USER',
      entityType: 'user',
      entityId: params.targetUser.uid,
      details: `${params.targetUser.fullName} set active=${params.isActive}`.slice(0, 600),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${params.targetUser.uid}`);
  }
}

export async function adminCreateDepartment(params: {
  departmentName: string;
  description: string;
  contactEmail: string;
  municipalityType?: Department['municipalityType'];
  stateUt?: string;
  cityTown?: string;
  wardCoverage?: string;
  authorizedCategoryIds?: string[];
  headOfficerId?: string;
  headOfficerName?: string;
  actorUid: string;
  actorName: string;
}): Promise<Department> {
  await validateAdminDepartmentApi({
    action: 'create',
    departmentName: params.departmentName,
    description: params.description,
    contactEmail: params.contactEmail,
  });

  const id = `dept-${crypto.randomUUID().slice(0, 8)}`;
  const ref = doc(db, 'departments', id);
  const auditRef = doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`);

  const payload: Record<string, unknown> = {
    id,
    departmentName: params.departmentName.trim().slice(0, 120),
    description: params.description.trim().slice(0, 500),
    contactEmail: params.contactEmail.trim().slice(0, 254),
    isActive: true,
    createdAt: serverTimestamp(),
  };
  if (params.municipalityType) payload.municipalityType = params.municipalityType;
  if (params.stateUt?.trim()) payload.stateUt = params.stateUt.trim().slice(0, 80);
  if (params.cityTown?.trim()) payload.cityTown = params.cityTown.trim().slice(0, 100);
  if (params.wardCoverage?.trim()) payload.wardCoverage = params.wardCoverage.trim().slice(0, 240);
  if (params.authorizedCategoryIds && params.authorizedCategoryIds.length > 0) {
    payload.authorizedCategoryIds = params.authorizedCategoryIds.slice(0, 20);
  }
  if (params.headOfficerId) {
    payload.headOfficerId = params.headOfficerId.slice(0, 128);
    if (params.headOfficerName) payload.headOfficerName = params.headOfficerName.slice(0, 120);
  }

  try {
    const batch = writeBatch(db);
    batch.set(ref, payload);
    batch.set(auditRef, {
      userId: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      action: 'CREATE_DEPARTMENT',
      entityType: 'department',
      entityId: id,
      details: `Created department ${params.departmentName}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    void invalidateAnalyticsCacheClient();

    return {
      id,
      departmentName: params.departmentName.trim(),
      description: params.description.trim(),
      contactEmail: params.contactEmail.trim(),
      municipalityType: params.municipalityType,
      stateUt: params.stateUt,
      cityTown: params.cityTown,
      wardCoverage: params.wardCoverage,
      isActive: true,
      headOfficerId: params.headOfficerId,
      headOfficerName: params.headOfficerName,
      authorizedCategoryIds: params.authorizedCategoryIds,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `departments/${id}`);
  }
}

export async function adminUpdateDepartment(params: {
  department: Department;
  departmentName: string;
  description: string;
  contactEmail: string;
  municipalityType?: Department['municipalityType'];
  stateUt?: string;
  cityTown?: string;
  wardCoverage?: string;
  isActive: boolean;
  headOfficerId?: string;
  headOfficerName?: string;
  authorizedCategoryIds?: string[];
  actorUid: string;
  actorName: string;
}): Promise<void> {
  await validateAdminDepartmentApi({
    action: 'update',
    departmentId: params.department.id,
    departmentName: params.departmentName,
    description: params.description,
    contactEmail: params.contactEmail,
  });

  const payload: Record<string, unknown> = {
    departmentName: params.departmentName.trim().slice(0, 120),
    description: params.description.trim().slice(0, 500),
    contactEmail: params.contactEmail.trim().slice(0, 254),
    isActive: params.isActive,
    authorizedCategoryIds: (params.authorizedCategoryIds ?? []).slice(0, 20),
  };
  if (params.municipalityType) payload.municipalityType = params.municipalityType;
  if (params.stateUt?.trim()) payload.stateUt = params.stateUt.trim().slice(0, 80);
  if (params.cityTown?.trim()) payload.cityTown = params.cityTown.trim().slice(0, 100);
  if (params.wardCoverage?.trim()) payload.wardCoverage = params.wardCoverage.trim().slice(0, 240);
  if (params.headOfficerId) {
    payload.headOfficerId = params.headOfficerId.slice(0, 128);
    payload.headOfficerName = (params.headOfficerName || '').slice(0, 120);
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'departments', params.department.id), payload);
    batch.set(doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`), {
      userId: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      action: 'UPDATE_DEPARTMENT',
      entityType: 'department',
      entityId: params.department.id,
      details: `Updated ${params.departmentName} (active=${params.isActive})`.slice(0, 600),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    void invalidateAnalyticsCacheClient();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `departments/${params.department.id}`);
  }
}

export async function adminDeleteDepartmentSafe(params: {
  department: Department;
  actorUid: string;
  actorName: string;
}): Promise<void> {
  await validateAdminDepartmentApi({
    action: 'delete',
    departmentId: params.department.id,
  });

  try {
    await deleteDoc(doc(db, 'departments', params.department.id));
    await setDoc(doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`), {
      userId: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      action: 'DELETE_DEPARTMENT',
      entityType: 'department',
      entityId: params.department.id,
      details: `Deleted empty department ${params.department.departmentName}`.slice(0, 600),
      createdAt: serverTimestamp(),
    });
    void invalidateAnalyticsCacheClient();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `departments/${params.department.id}`);
  }
}

export async function adminCreateCategory(params: {
  name: string;
  description: string;
  icon: string;
  subcategories?: string[];
  defaultDepartmentId?: string;
}): Promise<IssueCategory> {
  const id = `cat-${crypto.randomUUID().slice(0, 8)}`;
  const subcategories = params.subcategories
    ?.map((s) => s.trim().slice(0, 100))
    .filter(Boolean)
    .slice(0, 25);
  const payload: Record<string, unknown> = {
    id,
    name: params.name.trim().slice(0, 80),
    description: params.description.trim().slice(0, 300),
    icon: params.icon || 'FileText',
    isActive: true,
  };
  if (subcategories && subcategories.length > 0) {
    payload.subcategories = subcategories;
  }
  if (params.defaultDepartmentId) {
    payload.defaultDepartmentId = params.defaultDepartmentId;
  }

  try {
    await setDoc(doc(db, 'categories', id), payload);
    void invalidateAnalyticsCacheClient();
    return {
      id,
      name: params.name.trim(),
      description: params.description.trim(),
      icon: params.icon || 'FileText',
      subcategories,
      defaultDepartmentId: params.defaultDepartmentId,
      isActive: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `categories/${id}`);
  }
}

export async function adminUpdateCategory(params: {
  category: IssueCategory;
  name: string;
  description: string;
  icon: string;
  subcategories?: string[];
  defaultDepartmentId?: string;
  isActive: boolean;
}): Promise<void> {
  try {
    const subcategories = params.subcategories
      ?.map((s) => s.trim().slice(0, 100))
      .filter(Boolean)
      .slice(0, 25);
    const payload: Record<string, unknown> = {
      name: params.name.trim().slice(0, 80),
      description: params.description.trim().slice(0, 300),
      icon: params.icon || 'FileText',
      isActive: params.isActive,
    };
    if (subcategories) {
      payload.subcategories = subcategories;
    }
    if (params.defaultDepartmentId) {
      payload.defaultDepartmentId = params.defaultDepartmentId;
    }
    await updateDoc(doc(db, 'categories', params.category.id), payload);
    void invalidateAnalyticsCacheClient();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `categories/${params.category.id}`);
  }
}

export async function fetchAuditLogs(): Promise<AuditLogEntry[]> {
  try {
    const q = query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(150));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId ?? ''),
        actorName: String(data.actorName ?? ''),
        action: String(data.action ?? ''),
        entityType: String(data.entityType ?? ''),
        entityId: String(data.entityId ?? ''),
        details: data.details ? String(data.details) : undefined,
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'audit_logs');
  }
}

export async function seedDemonstrationDataToFirestore(params: {
  actorUid: string;
  actorName: string;
}): Promise<number> {
  try {
    const batch = writeBatch(db);
    for (const dept of DEFAULT_DEPARTMENTS) {
      batch.set(doc(db, 'departments', dept.id), {
        ...dept,
        createdAt: serverTimestamp(),
      });
    }
    for (const cat of DEFAULT_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), cat);
    }
    for (const issue of DEMONSTRATION_ISSUES) {
      const issuePayload: Record<string, unknown> = {
        id: issue.id,
        complaintNumber: issue.complaintNumber,
        title: issue.title,
        description: issue.description,
        categoryId: issue.categoryId,
        categoryName: issue.categoryName,
        citizenId: issue.citizenId,
        citizenName: issue.citizenName,
        latitude: issue.latitude,
        longitude: issue.longitude,
        locationAddress: issue.locationAddress,
        areaWard: issue.areaWard,
        country: issue.country || 'India',
        priority: issue.priority,
        status: issue.status,
        supportCount: issue.supportCount,
        imageUrls: issue.imageUrls,
        citizenVerified: issue.citizenVerified,
        isDemoSeed: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (issue.subcategory) issuePayload.subcategory = issue.subcategory;
      if (issue.stateUt) issuePayload.stateUt = issue.stateUt;
      if (issue.district) issuePayload.district = issue.district;
      if (issue.cityTown) issuePayload.cityTown = issue.cityTown;
      if (issue.municipalityType) issuePayload.municipalityType = issue.municipalityType;
      if (issue.pinCode) issuePayload.pinCode = issue.pinCode;
      if (issue.landmark) issuePayload.landmark = issue.landmark;
      if (issue.assignedDepartmentId) issuePayload.assignedDepartmentId = issue.assignedDepartmentId;
      if (issue.assignedDepartmentName) issuePayload.assignedDepartmentName = issue.assignedDepartmentName;
      if (issue.assignedAuthorityId) issuePayload.assignedAuthorityId = issue.assignedAuthorityId;
      if (issue.officialRemarks) issuePayload.officialRemarks = issue.officialRemarks;
      if (issue.beforeImageUrl) issuePayload.beforeImageUrl = issue.beforeImageUrl;
      if (issue.afterImageUrl) issuePayload.afterImageUrl = issue.afterImageUrl;
      if (issue.resolutionDescription) issuePayload.resolutionDescription = issue.resolutionDescription;
      if (issue.resolvedBy) issuePayload.resolvedBy = issue.resolvedBy;
      if (issue.resolvedAt) issuePayload.resolvedAt = serverTimestamp();
      if (issue.verificationDate) issuePayload.verificationDate = serverTimestamp();

      // Admin seeding sets initial seeded records cleanly (with supportCount=0 on create or set directly)
      issuePayload.supportCount = 0;
      issuePayload.citizenVerified = false;
      batch.set(doc(db, 'issues', issue.id), issuePayload);
    }

    batch.set(doc(db, 'audit_logs', `log-seed-${Date.now()}`), {
      userId: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      action: 'SEED_DEMONSTRATION_DATA',
      entityType: 'system',
      entityId: 'civictrack-seed',
      details: `Seeded ${DEFAULT_DEPARTMENTS.length} departments, ${DEFAULT_CATEGORIES.length} categories, and ${DEMONSTRATION_ISSUES.length} demo issues.`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    void invalidateAnalyticsCacheClient();
    return DEMONSTRATION_ISSUES.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed');
  }
}

// --- Phase 6 AI Persistence, Async Retry & Authority Human Review ---

export async function runAndPersistIssueAiEnrichment(params: {
  issue: CivicIssue;
  categories: IssueCategory[];
  existingIssues: CivicIssue[];
}): Promise<{ status: AiAnalysisStatus; analysis?: AiTriageAnalysis; error?: string }> {
  if (params.issue.isDemoSeed) {
    return { status: 'skipped' };
  }
  const issueRef = doc(db, 'issues', params.issue.id);

  try {
    await updateDoc(issueRef, {
      aiAnalysisStatus: 'processing',
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking status marker
  }

  try {
    const analysis = await aiAnalyzeIssue({
      title: params.issue.title,
      description: params.issue.description,
      locationAddress: params.issue.locationAddress,
      latitude: params.issue.latitude,
      longitude: params.issue.longitude,
      selectedCategoryId: params.issue.categoryId,
      categories: params.categories,
      existingIssues: params.existingIssues.filter((i) => i.id !== params.issue.id),
    });

    const batch = writeBatch(db);
    batch.update(issueRef, {
      aiAnalysisStatus: 'completed',
      aiRecommendedCategory: analysis.suggestedCategoryName.slice(0, 80),
      aiRecommendedPriority: analysis.recommendedPriority,
      aiConfidence: Number(Math.max(0, Math.min(1, analysis.categoryConfidence ?? 0.75)).toFixed(2)),
      aiSummary: analysis.summaryAnalysis.slice(0, 1500),
      aiExplainabilitySummary: `${analysis.summaryAnalysis} (AI suggested ${analysis.suggestedCategoryName}, ${analysis.recommendedPriority} priority)`.slice(
        0,
        1500
      ),
      updatedAt: serverTimestamp(),
    });

    const analysisId = `aia-${crypto.randomUUID().slice(0, 10)}`;
    batch.set(doc(db, 'ai_analyses', analysisId), {
      id: analysisId,
      issueId: params.issue.id,
      citizenId: params.issue.citizenId,
      analysisType: 'triage',
      modelName: (analysis.modelName || 'gemini-4-hydrogen').slice(0, 80),
      inputReference: params.issue.complaintNumber,
      resultSummary: analysis.summaryAnalysis.slice(0, 2000),
      recommendedCategory: analysis.suggestedCategoryName.slice(0, 80),
      confidence: Number(Math.max(0, Math.min(1, analysis.categoryConfidence ?? 0.75)).toFixed(2)),
      reviewStatus: 'pending_review',
      createdAt: serverTimestamp(),
    });

    const recId = `aip-${crypto.randomUUID().slice(0, 10)}`;
    batch.set(doc(db, 'ai_priority_recommendations', recId), {
      id: recId,
      issueId: params.issue.id,
      citizenId: params.issue.citizenId,
      recommendedPriority: analysis.recommendedPriority,
      explanation: analysis.severityRationale.slice(0, 1000),
      recommendedAction: (analysis.suggestedActions[0] || 'Inspect field hazard').slice(0, 500),
      confidence: Number(Math.max(0, Math.min(1, analysis.priorityConfidence ?? 0.75)).toFixed(2)),
      requiresHumanReview: Boolean(analysis.requiresManualReview),
      createdAt: serverTimestamp(),
    });

    for (const dup of analysis.potentialDuplicates.slice(0, 3)) {
      const dupId = `aid-${crypto.randomUUID().slice(0, 10)}`;
      batch.set(doc(db, 'duplicate_candidates', dupId), {
        id: dupId,
        sourceIssueId: params.issue.id,
        citizenId: params.issue.citizenId,
        candidateIssueId: dup.id,
        candidateComplaintNumber: dup.complaintNumber.slice(0, 32),
        similarityScore: Number(Math.max(0, Math.min(1, dup.similarityScore)).toFixed(2)),
        geographicDistanceMeters: Math.max(0, Math.round(dup.geographicDistanceMeters ?? 0)),
        explanation: dup.similarityReason.slice(0, 600),
        reviewStatus: 'pending_review',
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { status: 'completed', analysis };
  } catch (error) {
    try {
      await updateDoc(issueRef, {
        aiAnalysisStatus: 'failed',
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Ignore secondary failure
    }
    return {
      status: 'failed',
      error: error instanceof Error ? error.message : 'AI enrichment failed.',
    };
  }
}

export async function fetchAiConsoleCollections(): Promise<{
  analyses: AiAnalysisRecord[];
  duplicates: DuplicateCandidateRecord[];
  priorityRecommendations: AiPriorityRecommendationRecord[];
  recurringInsights: RecurringIssueInsightRecord[];
}> {
  try {
    const [aSnap, dSnap, pSnap, rSnap] = await Promise.all([
      getDocs(query(collection(db, 'ai_analyses'), orderBy('createdAt', 'desc'), limit(60))),
      getDocs(query(collection(db, 'duplicate_candidates'), orderBy('createdAt', 'desc'), limit(60))),
      getDocs(
        query(collection(db, 'ai_priority_recommendations'), orderBy('createdAt', 'desc'), limit(60))
      ),
      getDocs(
        query(collection(db, 'recurring_issue_insights'), orderBy('generatedAt', 'desc'), limit(40))
      ),
    ]);

    return {
      analyses: aSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          issueId: String(data.issueId ?? ''),
          citizenId: String(data.citizenId ?? ''),
          analysisType: (data.analysisType as AiAnalysisRecord['analysisType']) ?? 'triage',
          modelName: String(data.modelName ?? 'gemini-4-hydrogen'),
          inputReference: String(data.inputReference ?? ''),
          resultSummary: String(data.resultSummary ?? ''),
          recommendedCategory: data.recommendedCategory ? String(data.recommendedCategory) : undefined,
          confidence: Number(data.confidence ?? 0),
          reviewStatus: (data.reviewStatus as AiAnalysisRecord['reviewStatus']) ?? 'pending_review',
          reviewedBy: data.reviewedBy ? String(data.reviewedBy) : undefined,
          overrideReason: data.overrideReason ? String(data.overrideReason) : undefined,
          createdAt: toIso(data.createdAt),
        };
      }),
      duplicates: dSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          sourceIssueId: String(data.sourceIssueId ?? ''),
          citizenId: String(data.citizenId ?? ''),
          candidateIssueId: String(data.candidateIssueId ?? ''),
          candidateComplaintNumber: String(data.candidateComplaintNumber ?? ''),
          similarityScore: Number(data.similarityScore ?? 0),
          geographicDistanceMeters: Number(data.geographicDistanceMeters ?? 0),
          explanation: String(data.explanation ?? ''),
          reviewStatus:
            (data.reviewStatus as DuplicateCandidateRecord['reviewStatus']) ?? 'pending_review',
          reviewedBy: data.reviewedBy ? String(data.reviewedBy) : undefined,
          createdAt: toIso(data.createdAt),
        };
      }),
      priorityRecommendations: pSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          issueId: String(data.issueId ?? ''),
          citizenId: String(data.citizenId ?? ''),
          recommendedPriority: (data.recommendedPriority as IssuePriority) ?? 'Medium',
          explanation: String(data.explanation ?? ''),
          recommendedAction: data.recommendedAction ? String(data.recommendedAction) : undefined,
          confidence: Number(data.confidence ?? 0),
          requiresHumanReview: Boolean(data.requiresHumanReview),
          reviewedBy: data.reviewedBy ? String(data.reviewedBy) : undefined,
          finalPriority: data.finalPriority ? (data.finalPriority as IssuePriority) : undefined,
          overrideReason: data.overrideReason ? String(data.overrideReason) : undefined,
          createdAt: toIso(data.createdAt),
        };
      }),
      recurringInsights: rSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          areaReference: String(data.areaReference ?? ''),
          category: String(data.category ?? ''),
          observation: String(data.observation ?? ''),
          supportingIssueIds: Array.isArray(data.supportingIssueIds)
            ? data.supportingIssueIds.map(String)
            : [],
          confidence: Number(data.confidence ?? 0),
          dataPeriod: String(data.dataPeriod ?? ''),
          reviewStatus:
            (data.reviewStatus as RecurringIssueInsightRecord['reviewStatus']) ?? 'pending_review',
          reviewedBy: data.reviewedBy ? String(data.reviewedBy) : undefined,
          generatedAt: toIso(data.generatedAt),
        };
      }),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'ai_analyses');
  }
}

export async function authorityReviewPriorityRec(params: {
  rec: AiPriorityRecommendationRecord;
  finalPriority: IssuePriority;
  overrideReason: string;
  actorUid: string;
  actorName: string;
  applyToIssue: boolean;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'ai_priority_recommendations', params.rec.id), {
      reviewedBy: params.actorUid,
      finalPriority: params.finalPriority,
      overrideReason: params.overrideReason.trim().slice(0, 600) || 'Authority reviewed AI recommendation.',
    });

    if (params.applyToIssue) {
      batch.update(doc(db, 'issues', params.rec.issueId), {
        priority: params.finalPriority,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`), {
      userId: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      action: 'REVIEW_AI_PRIORITY',
      entityType: 'ai_priority_recommendation',
      entityId: params.rec.id,
      details: `AI ${params.rec.recommendedPriority} -> Official ${params.finalPriority}: ${params.overrideReason.slice(
        0,
        120
      )}`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `ai_priority_recommendations/${params.rec.id}`
    );
  }
}

export async function authorityReviewDuplicateCandidate(params: {
  candidateId: string;
  reviewStatus: 'confirmed_duplicate' | 'dismissed';
  actorUid: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'duplicate_candidates', params.candidateId), {
      reviewStatus: params.reviewStatus,
      reviewedBy: params.actorUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `duplicate_candidates/${params.candidateId}`);
  }
}

export async function authoritySaveRecurringInsight(params: {
  areaReference: string;
  category: string;
  observation: string;
  supportingIssueIds: string[];
  confidence: number;
  dataPeriod: string;
}): Promise<RecurringIssueInsightRecord> {
  const id = `rii-${crypto.randomUUID().slice(0, 10)}`;
  try {
    await setDoc(doc(db, 'recurring_issue_insights', id), {
      id,
      areaReference: params.areaReference.slice(0, 120),
      category: params.category.slice(0, 80),
      observation: params.observation.slice(0, 1500),
      supportingIssueIds: params.supportingIssueIds.slice(0, 20),
      confidence: Number(Math.max(0, Math.min(1, params.confidence)).toFixed(2)),
      dataPeriod: params.dataPeriod.slice(0, 80),
      reviewStatus: 'pending_review',
      generatedAt: serverTimestamp(),
    });
    return {
      id,
      areaReference: params.areaReference,
      category: params.category,
      observation: params.observation,
      supportingIssueIds: params.supportingIssueIds,
      confidence: params.confidence,
      dataPeriod: params.dataPeriod,
      reviewStatus: 'pending_review',
      generatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `recurring_issue_insights/${id}`);
  }
}

export async function authorityUpdateRecurringInsightStatus(params: {
  insightId: string;
  reviewStatus: 'acknowledged' | 'action_scheduled' | 'dismissed';
  actorUid: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'recurring_issue_insights', params.insightId), {
      reviewStatus: params.reviewStatus,
      reviewedBy: params.actorUid,
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `recurring_issue_insights/${params.insightId}`
    );
  }
}

// --- Phase 7: Authority Operational Workflows & Platform Settings ---

function mapAuthorityDoc(id: string, data: Record<string, unknown>): AuthorityMember {
  const level: AuthorityLevel =
    data.authorityLevel === 'officer' || data.authorityLevel === 'department_head'
      ? data.authorityLevel
      : 'department_head';
  return {
    uid: String(data.uid ?? id),
    departmentId: String(data.departmentId ?? ''),
    title: String(data.title ?? 'Municipal Officer'),
    officerName: data.officerName ? String(data.officerName) : undefined,
    authorityLevel: level,
    permissions: Array.isArray(data.permissions)
      ? data.permissions.map(String)
      : AUTHORITY_PERMISSIONS_BY_LEVEL[level],
    isActive: data.isActive !== undefined ? Boolean(data.isActive) : true,
    assignedAt: toIso(data.assignedAt),
  };
}

export async function fetchAuthorityMembership(uid: string): Promise<AuthorityMember | null> {
  try {
    const snap = await getDoc(doc(db, 'authorities', uid));
    if (!snap.exists()) return null;
    return mapAuthorityDoc(snap.id, snap.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

export async function fetchDepartmentOfficers(departmentId: string): Promise<AuthorityMember[]> {
  try {
    const q = query(
      collection(db, 'authorities'),
      where('departmentId', '==', departmentId),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapAuthorityDoc(d.id, d.data() as Record<string, unknown>))
      .filter((m) => m.isActive);
  } catch {
    return [];
  }
}

export async function fetchAllAuthorities(): Promise<AuthorityMember[]> {
  try {
    const snap = await getDocs(query(collection(db, 'authorities'), limit(120)));
    return snap.docs.map((d) => mapAuthorityDoc(d.id, d.data() as Record<string, unknown>));
  } catch {
    return [];
  }
}

export async function assignIssueToOfficer(params: {
  issue: CivicIssue;
  department: Department;
  officer: AuthorityMember;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  inspectionDeadline?: string;
  assignmentNote?: string;
  settings?: PlatformSettings;
}): Promise<void> {
  if (!params.issue.isDemoSeed) {
    await validateIssueAssignmentApi({
      issueId: params.issue.id,
      departmentId: params.department.id,
      officerUid: params.officer.uid,
      inspectionDeadline: params.inspectionDeadline,
      assignmentNote: params.assignmentNote,
    });
  }

  const assignmentId = `asg-${crypto.randomUUID().slice(0, 10)}`;
  const officerName = params.officer.officerName || params.officer.title || 'Field Officer';
  const issueRef = doc(db, 'issues', params.issue.id);

  try {
    const batch = writeBatch(db);
    const issueUpdate: Record<string, unknown> = {
      status: 'Assigned',
      assignedDepartmentId: params.department.id,
      assignedDepartmentName: params.department.departmentName.slice(0, 120),
      assignedAuthorityId: params.officer.uid,
      assignedOfficerName: officerName.slice(0, 120),
      updatedAt: serverTimestamp(),
    };
    if (params.inspectionDeadline) {
      issueUpdate.inspectionDeadline = params.inspectionDeadline.slice(0, 64);
    }
    batch.update(issueRef, issueUpdate);

    const asgPayload: Record<string, unknown> = {
      id: assignmentId,
      issueId: params.issue.id,
      departmentId: params.department.id,
      departmentName: params.department.departmentName.slice(0, 120),
      assignedOfficerId: params.officer.uid,
      assignedOfficerName: officerName.slice(0, 120),
      assignedByUid: params.actorUid,
      assignedByName: params.actorName.slice(0, 120),
      status: 'active',
      assignedAt: serverTimestamp(),
    };
    if (params.inspectionDeadline) {
      asgPayload.inspectionDeadline = params.inspectionDeadline.slice(0, 64);
    }
    if (params.assignmentNote?.trim()) {
      asgPayload.assignmentNote = params.assignmentNote.trim().slice(0, 800);
    }
    batch.set(doc(db, 'issue_assignments', assignmentId), asgPayload);

    if (params.assignmentNote?.trim()) {
      const noteId = `note-${crypto.randomUUID().slice(0, 10)}`;
      batch.set(doc(db, 'internal_notes', noteId), {
        id: noteId,
        issueId: params.issue.id,
        departmentId: params.department.id,
        authorUid: params.actorUid,
        authorName: params.actorName.slice(0, 120),
        authorRole: params.actorRole === 'admin' ? 'admin' : 'authority',
        note: params.assignmentNote.trim().slice(0, 1500),
        noteType: 'assignment',
        createdAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'issues', params.issue.id, 'history', `hist-${crypto.randomUUID().slice(0, 8)}`), {
      issueId: params.issue.id,
      previousStatus: params.issue.status,
      newStatus: 'Assigned',
      changedBy: params.actorUid,
      changedByName: params.actorName.slice(0, 120),
      changedByRole: params.actorRole,
      remarks: `Assigned to ${officerName} (${params.department.departmentName}).${
        params.inspectionDeadline
          ? ` Inspection target: ${formatIstDate(params.inspectionDeadline)}.`
          : ''
      }`.slice(0, 1000),
      createdAt: serverTimestamp(),
    });

    if (params.settings?.notifyOnAssignment !== false) {
      batch.set(doc(db, 'notifications', `notif-${crypto.randomUUID().slice(0, 10)}`), {
        userId: params.officer.uid,
        title: `Assigned: ${params.issue.complaintNumber}`,
        message: `You were assigned "${params.issue.title}" in ${params.issue.areaWard}.`.slice(0, 600),
        notificationType: 'assignment',
        issueId: params.issue.id,
        isRead: false,
        createdAt: serverTimestamp(),
      });
      if (!params.issue.isDemoSeed && params.issue.citizenId) {
        batch.set(doc(db, 'notifications', `notif-${crypto.randomUUID().slice(0, 10)}`), {
          userId: params.issue.citizenId,
          title: `${params.issue.complaintNumber} assigned to field officer`,
          message: `${params.department.departmentName} assigned an officer to inspect your report.`.slice(
            0,
            600
          ),
          notificationType: 'assignment',
          issueId: params.issue.id,
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }
    }

    batch.set(doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`), {
      userId: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      action: 'ASSIGN_ISSUE_OFFICER',
      entityType: 'issue',
      entityId: params.issue.id,
      details: `${params.issue.complaintNumber} -> ${officerName} (${params.department.id})`.slice(0, 600),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    void invalidateAnalyticsCacheClient();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `issue_assignments/${assignmentId}`);
  }
}

export async function fetchIssueAssignments(params: {
  issueId: string;
  actorRole: UserRole;
  actorDepartmentId?: string;
}): Promise<IssueAssignmentRecord[]> {
  if (params.issueId.startsWith('demo-')) return [];
  try {
    const constraints =
      params.actorRole === 'authority' && params.actorDepartmentId
        ? [
            where('departmentId', '==', params.actorDepartmentId),
            where('issueId', '==', params.issueId),
            limit(30),
          ]
        : [where('issueId', '==', params.issueId), limit(30)];

    const snap = await getDocs(query(collection(db, 'issue_assignments'), ...constraints));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          issueId: String(data.issueId ?? params.issueId),
          departmentId: String(data.departmentId ?? ''),
          departmentName: String(data.departmentName ?? ''),
          assignedOfficerId: String(data.assignedOfficerId ?? ''),
          assignedOfficerName: String(data.assignedOfficerName ?? ''),
          assignedByUid: String(data.assignedByUid ?? ''),
          assignedByName: String(data.assignedByName ?? ''),
          inspectionDeadline: data.inspectionDeadline ? String(data.inspectionDeadline) : undefined,
          assignmentNote: data.assignmentNote ? String(data.assignmentNote) : undefined,
          status: (data.status as IssueAssignmentRecord['status']) ?? 'active',
          assignedAt: toIso(data.assignedAt),
        };
      })
      .sort((a, b) => Date.parse(b.assignedAt) - Date.parse(a.assignedAt));
  } catch {
    return [];
  }
}

export async function scheduleInspection(params: {
  issue: CivicIssue;
  departmentId: string;
  officerId: string;
  officerName: string;
  scheduledAt: string;
  locationObservations?: string;
  actorUid: string;
  actorName: string;
}): Promise<InspectionRecord> {
  if (!params.issue.isDemoSeed) {
    await validateInspectionApi({
      issueId: params.issue.id,
      mode: 'schedule',
      scheduledAt: params.scheduledAt,
      locationObservations: params.locationObservations,
    });
  }

  const id = `insp-${crypto.randomUUID().slice(0, 10)}`;
  const payload: Record<string, unknown> = {
    id,
    issueId: params.issue.id,
    departmentId: params.departmentId,
    officerId: params.officerId,
    officerName: params.officerName.slice(0, 120),
    scheduledAt: params.scheduledAt.slice(0, 64),
    status: 'scheduled',
    evidenceUrls: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.locationObservations?.trim()) {
    payload.locationObservations = params.locationObservations.trim().slice(0, 600);
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'inspections', id), payload);
    batch.update(doc(db, 'issues', params.issue.id), {
      inspectionDeadline: params.scheduledAt.slice(0, 64),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`), {
      userId: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      action: 'SCHEDULE_INSPECTION',
      entityType: 'inspection',
      entityId: id,
      details: `Scheduled inspection for ${params.issue.complaintNumber} on ${params.scheduledAt}`.slice(0, 600),
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      id,
      issueId: params.issue.id,
      departmentId: params.departmentId,
      officerId: params.officerId,
      officerName: params.officerName,
      scheduledAt: params.scheduledAt,
      status: 'scheduled',
      locationObservations: params.locationObservations,
      evidenceUrls: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `inspections/${id}`);
  }
}

export async function completeInspection(params: {
  issue: CivicIssue;
  inspection?: InspectionRecord;
  departmentId: string;
  officerId: string;
  officerName: string;
  findings: string;
  locationObservations?: string;
  recommendedNextAction?: string;
  evidenceUrls: string[];
  actorUid: string;
  actorName: string;
}): Promise<void> {
  if (!params.issue.isDemoSeed) {
    await validateInspectionApi({
      issueId: params.issue.id,
      mode: 'complete',
      scheduledAt: params.inspection?.scheduledAt || new Date().toISOString(),
      findings: params.findings,
      locationObservations: params.locationObservations,
      recommendedNextAction: params.recommendedNextAction,
      evidenceUrls: params.evidenceUrls,
    });
  }

  const nowIso = new Date().toISOString();
  try {
    const batch = writeBatch(db);
    if (params.inspection) {
      const inspUpdate: Record<string, unknown> = {
        status: 'completed',
        findings: params.findings.trim().slice(0, 2000),
        evidenceUrls: filterSafeMediaUrls(params.evidenceUrls, 5),
        completedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (params.locationObservations?.trim()) {
        inspUpdate.locationObservations = params.locationObservations.trim().slice(0, 600);
      }
      if (params.recommendedNextAction?.trim()) {
        inspUpdate.recommendedNextAction = params.recommendedNextAction.trim().slice(0, 500);
      }
      batch.update(doc(db, 'inspections', params.inspection.id), inspUpdate);
    } else {
      const id = `insp-${crypto.randomUUID().slice(0, 10)}`;
      const inspPayload: Record<string, unknown> = {
        id,
        issueId: params.issue.id,
        departmentId: params.departmentId,
        officerId: params.officerId,
        officerName: params.officerName.slice(0, 120),
        scheduledAt: nowIso,
        completedAt: serverTimestamp(),
        status: 'completed',
        findings: params.findings.trim().slice(0, 2000),
        evidenceUrls: filterSafeMediaUrls(params.evidenceUrls, 5),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (params.locationObservations?.trim()) {
        inspPayload.locationObservations = params.locationObservations.trim().slice(0, 600);
      }
      if (params.recommendedNextAction?.trim()) {
        inspPayload.recommendedNextAction = params.recommendedNextAction.trim().slice(0, 500);
      }
      batch.set(doc(db, 'inspections', id), inspPayload);
    }

    // Inspections record technical evidence only — they never auto-mark an issue Resolved.
    const noteId = `note-${crypto.randomUUID().slice(0, 10)}`;
    batch.set(doc(db, 'internal_notes', noteId), {
      id: noteId,
      issueId: params.issue.id,
      departmentId: params.departmentId,
      authorUid: params.actorUid,
      authorName: params.actorName.slice(0, 120),
      authorRole: 'authority',
      note: `Inspection findings: ${params.findings.trim()}${
        params.recommendedNextAction ? ` | Next: ${params.recommendedNextAction.trim()}` : ''
      }`.slice(0, 1500),
      noteType: 'inspection',
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`), {
      userId: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      action: 'RECORD_FIELD_INSPECTION',
      entityType: 'issue',
      entityId: params.issue.id,
      details: `Inspection completed for ${params.issue.complaintNumber} (status preserved: ${params.issue.status})`.slice(
        0,
        600
      ),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `inspections/${params.issue.id}`);
  }
}

function mapInspectionDoc(id: string, data: Record<string, unknown>): InspectionRecord {
  return {
    id,
    issueId: String(data.issueId ?? ''),
    departmentId: String(data.departmentId ?? ''),
    officerId: String(data.officerId ?? ''),
    officerName: String(data.officerName ?? ''),
    scheduledAt: String(data.scheduledAt ?? ''),
    completedAt: data.completedAt ? toIso(data.completedAt) : undefined,
    status: (data.status as InspectionRecord['status']) ?? 'scheduled',
    findings: data.findings ? String(data.findings) : undefined,
    locationObservations: data.locationObservations ? String(data.locationObservations) : undefined,
    recommendedNextAction: data.recommendedNextAction
      ? String(data.recommendedNextAction)
      : undefined,
    evidenceUrls: Array.isArray(data.evidenceUrls) ? data.evidenceUrls.map(String) : [],
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export async function fetchDepartmentInspections(params: {
  actorRole: UserRole;
  actorDepartmentId?: string;
}): Promise<InspectionRecord[]> {
  try {
    const constraints =
      params.actorRole === 'authority' && params.actorDepartmentId
        ? [where('departmentId', '==', params.actorDepartmentId), limit(80)]
        : [limit(80)];
    const snap = await getDocs(query(collection(db, 'inspections'), ...constraints));
    return snap.docs
      .map((d) => mapInspectionDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export async function fetchIssueInspections(params: {
  issueId: string;
  actorRole: UserRole;
  actorDepartmentId?: string;
}): Promise<InspectionRecord[]> {
  if (params.issueId.startsWith('demo-')) return [];
  try {
    const constraints =
      params.actorRole === 'authority' && params.actorDepartmentId
        ? [
            where('departmentId', '==', params.actorDepartmentId),
            where('issueId', '==', params.issueId),
            limit(30),
          ]
        : [where('issueId', '==', params.issueId), limit(30)];
    const snap = await getDocs(query(collection(db, 'inspections'), ...constraints));
    return snap.docs
      .map((d) => mapInspectionDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export async function addInternalNote(params: {
  issue: CivicIssue;
  departmentId: string;
  authorUid: string;
  authorName: string;
  authorRole: 'authority' | 'admin';
  note: string;
  noteType: 'assignment' | 'inspection' | 'escalation' | 'general';
}): Promise<InternalNoteRecord> {
  if (!params.issue.isDemoSeed) {
    await validateInternalNoteApi({
      issueId: params.issue.id,
      note: params.note,
      noteType: params.noteType,
    });
  }

  const id = `note-${crypto.randomUUID().slice(0, 10)}`;
  try {
    await setDoc(doc(db, 'internal_notes', id), {
      id,
      issueId: params.issue.id,
      departmentId: params.departmentId,
      authorUid: params.authorUid,
      authorName: params.authorName.slice(0, 120),
      authorRole: params.authorRole,
      note: params.note.trim().slice(0, 1500),
      noteType: params.noteType,
      createdAt: serverTimestamp(),
    });
    return {
      id,
      issueId: params.issue.id,
      departmentId: params.departmentId,
      authorUid: params.authorUid,
      authorName: params.authorName,
      authorRole: params.authorRole,
      note: params.note.trim(),
      noteType: params.noteType,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `internal_notes/${id}`);
  }
}

export async function fetchIssueInternalNotes(params: {
  issueId: string;
  actorRole: UserRole;
  actorDepartmentId?: string;
}): Promise<InternalNoteRecord[]> {
  if (params.issueId.startsWith('demo-')) return [];
  try {
    const constraints =
      params.actorRole === 'authority' && params.actorDepartmentId
        ? [
            where('departmentId', '==', params.actorDepartmentId),
            where('issueId', '==', params.issueId),
            limit(50),
          ]
        : [where('issueId', '==', params.issueId), limit(50)];
    const snap = await getDocs(query(collection(db, 'internal_notes'), ...constraints));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          issueId: String(data.issueId ?? params.issueId),
          departmentId: String(data.departmentId ?? ''),
          authorUid: String(data.authorUid ?? ''),
          authorName: String(data.authorName ?? ''),
          authorRole: (data.authorRole as 'authority' | 'admin') ?? 'authority',
          note: String(data.note ?? ''),
          noteType: (data.noteType as InternalNoteRecord['noteType']) ?? 'general',
          createdAt: toIso(data.createdAt),
        };
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export async function triggerEscalation(params: {
  issue: CivicIssue;
  departmentId: string;
  level: 1 | 2 | 3;
  reason: string;
  triggerType: EscalationTriggerType;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  notifyHeadUid?: string;
}): Promise<EscalationRecord> {
  if (!params.issue.isDemoSeed) {
    await validateEscalationApi({
      issueId: params.issue.id,
      level: params.level,
      reason: params.reason,
      triggerType: params.triggerType,
    });
  }

  const id = `esc-${crypto.randomUUID().slice(0, 10)}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'escalations', id), {
      id,
      issueId: params.issue.id,
      complaintNumber: params.issue.complaintNumber.slice(0, 32),
      departmentId: params.departmentId,
      level: params.level,
      reason: params.reason.trim().slice(0, 600),
      triggerType: params.triggerType,
      triggeredByUid: params.actorUid,
      triggeredByName: params.actorName.slice(0, 120),
      status: 'open',
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'issues', params.issue.id), {
      escalated: true,
      escalationLevel: params.level,
      updatedAt: serverTimestamp(),
    });
    if (params.notifyHeadUid) {
      batch.set(doc(db, 'notifications', `notif-${crypto.randomUUID().slice(0, 10)}`), {
        userId: params.notifyHeadUid,
        title: `Escalation Level ${params.level}: ${params.issue.complaintNumber}`,
        message: params.reason.trim().slice(0, 600),
        notificationType: 'escalation',
        issueId: params.issue.id,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`), {
      userId: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      action: 'ESCALATE_ISSUE',
      entityType: 'escalation',
      entityId: id,
      details: `${params.issue.complaintNumber} escalated to Level ${params.level} (${params.triggerType}): ${params.reason.slice(
        0,
        240
      )}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    void invalidateAnalyticsCacheClient();

    return {
      id,
      issueId: params.issue.id,
      complaintNumber: params.issue.complaintNumber,
      departmentId: params.departmentId,
      level: params.level,
      reason: params.reason.trim(),
      triggerType: params.triggerType,
      triggeredByUid: params.actorUid,
      triggeredByName: params.actorName,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `escalations/${id}`);
  }
}

export async function updateEscalationStatus(params: {
  escalation: EscalationRecord;
  status: 'acknowledged' | 'resolved';
  actorUid: string;
  actorName: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    const updateData: Record<string, unknown> = {
      status: params.status,
      acknowledgedBy: params.actorUid,
    };
    if (params.status === 'resolved') {
      updateData.resolvedAt = serverTimestamp();
      batch.update(doc(db, 'issues', params.escalation.issueId), {
        escalated: false,
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, 'escalations', params.escalation.id), updateData);
    batch.set(doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`), {
      userId: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      action:
        params.status === 'resolved' ? 'RESOLVE_ESCALATION' : 'ACKNOWLEDGE_ESCALATION',
      entityType: 'escalation',
      entityId: params.escalation.id,
      details: `${params.escalation.complaintNumber} escalation marked ${params.status}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    void invalidateAnalyticsCacheClient();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `escalations/${params.escalation.id}`);
  }
}

export async function fetchEscalations(params: {
  actorRole: UserRole;
  actorDepartmentId?: string;
}): Promise<EscalationRecord[]> {
  try {
    const constraints =
      params.actorRole === 'authority' && params.actorDepartmentId
        ? [where('departmentId', '==', params.actorDepartmentId), limit(80)]
        : [limit(80)];
    const snap = await getDocs(query(collection(db, 'escalations'), ...constraints));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          issueId: String(data.issueId ?? ''),
          complaintNumber: String(data.complaintNumber ?? ''),
          departmentId: String(data.departmentId ?? ''),
          level: (Number(data.level ?? 1) as 1 | 2 | 3) || 1,
          reason: String(data.reason ?? ''),
          triggerType: (data.triggerType as EscalationTriggerType) ?? 'manual',
          triggeredByUid: String(data.triggeredByUid ?? ''),
          triggeredByName: String(data.triggeredByName ?? ''),
          status: (data.status as EscalationRecord['status']) ?? 'open',
          acknowledgedBy: data.acknowledgedBy ? String(data.acknowledgedBy) : undefined,
          resolvedAt: data.resolvedAt ? toIso(data.resolvedAt) : undefined,
          createdAt: toIso(data.createdAt),
        };
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export async function fetchPlatformSettings(): Promise<PlatformSettings> {
  try {
    const snap = await getDoc(doc(db, 'platform_settings', 'global'));
    if (!snap.exists()) return DEFAULT_PLATFORM_SETTINGS;
    const data = snap.data();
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
        data.autoEscalateCriticalAfterHours ??
          DEFAULT_PLATFORM_SETTINGS.autoEscalateCriticalAfterHours
      ),
      notifyOnAssignment: Boolean(
        data.notifyOnAssignment ?? DEFAULT_PLATFORM_SETTINGS.notifyOnAssignment
      ),
      notifyOnEscalation: Boolean(
        data.notifyOnEscalation ?? DEFAULT_PLATFORM_SETTINGS.notifyOnEscalation
      ),
      notifyOnResolution: Boolean(
        data.notifyOnResolution ?? DEFAULT_PLATFORM_SETTINGS.notifyOnResolution
      ),
      notifyOnReopen: Boolean(data.notifyOnReopen ?? DEFAULT_PLATFORM_SETTINGS.notifyOnReopen),
      workingHoursPolicy:
        data.workingHoursPolicy === 'working_hours_ist'
          ? 'working_hours_ist'
          : ('24x7_calendar' as WorkingHoursPolicy),
      categorySlaOverrides: Array.isArray(data.categorySlaOverrides)
        ? (data.categorySlaOverrides as CategorySlaOverride[])
        : [],
      updatedBy: String(data.updatedBy ?? 'system'),
      updatedAt: toIso(data.updatedAt),
    };
  } catch {
    return DEFAULT_PLATFORM_SETTINGS;
  }
}

export async function savePlatformSettings(params: {
  settings: Omit<PlatformSettings, 'updatedBy' | 'updatedAt'>;
  actorUid: string;
  actorName: string;
}): Promise<PlatformSettings> {
  await validatePlatformSettingsApi(params.settings);
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'platform_settings', 'global'), {
      ...params.settings,
      id: 'global',
      updatedBy: params.actorUid,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`), {
      userId: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      action: 'UPDATE_PLATFORM_SETTINGS',
      entityType: 'platform_settings',
      entityId: 'global',
      details: `Updated SLA hours (Critical ${params.settings.criticalSlaHours}h, High ${params.settings.highSlaHours}h, Policy ${params.settings.workingHoursPolicy ?? '24x7_calendar'})`.slice(
        0,
        600
      ),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      ...params.settings,
      updatedBy: params.actorUid,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'platform_settings/global');
  }
}

// --- Advanced Feature Expansion: Followers, Follow-up Evidence, Abuse Moderation, Citizen Appeals & Field Officer Check-ins ---

export async function checkUserFollowedIssue(issueId: string, uid: string): Promise<boolean> {
  if (issueId.startsWith('demo-')) return false;
  try {
    const snap = await getDoc(doc(db, 'issues', issueId, 'followers', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchUserFollowedIssueIds(uid: string, candidateIssueIds: string[]): Promise<string[]> {
  const realIds = candidateIssueIds.filter((id) => id && !id.startsWith('demo-')).slice(0, 45);
  if (!uid || realIds.length === 0) return [];
  try {
    const results = await Promise.all(
      realIds.map(async (id) => {
        try {
          const snap = await getDoc(doc(db, 'issues', id, 'followers', uid));
          return snap.exists() ? id : null;
        } catch {
          return null;
        }
      })
    );
    return results.filter((id): id is string => id !== null);
  } catch {
    return [];
  }
}

export async function toggleIssueFollow(params: {
  issueId: string;
  uid: string;
  currentlyFollowing: boolean;
  currentFollowerCount: number;
}): Promise<number> {
  const issueRef = doc(db, 'issues', params.issueId);
  const followerRef = doc(db, 'issues', params.issueId, 'followers', params.uid);
  const nextCount = params.currentlyFollowing
    ? Math.max(0, params.currentFollowerCount - 1)
    : params.currentFollowerCount + 1;

  try {
    const batch = writeBatch(db);
    if (params.currentlyFollowing) {
      batch.delete(followerRef);
    } else {
      batch.set(followerRef, {
        issueId: params.issueId,
        userId: params.uid,
        createdAt: serverTimestamp(),
      });
    }
    batch.update(issueRef, {
      followerCount: nextCount,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return nextCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `issues/${params.issueId}/followers/${params.uid}`);
  }
}

export async function appendAdditionalIssueEvidence(params: {
  issue: CivicIssue;
  addedUrls: string[];
  addedEvidence?: NonNullable<CivicIssue['photoEvidence']>;
}): Promise<{ imageUrls: string[]; photoEvidence: NonNullable<CivicIssue['photoEvidence']> }> {
  const mergedUrls = filterSafeMediaUrls([...(params.issue.imageUrls ?? []), ...params.addedUrls], 5);
  const existingEv = params.issue.photoEvidence ?? [];
  const mergedEv = [...existingEv, ...(params.addedEvidence ?? [])].slice(0, 5);
  try {
    await updateDoc(doc(db, 'issues', params.issue.id), {
      imageUrls: mergedUrls,
      photoEvidence: mergedEv,
      updatedAt: serverTimestamp(),
    });
    return { imageUrls: mergedUrls, photoEvidence: mergedEv };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `issues/${params.issue.id}`);
  }
}

export async function submitAbuseReport(params: {
  targetType: 'issue' | 'comment';
  targetId: string;
  issueId: string;
  complaintNumber?: string;
  reporterUid: string;
  reporterName: string;
  reason: AbuseReportRecord['reason'];
  details: string;
}): Promise<AbuseReportRecord> {
  const id = `ab-${crypto.randomUUID().slice(0, 10)}`;
  const cleanDetails = params.details.trim().slice(0, 1000);
  try {
    await setDoc(doc(db, 'abuse_reports', id), {
      id,
      targetType: params.targetType,
      targetId: params.targetId,
      issueId: params.issueId,
      ...(params.complaintNumber ? { complaintNumber: params.complaintNumber.slice(0, 32) } : {}),
      reporterUid: params.reporterUid,
      reporterName: params.reporterName.slice(0, 120),
      reason: params.reason,
      details: cleanDetails,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      targetType: params.targetType,
      targetId: params.targetId,
      issueId: params.issueId,
      complaintNumber: params.complaintNumber,
      reporterUid: params.reporterUid,
      reporterName: params.reporterName,
      reason: params.reason,
      details: cleanDetails,
      status: 'open',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `abuse_reports/${id}`);
  }
}

export async function fetchAbuseReports(): Promise<AbuseReportRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'abuse_reports'), limit(80)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          targetType: (data.targetType as AbuseReportRecord['targetType']) ?? 'issue',
          targetId: String(data.targetId ?? ''),
          issueId: String(data.issueId ?? ''),
          complaintNumber: data.complaintNumber ? String(data.complaintNumber) : undefined,
          reporterUid: String(data.reporterUid ?? ''),
          reporterName: String(data.reporterName ?? 'Citizen'),
          reason: (data.reason as AbuseReportRecord['reason']) ?? 'other',
          details: String(data.details ?? ''),
          status: (data.status as AbuseReportRecord['status']) ?? 'open',
          reviewedBy: data.reviewedBy ? String(data.reviewedBy) : undefined,
          resolutionNote: data.resolutionNote ? String(data.resolutionNote) : undefined,
          createdAt: toIso(data.createdAt),
          updatedAt: toIso(data.updatedAt),
        };
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export async function reviewAbuseReport(params: {
  reportId: string;
  status: 'reviewed_valid' | 'dismissed';
  reviewedBy: string;
  actorName: string;
  resolutionNote: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'abuse_reports', params.reportId), {
      status: params.status,
      reviewedBy: params.reviewedBy,
      resolutionNote: params.resolutionNote.trim().slice(0, 600),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`), {
      userId: params.reviewedBy,
      actorName: params.actorName.slice(0, 120),
      action: 'REVIEW_ABUSE_REPORT',
      entityType: 'abuse_report',
      entityId: params.reportId,
      details: `Marked ${params.status}: ${params.resolutionNote.slice(0, 200)}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `abuse_reports/${params.reportId}`);
  }
}

export async function submitCitizenAppeal(params: {
  issue: CivicIssue;
  citizenId: string;
  citizenName: string;
  reason: string;
  evidenceUrls: string[];
}): Promise<AppealRecord> {
  const id = `apl-${crypto.randomUUID().slice(0, 10)}`;
  const cleanReason = params.reason.trim().slice(0, 1500);
  const safeUrls = filterSafeMediaUrls(params.evidenceUrls, 5);
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'appeals', id), {
      id,
      issueId: params.issue.id,
      complaintNumber: params.issue.complaintNumber.slice(0, 32),
      ...(params.issue.assignedDepartmentId
        ? { departmentId: params.issue.assignedDepartmentId }
        : {}),
      citizenId: params.citizenId,
      citizenName: (params.citizenName || 'Citizen').slice(0, 120),
      reason: cleanReason,
      evidenceUrls: safeUrls,
      status: 'submitted',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`), {
      userId: params.citizenId,
      actorName: params.citizenName.slice(0, 120),
      action: 'SUBMIT_APPEAL',
      entityType: 'appeal',
      entityId: id,
      details: `Appeal submitted for ${params.issue.complaintNumber}: ${cleanReason.slice(0, 200)}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      id,
      issueId: params.issue.id,
      complaintNumber: params.issue.complaintNumber,
      departmentId: params.issue.assignedDepartmentId,
      citizenId: params.citizenId,
      citizenName: params.citizenName,
      reason: cleanReason,
      evidenceUrls: safeUrls,
      status: 'submitted',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `appeals/${id}`);
  }
}

function mapAppealDoc(id: string, data: Record<string, unknown>): AppealRecord {
  return {
    id,
    issueId: String(data.issueId ?? ''),
    complaintNumber: String(data.complaintNumber ?? ''),
    departmentId: data.departmentId ? String(data.departmentId) : undefined,
    citizenId: String(data.citizenId ?? ''),
    citizenName: String(data.citizenName ?? 'Citizen'),
    reason: String(data.reason ?? ''),
    evidenceUrls: Array.isArray(data.evidenceUrls) ? data.evidenceUrls.map(String) : [],
    status: (data.status as AppealRecord['status']) ?? 'submitted',
    reviewedBy: data.reviewedBy ? String(data.reviewedBy) : undefined,
    reviewerName: data.reviewerName ? String(data.reviewerName) : undefined,
    reviewNote: data.reviewNote ? String(data.reviewNote) : undefined,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export async function fetchAppealsForContext(params: {
  actorRole: UserRole;
  actorUid: string;
  actorDepartmentId?: string;
  issueId?: string;
}): Promise<AppealRecord[]> {
  if (params.issueId?.startsWith('demo-')) return [];
  try {
    const constraints =
      params.actorRole === 'admin'
        ? [limit(80)]
        : params.actorRole === 'authority' && params.actorDepartmentId
        ? [where('departmentId', '==', params.actorDepartmentId), limit(80)]
        : [where('citizenId', '==', params.actorUid), limit(80)];
    const snap = await getDocs(query(collection(db, 'appeals'), ...constraints));
    return snap.docs
      .map((d) => mapAppealDoc(d.id, d.data() as Record<string, unknown>))
      .filter((a) => (!params.issueId ? true : a.issueId === params.issueId))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export async function reviewCitizenAppeal(params: {
  appeal: AppealRecord;
  issue?: CivicIssue | null;
  status: 'under_review' | 'upheld_reopened' | 'rejected';
  reviewedBy: string;
  reviewerName: string;
  reviewerRole: UserRole;
  reviewNote: string;
}): Promise<void> {
  const cleanNote = params.reviewNote.trim().slice(0, 800);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'appeals', params.appeal.id), {
      status: params.status,
      reviewedBy: params.reviewedBy,
      reviewerName: params.reviewerName.slice(0, 120),
      reviewNote: cleanNote,
      updatedAt: serverTimestamp(),
    });
    if (
      params.status === 'upheld_reopened' &&
      params.issue &&
      params.issue.status !== 'Verified'
    ) {
      batch.update(doc(db, 'issues', params.appeal.issueId), {
        status: 'Reopened',
        officialRemarks: `Appeal upheld: ${cleanNote}`.slice(0, 2000),
        updatedAt: serverTimestamp(),
      });
      batch.set(
        doc(db, 'issues', params.appeal.issueId, 'history', `hist-${crypto.randomUUID().slice(0, 8)}`),
        {
          issueId: params.appeal.issueId,
          previousStatus: params.issue.status,
          newStatus: 'Reopened',
          changedBy: params.reviewedBy,
          changedByName: params.reviewerName.slice(0, 120),
          changedByRole: params.reviewerRole,
          remarks: `Citizen appeal upheld — reopened for corrective work: ${cleanNote}`.slice(0, 1000),
          createdAt: serverTimestamp(),
        }
      );
    }
    batch.set(doc(db, 'notifications', `notif-${crypto.randomUUID().slice(0, 10)}`), {
      userId: params.appeal.citizenId,
      title: `Appeal ${params.status === 'upheld_reopened' ? 'Upheld & Reopened' : params.status === 'rejected' ? 'Reviewed' : 'Under Review'} (${params.appeal.complaintNumber})`,
      message: cleanNote || 'Your complaint appeal status was updated.',
      notificationType: 'status_update',
      category: 'issues',
      issueId: params.appeal.issueId,
      complaintNumber: params.appeal.complaintNumber.slice(0, 32),
      destinationRoute: `/issues/${params.appeal.issueId}`,
      isRead: false,
      deliveryStatus: 'in_app',
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`), {
      userId: params.reviewedBy,
      actorName: params.reviewerName.slice(0, 120),
      action: 'REVIEW_APPEAL',
      entityType: 'appeal',
      entityId: params.appeal.id,
      details: `${params.appeal.complaintNumber} appeal -> ${params.status}: ${cleanNote.slice(0, 200)}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    void invalidateAnalyticsCacheClient();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `appeals/${params.appeal.id}`);
  }
}

export async function recordFieldCheckIn(params: {
  issue: CivicIssue;
  departmentId: string;
  officerUid: string;
  officerName: string;
  checkInNote?: string;
  latitude?: number;
  longitude?: number;
}): Promise<FieldCheckInRecord> {
  const id = `chk-${crypto.randomUUID().slice(0, 10)}`;
  const cleanNote = params.checkInNote?.trim().slice(0, 500) || 'On-site field verification check-in recorded.';
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'field_checkins', id), {
      id,
      issueId: params.issue.id,
      departmentId: params.departmentId,
      officerUid: params.officerUid,
      officerName: params.officerName.slice(0, 120),
      checkInNote: cleanNote,
      ...(typeof params.latitude === 'number' ? { latitude: params.latitude } : {}),
      ...(typeof params.longitude === 'number' ? { longitude: params.longitude } : {}),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'issues', params.issue.id), {
      fieldCheckInAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const noteId = `note-${crypto.randomUUID().slice(0, 10)}`;
    batch.set(doc(db, 'internal_notes', noteId), {
      id: noteId,
      issueId: params.issue.id,
      departmentId: params.departmentId,
      authorUid: params.officerUid,
      authorName: params.officerName.slice(0, 120),
      authorRole: 'authority',
      note: `[On-Site Check-In] ${cleanNote}`.slice(0, 1500),
      noteType: 'inspection',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      id,
      issueId: params.issue.id,
      departmentId: params.departmentId,
      officerUid: params.officerUid,
      officerName: params.officerName,
      checkInNote: cleanNote,
      latitude: params.latitude,
      longitude: params.longitude,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `field_checkins/${id}`);
  }
}

export async function fetchFieldCheckIns(params: {
  issueId: string;
  actorRole: UserRole;
  actorDepartmentId?: string;
}): Promise<FieldCheckInRecord[]> {
  if (params.issueId.startsWith('demo-')) return [];
  try {
    const constraints =
      params.actorRole === 'authority' && params.actorDepartmentId
        ? [
            where('departmentId', '==', params.actorDepartmentId),
            where('issueId', '==', params.issueId),
            limit(30),
          ]
        : [where('issueId', '==', params.issueId), limit(30)];
    const snap = await getDocs(query(collection(db, 'field_checkins'), ...constraints));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          issueId: String(data.issueId ?? params.issueId),
          departmentId: String(data.departmentId ?? ''),
          officerUid: String(data.officerUid ?? ''),
          officerName: String(data.officerName ?? 'Field Officer'),
          checkInNote: data.checkInNote ? String(data.checkInNote) : undefined,
          latitude: typeof data.latitude === 'number' ? data.latitude : undefined,
          longitude: typeof data.longitude === 'number' ? data.longitude : undefined,
          createdAt: toIso(data.createdAt),
        };
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export async function citizenUpdateSubmittedIssue(params: {
  issue: CivicIssue;
  citizenUid: string;
  citizenName: string;
  title: string;
  description: string;
}): Promise<void> {
  if (params.issue.status !== 'Submitted') {
    throw new Error('Only complaints still in "Submitted" status can be edited directly.');
  }
  const cleanTitle = params.title.trim().slice(0, 160);
  const cleanDesc = params.description.trim().slice(0, 4000);
  if (cleanTitle.length < 5 || cleanDesc.length < 15) {
    throw new Error('Title (min 5 chars) and description (min 15 chars) are required.');
  }
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'issues', params.issue.id), {
      title: cleanTitle,
      description: cleanDesc,
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'issues', params.issue.id, 'history', `hist-${crypto.randomUUID().slice(0, 8)}`),
      {
        issueId: params.issue.id,
        previousStatus: params.issue.status,
        newStatus: 'Submitted',
        changedBy: params.citizenUid,
        changedByName: params.citizenName.slice(0, 120),
        changedByRole: 'citizen',
        remarks: 'Reporting citizen updated complaint details prior to municipal review.',
        createdAt: serverTimestamp(),
      }
    );
    await batch.commit();
    void invalidateAnalyticsCacheClient();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `issues/${params.issue.id}`);
  }
}

export async function citizenDeleteSubmittedIssue(params: {
  issue: CivicIssue;
  citizenUid: string;
}): Promise<void> {
  if (params.issue.citizenId !== params.citizenUid) {
    throw new Error('Only the reporting citizen can withdraw this complaint.');
  }
  if (params.issue.status !== 'Submitted') {
    throw new Error('Only complaints still in "Submitted" status can be withdrawn.');
  }
  try {
    await deleteDoc(doc(db, 'issues', params.issue.id));
    void invalidateAnalyticsCacheClient();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `issues/${params.issue.id}`);
  }
}

export async function fetchNotificationPreferences(
  uid: string
): Promise<import('../types/civic').NotificationPreferences> {
  const defaults: import('../types/civic').NotificationPreferences = {
    uid,
    issueStatusUpdates: true,
    assignmentUpdates: true,
    commentsAndReplies: true,
    resolutionUpdates: true,
    departmentAnnouncements: true,
    systemNotifications: true,
    emailNotifications: false,
    securityAlerts: true,
    communityActivity: true,
    slaWarnings: true,
    escalationAlerts: true,
    quietHoursEnabled: false,
    quietHoursStart: '22:00',
    quietHoursEnd: '07:00',
    digestFrequency: 'instant',
  };
  try {
    const snap = await getDoc(doc(db, 'notification_preferences', uid));
    if (!snap.exists()) return defaults;
    const data = snap.data();
    return {
      uid,
      issueStatusUpdates: data.issueStatusUpdates !== false,
      assignmentUpdates: data.assignmentUpdates !== false,
      commentsAndReplies: data.commentsAndReplies !== false,
      resolutionUpdates: data.resolutionUpdates !== false,
      departmentAnnouncements: data.departmentAnnouncements !== false,
      systemNotifications: data.systemNotifications !== false,
      emailNotifications: Boolean(data.emailNotifications),
      securityAlerts: true,
      communityActivity: data.communityActivity !== false,
      slaWarnings: data.slaWarnings !== false,
      escalationAlerts: data.escalationAlerts !== false,
      quietHoursEnabled: Boolean(data.quietHoursEnabled),
      quietHoursStart: typeof data.quietHoursStart === 'string' ? data.quietHoursStart : '22:00',
      quietHoursEnd: typeof data.quietHoursEnd === 'string' ? data.quietHoursEnd : '07:00',
      digestFrequency:
        data.digestFrequency === 'daily' || data.digestFrequency === 'weekly'
          ? data.digestFrequency
          : 'instant',
      updatedAt: toIso(data.updatedAt),
    };
  } catch {
    return defaults;
  }
}

export async function saveNotificationPreferences(
  uid: string,
  prefs: Omit<import('../types/civic').NotificationPreferences, 'uid' | 'updatedAt'>
): Promise<import('../types/civic').NotificationPreferences> {
  const payload = {
    uid,
    issueStatusUpdates: Boolean(prefs.issueStatusUpdates),
    assignmentUpdates: Boolean(prefs.assignmentUpdates),
    commentsAndReplies: Boolean(prefs.commentsAndReplies),
    resolutionUpdates: Boolean(prefs.resolutionUpdates),
    departmentAnnouncements: Boolean(prefs.departmentAnnouncements),
    systemNotifications: Boolean(prefs.systemNotifications),
    emailNotifications: Boolean(prefs.emailNotifications),
    securityAlerts: true,
    communityActivity: prefs.communityActivity !== false,
    slaWarnings: prefs.slaWarnings !== false,
    escalationAlerts: prefs.escalationAlerts !== false,
    quietHoursEnabled: Boolean(prefs.quietHoursEnabled),
    quietHoursStart:
      typeof prefs.quietHoursStart === 'string' && /^\d{2}:\d{2}$/.test(prefs.quietHoursStart)
        ? prefs.quietHoursStart
        : '22:00',
    quietHoursEnd:
      typeof prefs.quietHoursEnd === 'string' && /^\d{2}:\d{2}$/.test(prefs.quietHoursEnd)
        ? prefs.quietHoursEnd
        : '07:00',
    digestFrequency:
      prefs.digestFrequency === 'daily' || prefs.digestFrequency === 'weekly'
        ? (prefs.digestFrequency as 'daily' | 'weekly')
        : ('instant' as const),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'notification_preferences', uid), payload);
    return {
      uid,
      issueStatusUpdates: payload.issueStatusUpdates,
      assignmentUpdates: payload.assignmentUpdates,
      commentsAndReplies: payload.commentsAndReplies,
      resolutionUpdates: payload.resolutionUpdates,
      departmentAnnouncements: payload.departmentAnnouncements,
      systemNotifications: payload.systemNotifications,
      emailNotifications: payload.emailNotifications,
      securityAlerts: true,
      communityActivity: payload.communityActivity,
      slaWarnings: payload.slaWarnings,
      escalationAlerts: payload.escalationAlerts,
      quietHoursEnabled: payload.quietHoursEnabled,
      quietHoursStart: payload.quietHoursStart,
      quietHoursEnd: payload.quietHoursEnd,
      digestFrequency: payload.digestFrequency,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `notification_preferences/${uid}`);
  }
}

export async function fetchUserSettings(
  uid: string
): Promise<Partial<import('../types/civic').UserSettings> | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'settings'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      ...(data as Partial<import('../types/civic').UserSettings>),
      uid,
      updatedAt: data.updatedAt ? toIso(data.updatedAt) : undefined,
    };
  } catch {
    return null;
  }
}

export async function saveUserSettings(
  uid: string,
  settings: Omit<import('../types/civic').UserSettings, 'uid' | 'updatedAt'>
): Promise<void> {
  const ref = doc(db, 'users', uid, 'private', 'settings');
  const cleanPayload: Record<string, unknown> = {
    uid,
    updatedAt: serverTimestamp(),
  };
  const allowedKeys = [
    'displayName', 'bio', 'locality', 'dateOfBirth',
    'profileVisibility', 'showDisplayName', 'showLocality',
    'themePreference', 'colorTheme', 'interfaceDensity', 'textScale',
    'highContrast', 'reducedMotion',
    'language', 'dateFormat', 'timeFormat', 'timezone',
    'simpleLanguage', 'voiceInputEnabled', 'readAloudEnabled',
    'defaultMapStyle', 'defaultMapZoom', 'locationSharingEnabled',
    'defaultSearchArea', 'distanceUnit', 'publicLocationPrecision',
    'complaintVisibilityDefault', 'notificationPrivacy',
    'defaultDashboardView', 'autoSaveDrafts',
    'showNearbyAlerts', 'defaultQueueSort', 'showUnassignedFirst',
    'autoOpenNavigation', 'preferLowDataUploads', 'requireReasonForOverrides',
    'deletionRequestedAt', 'deletionReason',
  ];
  for (const key of allowedKeys) {
    const val = (settings as Record<string, unknown>)[key];
    if (val !== undefined) {
      cleanPayload[key] = val;
    }
  }
  try {
    await setDoc(ref, cleanPayload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/private/settings`);
  }
}
