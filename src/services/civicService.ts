import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AuditLogEntry,
  CivicIssue,
  Department,
  IssueCategory,
  IssueComment,
  IssuePriority,
  IssueStatus,
  IssueStatusHistoryEntry,
  NotificationItem,
  UserPrivateInfo,
  UserProfile,
  UserRole,
} from '../types/civic';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  DEFAULT_CATEGORIES,
  DEFAULT_DEPARTMENTS,
  DEMONSTRATION_ISSUES,
  generateComplaintNumber,
} from '../utils/civicLogic';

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

function mapIssueDoc(id: string, data: Record<string, unknown>): CivicIssue {
  return {
    id,
    complaintNumber: String(data.complaintNumber ?? ''),
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    categoryId: String(data.categoryId ?? ''),
    categoryName: String(data.categoryName ?? ''),
    citizenId: String(data.citizenId ?? ''),
    citizenName: String(data.citizenName ?? 'Citizen'),
    latitude: Number(data.latitude ?? 0),
    longitude: Number(data.longitude ?? 0),
    locationAddress: String(data.locationAddress ?? ''),
    areaWard: String(data.areaWard ?? ''),
    priority: (data.priority as IssuePriority) ?? 'Medium',
    status: (data.status as IssueStatus) ?? 'Submitted',
    assignedDepartmentId: data.assignedDepartmentId ? String(data.assignedDepartmentId) : undefined,
    assignedDepartmentName: data.assignedDepartmentName ? String(data.assignedDepartmentName) : undefined,
    assignedAuthorityId: data.assignedAuthorityId ? String(data.assignedAuthorityId) : undefined,
    officialRemarks: data.officialRemarks ? String(data.officialRemarks) : undefined,
    supportCount: Number(data.supportCount ?? 0),
    imageUrls: Array.isArray(data.imageUrls) ? data.imageUrls.map(String) : [],
    beforeImageUrl: data.beforeImageUrl ? String(data.beforeImageUrl) : undefined,
    afterImageUrl: data.afterImageUrl ? String(data.afterImageUrl) : undefined,
    resolutionDescription: data.resolutionDescription ? String(data.resolutionDescription) : undefined,
    resolvedBy: data.resolvedBy ? String(data.resolvedBy) : undefined,
    resolvedAt: data.resolvedAt ? toIso(data.resolvedAt) : undefined,
    citizenVerified: Boolean(data.citizenVerified),
    verificationDate: data.verificationDate ? toIso(data.verificationDate) : undefined,
    aiExplainabilitySummary: data.aiExplainabilitySummary
      ? String(data.aiExplainabilitySummary)
      : undefined,
    isDemoSeed: Boolean(data.isDemoSeed),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export async function ensureUserDocuments(params: {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  photoURL?: string;
}): Promise<{ profile: UserProfile; privateInfo: UserPrivateInfo }> {
  const userRef = doc(db, 'users', params.uid);
  const privateRef = doc(db, 'users', params.uid, 'private', 'info');

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${params.uid}`);
  }

  const isBootstrapAdmin =
    params.emailVerified && params.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

  if (!existingSnap.exists()) {
    const initialRole: UserRole = isBootstrapAdmin ? 'admin' : 'citizen';
    const profilePayload: Record<string, unknown> = {
      uid: params.uid,
      fullName: (params.displayName || params.email.split('@')[0] || 'CivicTrack User').slice(0, 120),
      role: initialRole,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (params.photoURL) {
      profilePayload.profileImage = params.photoURL.slice(0, 512);
    }

    const privatePayload: Record<string, unknown> = {
      uid: params.uid,
      email: params.email.slice(0, 254),
      updatedAt: serverTimestamp(),
    };

    try {
      const batch = writeBatch(db);
      batch.set(userRef, profilePayload);
      batch.set(privateRef, privatePayload);
      if (isBootstrapAdmin) {
        batch.set(doc(db, 'admins', params.uid), {
          uid: params.uid,
          grantedBy: 'bootstrap',
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
    }
  }

  let profileSnap;
  let privateSnap;
  try {
    [profileSnap, privateSnap] = await Promise.all([getDoc(userRef), getDoc(privateRef)]);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${params.uid}`);
  }

  const pData = (profileSnap.data() ?? {}) as Record<string, unknown>;
  const privData = (privateSnap.data() ?? {}) as Record<string, unknown>;

  const profile: UserProfile = {
    uid: params.uid,
    fullName: String(pData.fullName ?? params.displayName ?? 'Citizen'),
    role: (pData.role as UserRole) ?? (isBootstrapAdmin ? 'admin' : 'citizen'),
    departmentId: pData.departmentId ? String(pData.departmentId) : undefined,
    profileImage: pData.profileImage ? String(pData.profileImage) : undefined,
    isActive: pData.isActive !== undefined ? Boolean(pData.isActive) : true,
    createdAt: toIso(pData.createdAt),
    updatedAt: toIso(pData.updatedAt),
  };

  const privateInfo: UserPrivateInfo = {
    uid: params.uid,
    email: String(privData.email ?? params.email),
    phone: privData.phone ? String(privData.phone) : undefined,
    address: privData.address ? String(privData.address) : undefined,
    updatedAt: toIso(privData.updatedAt),
  };

  return { profile, privateInfo };
}

export async function updateUserProfileAndPrivateInfo(params: {
  uid: string;
  fullName: string;
  phone?: string;
  address?: string;
  profileImage?: string;
  isActive?: boolean;
}): Promise<void> {
  const userRef = doc(db, 'users', params.uid);
  const privateRef = doc(db, 'users', params.uid, 'private', 'info');

  try {
    const [uSnap, pSnap] = await Promise.all([getDoc(userRef), getDoc(privateRef)]);
    const existingUser = (uSnap.data() ?? {}) as Record<string, unknown>;
    const existingPrivate = (pSnap.data() ?? {}) as Record<string, unknown>;

    const userUpdate: Record<string, unknown> = {
      uid: params.uid,
      fullName: params.fullName.trim().slice(0, 120),
      role: existingUser.role ?? 'citizen',
      isActive: params.isActive !== undefined ? params.isActive : Boolean(existingUser.isActive ?? true),
      createdAt: existingUser.createdAt ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (existingUser.departmentId) {
      userUpdate.departmentId = existingUser.departmentId;
    }
    if (params.profileImage !== undefined && params.profileImage.trim()) {
      userUpdate.profileImage = params.profileImage.trim().slice(0, 512);
    } else if (existingUser.profileImage) {
      userUpdate.profileImage = existingUser.profileImage;
    }

    const privateUpdate: Record<string, unknown> = {
      uid: params.uid,
      email: String(existingPrivate.email ?? ''),
      updatedAt: serverTimestamp(),
    };
    if (params.phone !== undefined && params.phone.trim()) {
      privateUpdate.phone = params.phone.trim().slice(0, 32);
    }
    if (params.address !== undefined && params.address.trim()) {
      privateUpdate.address = params.address.trim().slice(0, 240);
    }

    const batch = writeBatch(db);
    batch.update(userRef, userUpdate);
    batch.set(privateRef, privateUpdate, { merge: false });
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

export async function createCivicIssue(params: {
  title: string;
  description: string;
  categoryId: string;
  categoryName: string;
  citizenId: string;
  citizenName: string;
  latitude: number;
  longitude: number;
  locationAddress: string;
  areaWard: string;
  priority: IssuePriority;
  imageUrls: string[];
  aiExplainabilitySummary?: string;
}): Promise<{ id: string; complaintNumber: string }> {
  const id = `issue-${crypto.randomUUID().slice(0, 12)}`;
  const complaintNumber = generateComplaintNumber(new Date());
  const issueRef = doc(db, 'issues', id);
  const historyRef = doc(db, 'issues', id, 'history', `hist-${crypto.randomUUID().slice(0, 8)}`);
  const auditRef = doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`);

  const issuePayload: Record<string, unknown> = {
    id,
    complaintNumber,
    title: params.title.trim().slice(0, 160),
    description: params.description.trim().slice(0, 4000),
    categoryId: params.categoryId,
    categoryName: params.categoryName.slice(0, 80),
    citizenId: params.citizenId,
    citizenName: params.citizenName.slice(0, 120),
    latitude: params.latitude,
    longitude: params.longitude,
    locationAddress: params.locationAddress.trim().slice(0, 300),
    areaWard: params.areaWard.trim().slice(0, 100),
    priority: params.priority,
    status: 'Submitted',
    supportCount: 0,
    imageUrls: params.imageUrls.slice(0, 5),
    citizenVerified: false,
    isDemoSeed: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (params.aiExplainabilitySummary) {
    issuePayload.aiExplainabilitySummary = params.aiExplainabilitySummary.slice(0, 1500);
  }

  try {
    const batch = writeBatch(db);
    batch.set(issueRef, issuePayload);
    batch.set(historyRef, {
      issueId: id,
      previousStatus: 'New',
      newStatus: 'Submitted',
      changedBy: params.citizenId,
      changedByName: params.citizenName.slice(0, 120),
      changedByRole: 'citizen',
      remarks: 'Complaint registered by citizen via CivicTrack intake.',
      createdAt: serverTimestamp(),
    });
    batch.set(auditRef, {
      userId: params.citizenId,
      actorName: params.citizenName.slice(0, 120),
      action: 'CREATE_ISSUE',
      entityType: 'issue',
      entityId: id,
      details: `Submitted ${complaintNumber}: ${params.title.slice(0, 80)}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return { id, complaintNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `issues/${id}`);
  }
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
        comment: String(data.comment ?? ''),
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `issues/${issueId}/comments`);
  }
}

export async function addIssueComment(params: {
  issueId: string;
  userId: string;
  authorName: string;
  authorRole: UserRole;
  comment: string;
}): Promise<void> {
  const commentId = `cmt-${crypto.randomUUID().slice(0, 10)}`;
  const ref = doc(db, 'issues', params.issueId, 'comments', commentId);
  try {
    await setDoc(ref, {
      issueId: params.issueId,
      userId: params.userId,
      authorName: params.authorName.slice(0, 120),
      authorRole: params.authorRole,
      comment: params.comment.trim().slice(0, 1500),
      createdAt: serverTimestamp(),
    });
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
  departmentId?: string;
  departmentName?: string;
  officialRemarks: string;
  beforeImageUrl?: string;
  afterImageUrl?: string;
  resolutionDescription?: string;
}): Promise<void> {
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
    updateFields.assignedAuthorityId = params.actorUid;
  }

  if (params.nextStatus === 'Resolved') {
    updateFields.resolvedBy = params.actorUid;
    updateFields.resolvedAt = serverTimestamp();
    if (params.resolutionDescription) {
      updateFields.resolutionDescription = params.resolutionDescription.trim().slice(0, 2000);
    }
    if (params.beforeImageUrl) {
      updateFields.beforeImageUrl = params.beforeImageUrl.slice(0, 512);
    }
    if (params.afterImageUrl) {
      updateFields.afterImageUrl = params.afterImageUrl.slice(0, 512);
    }
  }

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
      remarks: params.officialRemarks.trim().slice(0, 1000) || `Status updated to ${params.nextStatus}.`,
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
        issueId: params.issue.id,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }
    batch.set(auditRef, {
      userId: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      action: 'AUTHORITY_UPDATE_ISSUE',
      entityType: 'issue',
      entityId: params.issue.id,
      details: `${params.issue.complaintNumber}: ${params.issue.status} -> ${params.nextStatus}`,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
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

  try {
    const batch = writeBatch(db);
    batch.update(issueRef, {
      status: nextStatus,
      citizenVerified: params.action === 'verify',
      verificationDate: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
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
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `issues/${params.issue.id}`);
  }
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
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        userId: String(data.userId ?? uid),
        title: String(data.title ?? ''),
        message: String(data.message ?? ''),
        notificationType: (data.notificationType as NotificationItem['notificationType']) ?? 'system',
        issueId: data.issueId ? String(data.issueId) : undefined,
        isRead: Boolean(data.isRead),
        createdAt: toIso(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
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
  actorUid: string;
  actorName: string;
}): Promise<void> {
  const userRef = doc(db, 'users', params.targetUser.uid);
  const adminRef = doc(db, 'admins', params.targetUser.uid);
  const authRef = doc(db, 'authorities', params.targetUser.uid);
  const auditRef = doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`);

  try {
    const batch = writeBatch(db);
    const updatePayload: Record<string, unknown> = {
      role: params.newRole,
      updatedAt: serverTimestamp(),
    };
    if (params.newRole === 'authority' && params.departmentId) {
      updatePayload.departmentId = params.departmentId;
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
        title: 'Municipal Officer',
        isActive: true,
        assignedAt: serverTimestamp(),
      });
    } else {
      batch.delete(authRef);
    }

    batch.set(auditRef, {
      userId: params.actorUid,
      actorName: params.actorName.slice(0, 120),
      action: 'UPDATE_USER_ROLE',
      entityType: 'user',
      entityId: params.targetUser.uid,
      details: `Role changed from ${params.targetUser.role} to ${params.newRole}`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.targetUser.uid}`);
  }
}

export async function adminCreateDepartment(params: {
  departmentName: string;
  description: string;
  contactEmail: string;
  actorUid: string;
  actorName: string;
}): Promise<Department> {
  const id = `dept-${crypto.randomUUID().slice(0, 8)}`;
  const ref = doc(db, 'departments', id);
  const auditRef = doc(db, 'audit_logs', `log-${crypto.randomUUID().slice(0, 10)}`);

  try {
    const batch = writeBatch(db);
    batch.set(ref, {
      id,
      departmentName: params.departmentName.trim().slice(0, 120),
      description: params.description.trim().slice(0, 500),
      contactEmail: params.contactEmail.trim().slice(0, 254),
      createdAt: serverTimestamp(),
    });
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

    return {
      id,
      departmentName: params.departmentName.trim(),
      description: params.description.trim(),
      contactEmail: params.contactEmail.trim(),
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `departments/${id}`);
  }
}

export async function adminCreateCategory(params: {
  name: string;
  description: string;
  icon: string;
  defaultDepartmentId?: string;
}): Promise<IssueCategory> {
  const id = `cat-${crypto.randomUUID().slice(0, 8)}`;
  const payload: Record<string, unknown> = {
    id,
    name: params.name.trim().slice(0, 80),
    description: params.description.trim().slice(0, 300),
    icon: params.icon || 'FileText',
    isActive: true,
  };
  if (params.defaultDepartmentId) {
    payload.defaultDepartmentId = params.defaultDepartmentId;
  }

  try {
    await setDoc(doc(db, 'categories', id), payload);
    return {
      id,
      name: params.name.trim(),
      description: params.description.trim(),
      icon: params.icon || 'FileText',
      defaultDepartmentId: params.defaultDepartmentId,
      isActive: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `categories/${id}`);
  }
}

export async function fetchAuditLogs(): Promise<AuditLogEntry[]> {
  try {
    const q = query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(100));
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
        priority: issue.priority,
        status: issue.status,
        supportCount: issue.supportCount,
        imageUrls: issue.imageUrls,
        citizenVerified: issue.citizenVerified,
        isDemoSeed: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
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
    return DEMONSTRATION_ISSUES.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed');
  }
}
