import crypto from 'crypto';
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import type { AuthorityActorContext } from '../authorityOps';
import { isValidFirestoreDocId, sanitizePlainText } from '../validation';
import { logEvent } from './logger';
import {
  computeSlaDeadlineIso,
  createDefaultSlaSnapshot,
  evaluateIssueSlaLifecycle,
  isIssueSlaTerminal,
  resolveSlaPolicyForIssue,
} from '../../src/utils/slaLogic';
import type {
  CivicIssue,
  IssuePriority,
  SlaPauseType,
  SlaPolicy,
  SlaPolicySnapshot,
  SlaPolicyVersion,
} from '../../src/types/civic';

const VALID_PRIORITIES = new Set<IssuePriority>(['Low', 'Medium', 'High', 'Critical']);
const VALID_PAUSE_TYPES = new Set<SlaPauseType>([
  'awaiting_citizen_info',
  'external_dependency',
  'temporary_suspension',
  'operational_exception',
]);

export class SlaEngineError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'SlaEngineError';
    this.statusCode = statusCode;
  }
}

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'seconds' in val) {
    return new Date(Number((val as { seconds: number }).seconds) * 1000).toISOString();
  }
  return new Date().toISOString();
}

function mapDocToPolicy(id: string, data: Record<string, unknown>): SlaPolicy {
  return {
    id,
    name: String(data.name || 'SLA Policy'),
    categoryId: data.categoryId ? String(data.categoryId) : undefined,
    priority: VALID_PRIORITIES.has(data.priority as IssuePriority)
      ? (data.priority as IssuePriority)
      : undefined,
    departmentId: data.departmentId ? String(data.departmentId) : undefined,
    stateUt: data.stateUt ? String(data.stateUt) : undefined,
    acknowledgementDeadlineHours: Number(data.acknowledgementDeadlineHours ?? 12),
    assignmentDeadlineHours: Number(data.assignmentDeadlineHours ?? 24),
    resolutionDeadlineHours: Number(data.resolutionDeadlineHours ?? 120),
    level1ThresholdPercent: Number(data.level1ThresholdPercent ?? 75),
    level2BreachMinutes: Number(data.level2BreachMinutes ?? 0),
    level3AfterBreachHours: Number(data.level3AfterBreachHours ?? 24),
    workingHoursPolicy:
      data.workingHoursPolicy === 'working_hours_ist' ? 'working_hours_ist' : '24x7_calendar',
    workingStartHourIst: Number(data.workingStartHourIst ?? 9),
    workingEndHourIst: Number(data.workingEndHourIst ?? 18),
    holidays: Array.isArray(data.holidays) ? data.holidays.map(String) : [],
    pauseStopsClock: data.pauseStopsClock !== false,
    enabled: data.enabled !== false,
    version: Number(data.version ?? 1),
    updatedBy: String(data.updatedBy || 'system'),
    updatedAt: toIso(data.updatedAt),
    createdAt: toIso(data.createdAt),
  };
}

export function mapAdminDocToIssue(id: string, data: Record<string, unknown>): CivicIssue {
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
    stateUt: data.stateUt ? String(data.stateUt) : undefined,
    priority: VALID_PRIORITIES.has(data.priority as IssuePriority)
      ? (data.priority as IssuePriority)
      : 'Medium',
    status: (data.status as CivicIssue['status']) ?? 'Submitted',
    assignedOrganizationId: data.assignedOrganizationId ? String(data.assignedOrganizationId) : undefined,
    assignedOrganizationName: data.assignedOrganizationName ? String(data.assignedOrganizationName) : undefined,
    assignedDepartmentId: data.assignedDepartmentId ? String(data.assignedDepartmentId) : undefined,
    assignedDepartmentName: data.assignedDepartmentName ? String(data.assignedDepartmentName) : undefined,
    assignedAuthorityId: data.assignedAuthorityId ? String(data.assignedAuthorityId) : undefined,
    assignedOfficerName: data.assignedOfficerName ? String(data.assignedOfficerName) : undefined,
    escalated: Boolean(data.escalated),
    escalationLevel:
      data.escalationLevel === 1 || data.escalationLevel === 2 || data.escalationLevel === 3
        ? data.escalationLevel
        : undefined,
    reopenCount: typeof data.reopenCount === 'number' ? data.reopenCount : undefined,
    acknowledgedByOfficerAt: data.acknowledgedByOfficerAt ? toIso(data.acknowledgedByOfficerAt) : undefined,
    acknowledgedAt: data.acknowledgedAt ? toIso(data.acknowledgedAt) : undefined,
    assignedAt: data.assignedAt ? toIso(data.assignedAt) : undefined,
    workStartedAt: data.workStartedAt ? toIso(data.workStartedAt) : undefined,
    resolvedAt: data.resolvedAt ? toIso(data.resolvedAt) : undefined,
    verificationDate: data.verificationDate ? toIso(data.verificationDate) : undefined,
    slaSnapshot:
      data.slaSnapshot && typeof data.slaSnapshot === 'object'
        ? (data.slaSnapshot as SlaPolicySnapshot)
        : undefined,
    slaDeadlineAt: data.slaDeadlineAt ? String(data.slaDeadlineAt) : undefined,
    slaAckDeadlineAt: data.slaAckDeadlineAt ? String(data.slaAckDeadlineAt) : undefined,
    slaAssignDeadlineAt: data.slaAssignDeadlineAt ? String(data.slaAssignDeadlineAt) : undefined,
    slaPaused: Boolean(data.slaPaused),
    slaPauseType: VALID_PAUSE_TYPES.has(data.slaPauseType as SlaPauseType)
      ? (data.slaPauseType as SlaPauseType)
      : undefined,
    slaPauseReason: data.slaPauseReason ? String(data.slaPauseReason) : undefined,
    slaPausedAt: data.slaPausedAt ? String(data.slaPausedAt) : undefined,
    slaPausedBy: data.slaPausedBy ? String(data.slaPausedBy) : undefined,
    slaTotalPausedMs: typeof data.slaTotalPausedMs === 'number' ? data.slaTotalPausedMs : 0,
    supportCount: Number(data.supportCount ?? 0),
    imageUrls: Array.isArray(data.imageUrls) ? data.imageUrls.map(String) : [],
    citizenVerified: Boolean(data.citizenVerified),
    isDemoSeed: Boolean(data.isDemoSeed),
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

export async function listSlaPolicies(db: Firestore): Promise<SlaPolicy[]> {
  const snap = await db.collection('sla_policies').limit(100).get();
  return snap.docs
    .map((d) => mapDocToPolicy(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function resolveActiveSlaSnapshotForIssue(
  db: Firestore,
  params: {
    categoryId?: string;
    priority: IssuePriority;
    departmentId?: string;
    stateUt?: string;
  },
  nowIso = new Date().toISOString()
): Promise<SlaPolicySnapshot> {
  try {
    const policies = await listSlaPolicies(db);
    return resolveSlaPolicyForIssue(policies, params, nowIso);
  } catch {
    return createDefaultSlaSnapshot(params.priority, nowIso);
  }
}

export async function upsertSlaPolicy(params: {
  db: Firestore;
  actorUid: string;
  actorName: string;
  policyId?: string;
  input: Record<string, unknown>;
}): Promise<{ policy: SlaPolicy; versionRecord: SlaPolicyVersion }> {
  const { db, actorUid, actorName, policyId, input } = params;
  const name = sanitizePlainText(input.name, 120);
  if (name.length < 3) {
    throw new SlaEngineError('Policy name must be at least 3 characters.', 400);
  }

  const ackHours = Number(input.acknowledgementDeadlineHours ?? 12);
  const assignHours = Number(input.assignmentDeadlineHours ?? 24);
  const resHours = Number(input.resolutionDeadlineHours ?? 120);
  const l1Pct = Number(input.level1ThresholdPercent ?? 75);
  const l2Min = Number(input.level2BreachMinutes ?? 0);
  const l3Hours = Number(input.level3AfterBreachHours ?? 24);
  const startHour = Number(input.workingStartHourIst ?? 9);
  const endHour = Number(input.workingEndHourIst ?? 18);

  if (!Number.isFinite(ackHours) || ackHours < 1 || ackHours > 720) {
    throw new SlaEngineError('Acknowledgement deadline must be between 1 and 720 hours.', 400);
  }
  if (!Number.isFinite(assignHours) || assignHours < 1 || assignHours > 720) {
    throw new SlaEngineError('Assignment deadline must be between 1 and 720 hours.', 400);
  }
  if (!Number.isFinite(resHours) || resHours < 1 || resHours > 2160) {
    throw new SlaEngineError('Resolution deadline must be between 1 and 2160 hours.', 400);
  }
  if (!Number.isFinite(l1Pct) || l1Pct < 50 || l1Pct > 99) {
    throw new SlaEngineError('Level 1 threshold must be between 50% and 99%.', 400);
  }
  if (!Number.isFinite(l2Min) || l2Min < 0 || l2Min > 1440) {
    throw new SlaEngineError('Level 2 breach offset must be between 0 and 1440 minutes.', 400);
  }
  if (!Number.isFinite(l3Hours) || l3Hours < 1 || l3Hours > 720) {
    throw new SlaEngineError('Level 3 escalation threshold must be between 1 and 720 hours.', 400);
  }

  const holidays = Array.isArray(input.holidays)
    ? input.holidays
        .map((h) => sanitizePlainText(h, 16))
        .filter((h) => /^\d{4}-\d{2}-\d{2}$/.test(h))
        .slice(0, 60)
    : [];

  const cleanId =
    policyId && isValidFirestoreDocId(policyId)
      ? policyId
      : `sla-${crypto.randomUUID().slice(0, 8)}`;

  const policyRef = db.collection('sla_policies').doc(cleanId);
  const existingSnap = await policyRef.get();
  const prevVersion = existingSnap.exists ? Number(existingSnap.data()?.version ?? 1) : 0;
  const nextVersion = prevVersion + 1;

  const categoryId = sanitizePlainText(input.categoryId, 128) || undefined;
  const priorityRaw = sanitizePlainText(input.priority, 20) as IssuePriority;
  const priority = VALID_PRIORITIES.has(priorityRaw) ? priorityRaw : undefined;
  const departmentId = sanitizePlainText(input.departmentId, 128) || undefined;
  const stateUt = sanitizePlainText(input.stateUt, 80) || undefined;
  const workingHoursPolicy =
    input.workingHoursPolicy === 'working_hours_ist' ? 'working_hours_ist' : '24x7_calendar';

  const coreData: Record<string, unknown> = {
    id: cleanId,
    name,
    acknowledgementDeadlineHours: Math.round(ackHours),
    assignmentDeadlineHours: Math.round(assignHours),
    resolutionDeadlineHours: Math.round(resHours),
    level1ThresholdPercent: Math.round(l1Pct),
    level2BreachMinutes: Math.round(l2Min),
    level3AfterBreachHours: Math.round(l3Hours),
    workingHoursPolicy,
    workingStartHourIst: Math.max(0, Math.min(22, Math.round(startHour))),
    workingEndHourIst: Math.max(1, Math.min(24, Math.round(endHour))),
    holidays,
    pauseStopsClock: input.pauseStopsClock !== false,
    enabled: input.enabled !== false,
    version: nextVersion,
    updatedBy: actorUid,
  };
  if (categoryId) coreData.categoryId = categoryId;
  if (priority) coreData.priority = priority;
  if (departmentId) coreData.departmentId = departmentId;
  if (stateUt) coreData.stateUt = stateUt;

  const versionId = `${cleanId}-v${nextVersion}`;
  const changeSummary =
    sanitizePlainText(input.changeSummary, 240) ||
    (existingSnap.exists ? `Updated SLA policy to v${nextVersion}` : 'Created SLA policy');

  const batch = db.batch();
  batch.set(
    policyRef,
    {
      ...coreData,
      createdAt: existingSnap.exists
        ? existingSnap.data()?.createdAt ?? FieldValue.serverTimestamp()
        : FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: false }
  );

  batch.set(db.collection('sla_policy_versions').doc(versionId), {
    id: versionId,
    policyId: cleanId,
    version: nextVersion,
    snapshot: coreData,
    changedBy: actorUid,
    changedByName: sanitizePlainText(actorName, 120) || 'Administrator',
    changeSummary,
    createdAt: FieldValue.serverTimestamp(),
  });

  batch.set(db.collection('audit_logs').doc(), {
    userId: actorUid,
    actorName: sanitizePlainText(actorName, 120) || 'Administrator',
    action: existingSnap.exists ? 'update_sla_policy' : 'create_sla_policy',
    entityType: 'sla_policy',
    entityId: cleanId,
    details: `${name} (v${nextVersion}) — ${changeSummary}`,
    createdAt: FieldValue.serverTimestamp(),
  });

  await batch.commit();

  const nowIso = new Date().toISOString();
  const policy: SlaPolicy = {
    ...(coreData as unknown as SlaPolicy),
    createdAt: existingSnap.exists ? toIso(existingSnap.data()?.createdAt) : nowIso,
    updatedAt: nowIso,
  };
  const versionRecord: SlaPolicyVersion = {
    id: versionId,
    policyId: cleanId,
    version: nextVersion,
    snapshot: coreData as unknown as SlaPolicyVersion['snapshot'],
    changedBy: actorUid,
    changedByName: sanitizePlainText(actorName, 120) || 'Administrator',
    changeSummary,
    createdAt: nowIso,
  };

  return { policy, versionRecord };
}

export async function listSlaPolicyVersions(
  db: Firestore,
  policyId: string
): Promise<SlaPolicyVersion[]> {
  if (!isValidFirestoreDocId(policyId)) {
    throw new SlaEngineError('Invalid policyId.', 400);
  }
  const snap = await db
    .collection('sla_policy_versions')
    .where('policyId', '==', policyId)
    .limit(50)
    .get();
  return snap.docs
    .map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        policyId: String(data.policyId || policyId),
        version: Number(data.version ?? 1),
        snapshot: (data.snapshot ?? {}) as SlaPolicyVersion['snapshot'],
        changedBy: String(data.changedBy || ''),
        changedByName: String(data.changedByName || 'Administrator'),
        changeSummary: String(data.changeSummary || ''),
        createdAt: toIso(data.createdAt),
      };
    })
    .sort((a, b) => b.version - a.version);
}

function assertAuthorizedSlaPauseActor(actor: AuthorityActorContext, issue: CivicIssue): void {
  if (actor.isActive === false) {
    throw new SlaEngineError('Account is deactivated.', 403);
  }
  if (actor.role === 'admin') return;
  if (actor.role !== 'authority') {
    throw new SlaEngineError('Only authorized authority officers or administrators can manage SLA pauses.', 403);
  }
  if (actor.authorityLevel === 'field_officer' || actor.authorityLevel === 'officer') {
    throw new SlaEngineError('Field officers cannot pause or modify SLA deadlines.', 403);
  }
  if (actor.organizationId && actor.organizationVerified === false) {
    throw new SlaEngineError('Verified organization membership is required.', 403);
  }
  if (
    issue.assignedOrganizationId &&
    actor.organizationId &&
    issue.assignedOrganizationId !== actor.organizationId
  ) {
    throw new SlaEngineError('Cross-organization SLA modification denied.', 403);
  }
  if (
    issue.assignedDepartmentId &&
    actor.departmentId &&
    issue.assignedDepartmentId !== actor.departmentId
  ) {
    throw new SlaEngineError('Cross-department SLA modification denied.', 403);
  }
}

export async function pauseIssueSla(params: {
  db: Firestore;
  actor: AuthorityActorContext;
  actorName: string;
  issueId: string;
  pauseType: unknown;
  reason: unknown;
}): Promise<{ pausedAt: string; pauseType: SlaPauseType; reason: string }> {
  const { db, actor, actorName, issueId } = params;
  if (!isValidFirestoreDocId(issueId)) {
    throw new SlaEngineError('Invalid issueId.', 400);
  }
  const pauseType = sanitizePlainText(params.pauseType, 40) as SlaPauseType;
  if (!VALID_PAUSE_TYPES.has(pauseType)) {
    throw new SlaEngineError('Valid SLA pause exception type is required.', 400);
  }
  const reason = sanitizePlainText(params.reason, 500);
  if (reason.length < 10) {
    throw new SlaEngineError('Please provide a clear documented reason (at least 10 characters).', 400);
  }

  const issueRef = db.collection('issues').doc(issueId);
  const issueSnap = await issueRef.get();
  if (!issueSnap.exists) {
    throw new SlaEngineError('Complaint not found.', 404);
  }
  const issue = mapAdminDocToIssue(issueSnap.id, issueSnap.data() as Record<string, unknown>);
  assertAuthorizedSlaPauseActor(actor, issue);

  if (isIssueSlaTerminal(issue.status)) {
    throw new SlaEngineError('Cannot pause SLA on a resolved or closed complaint.', 400);
  }
  if (issue.slaPaused) {
    throw new SlaEngineError('SLA clock is already paused for this complaint.', 400);
  }

  const pausedAt = new Date().toISOString();
  const batch = db.batch();
  batch.update(issueRef, {
    slaPaused: true,
    slaPauseType: pauseType,
    slaPauseReason: reason,
    slaPausedAt: pausedAt,
    slaPausedBy: actor.uid,
    updatedAt: FieldValue.serverTimestamp(),
  });

  batch.set(issueRef.collection('history').doc(), {
    issueId,
    previousStatus: issue.status,
    newStatus: issue.status,
    changedBy: actor.uid,
    changedByName: sanitizePlainText(actorName, 120) || 'Authority',
    changedByRole: actor.role,
    remarks: `SLA paused (${pauseType}): ${reason}`,
    createdAt: FieldValue.serverTimestamp(),
  });

  batch.set(db.collection('audit_logs').doc(), {
    userId: actor.uid,
    actorName: sanitizePlainText(actorName, 120) || 'Authority',
    action: 'pause_issue_sla',
    entityType: 'issue',
    entityId: issueId,
    details: `${issue.complaintNumber}: ${pauseType} — ${reason}`,
    createdAt: FieldValue.serverTimestamp(),
  });

  await batch.commit();
  return { pausedAt, pauseType, reason };
}

export async function resumeIssueSla(params: {
  db: Firestore;
  actor: AuthorityActorContext;
  actorName: string;
  issueId: string;
  note?: unknown;
}): Promise<{ resumedAt: string; totalPausedMs: number; newDeadlineAt: string }> {
  const { db, actor, actorName, issueId } = params;
  if (!isValidFirestoreDocId(issueId)) {
    throw new SlaEngineError('Invalid issueId.', 400);
  }

  const issueRef = db.collection('issues').doc(issueId);
  const issueSnap = await issueRef.get();
  if (!issueSnap.exists) {
    throw new SlaEngineError('Complaint not found.', 404);
  }
  const issue = mapAdminDocToIssue(issueSnap.id, issueSnap.data() as Record<string, unknown>);
  assertAuthorizedSlaPauseActor(actor, issue);

  if (!issue.slaPaused) {
    throw new SlaEngineError('SLA clock is not currently paused.', 400);
  }

  const nowMs = Date.now();
  const pausedMs = issue.slaPausedAt ? Math.max(0, nowMs - Date.parse(issue.slaPausedAt)) : 0;
  const totalPausedMs = Math.max(0, (issue.slaTotalPausedMs ?? 0) + (Number.isNaN(pausedMs) ? 0 : pausedMs));
  const snapshot = issue.slaSnapshot ?? createDefaultSlaSnapshot(issue.priority, issue.createdAt);
  const newDeadlineAt = computeSlaDeadlineIso(
    issue.createdAt,
    snapshot.resolutionDeadlineHours,
    snapshot,
    snapshot.pauseStopsClock ? totalPausedMs : 0
  );

  const note = sanitizePlainText(params.note, 300) || 'SLA clock resumed.';
  const batch = db.batch();
  batch.update(issueRef, {
    slaPaused: false,
    slaPauseType: FieldValue.delete(),
    slaPauseReason: FieldValue.delete(),
    slaPausedAt: FieldValue.delete(),
    slaPausedBy: FieldValue.delete(),
    slaTotalPausedMs: totalPausedMs,
    slaDeadlineAt: newDeadlineAt,
    updatedAt: FieldValue.serverTimestamp(),
  });

  batch.set(issueRef.collection('history').doc(), {
    issueId,
    previousStatus: issue.status,
    newStatus: issue.status,
    changedBy: actor.uid,
    changedByName: sanitizePlainText(actorName, 120) || 'Authority',
    changedByRole: actor.role,
    remarks: `SLA resumed: ${note}`,
    createdAt: FieldValue.serverTimestamp(),
  });

  batch.set(db.collection('audit_logs').doc(), {
    userId: actor.uid,
    actorName: sanitizePlainText(actorName, 120) || 'Authority',
    action: 'resume_issue_sla',
    entityType: 'issue',
    entityId: issueId,
    details: `${issue.complaintNumber}: ${note}`,
    createdAt: FieldValue.serverTimestamp(),
  });

  await batch.commit();
  return { resumedAt: new Date(nowMs).toISOString(), totalPausedMs, newDeadlineAt };
}

let inflightEvaluationPromise: Promise<SlaEvaluationJobSummary> | null = null;

export interface SlaEvaluationJobSummary {
  evaluatedCount: number;
  escalationsCreated: number;
  notificationsCreated: number;
  skippedLocked: boolean;
  ranAt: string;
}

export async function runSlaEscalationJob(params: {
  db: Firestore;
  triggeredByUid: string;
  triggeredByName: string;
  nowMs?: number;
}): Promise<SlaEvaluationJobSummary> {
  if (inflightEvaluationPromise) {
    return inflightEvaluationPromise;
  }

  inflightEvaluationPromise = executeSlaEvaluationInternal(params).finally(() => {
    inflightEvaluationPromise = null;
  });

  return inflightEvaluationPromise;
}

async function executeSlaEvaluationInternal(params: {
  db: Firestore;
  triggeredByUid: string;
  triggeredByName: string;
  nowMs?: number;
}): Promise<SlaEvaluationJobSummary> {
  const { db, triggeredByUid, triggeredByName } = params;
  const nowMs = params.nowMs ?? Date.now();
  const ranAt = new Date(nowMs).toISOString();

  // Distributed lease lock in Firestore so multiple instances never double-escalate
  const lockRef = db.collection('sla_job_runs').doc('active_lock');
  try {
    const lockSnap = await lockRef.get();
    if (lockSnap.exists) {
      const expiresAtMs = Number(lockSnap.data()?.expiresAtMs ?? 0);
      if (expiresAtMs > nowMs) {
        return {
          evaluatedCount: 0,
          escalationsCreated: 0,
          notificationsCreated: 0,
          skippedLocked: true,
          ranAt,
        };
      }
    }
    await lockRef.set({
      lockedBy: triggeredByUid,
      lockedAt: ranAt,
      expiresAtMs: nowMs + 90 * 1000,
    });
  } catch (err) {
    logEvent('warn', 'SLA lock check skipped due to error', {
      error: err instanceof Error ? err.message : String(err),
    });
  }

  try {
    const [issuesSnap, authSnap, adminsSnap] = await Promise.all([
      db.collection('issues').limit(500).get(),
      db.collection('authorities').where('isActive', '==', true).limit(300).get(),
      db.collection('admins').limit(50).get(),
    ]);

    const authorities: Array<{
      uid: string;
      departmentId?: string;
      organizationId?: string;
      authorityLevel?: string;
    }> = authSnap.docs.map((d) => ({
      uid: d.id,
      ...(d.data() as Record<string, unknown>),
    }));
    const adminUids = adminsSnap.docs.map((d) => d.id);

    let evaluatedCount = 0;
    let escalationsCreated = 0;
    let notificationsCreated = 0;

    for (const docSnap of issuesSnap.docs) {
      const issue = mapAdminDocToIssue(docSnap.id, docSnap.data() as Record<string, unknown>);
      if (isIssueSlaTerminal(issue.status)) continue;

      evaluatedCount += 1;
      const sla = evaluateIssueSlaLifecycle(issue, undefined, nowMs);
      if (sla.isPaused && (issue.slaSnapshot?.pauseStopsClock ?? true)) {
        continue;
      }
      if (sla.escalationLevel === 0) continue;

      const targetLevel = sla.escalationLevel as 1 | 2 | 3;
      const escDocId = `esc-${issue.id}-L${targetLevel}`;
      const escRef = db.collection('escalations').doc(escDocId);
      const existingEsc = await escRef.get();
      if (existingEsc.exists) {
        continue; // Idempotent: never recreate same level escalation
      }

      // Determine verified hierarchy recipients (no fabricated emails/authorities)
      const recipients = new Set<string>();
      if (targetLevel === 1) {
        if (issue.assignedAuthorityId) {
          recipients.add(issue.assignedAuthorityId);
        } else if (issue.assignedDepartmentId) {
          for (const a of authorities) {
            if (
              a.departmentId === issue.assignedDepartmentId &&
              (!issue.assignedOrganizationId ||
                !a.organizationId ||
                a.organizationId === issue.assignedOrganizationId)
            ) {
              recipients.add(a.uid);
            }
          }
        }
      } else if (targetLevel === 2) {
        if (issue.assignedDepartmentId) {
          for (const a of authorities) {
            if (
              a.departmentId === issue.assignedDepartmentId &&
              a.authorityLevel === 'department_head' &&
              (!issue.assignedOrganizationId ||
                !a.organizationId ||
                a.organizationId === issue.assignedOrganizationId)
            ) {
              recipients.add(a.uid);
            }
          }
        }
      } else if (targetLevel === 3) {
        for (const uid of adminUids) {
          recipients.add(uid);
        }
      }

      const reason =
        targetLevel === 1
          ? `Level 1 SLA Warning: ${sla.percentConsumed}% of resolution window consumed.`
          : targetLevel === 2
            ? sla.ackBreached
              ? `Level 2 SLA Breach: Acknowledgement deadline exceeded.`
              : `Level 2 SLA Breach: Resolution deadline exceeded.`
            : `Level 3 Critical Escalation: Complaint remains unresolved beyond threshold.`;

      const batch = db.batch();
      batch.set(escRef, {
        id: escDocId,
        issueId: issue.id,
        complaintNumber: issue.complaintNumber,
        departmentId: issue.assignedDepartmentId || 'unassigned',
        level: targetLevel,
        reason,
        triggerType: 'sla_overdue',
        triggeredByUid,
        triggeredByName,
        status: 'open',
        createdAt: FieldValue.serverTimestamp(),
      });

      if (targetLevel >= 2) {
        batch.update(docSnap.ref, {
          escalated: true,
          escalationLevel: targetLevel,
          slaLastEvaluatedAt: ranAt,
          updatedAt: FieldValue.serverTimestamp(),
        });
      } else {
        batch.update(docSnap.ref, {
          slaLastEvaluatedAt: ranAt,
        });
      }

      for (const recipientUid of recipients) {
        const notifId = `notif-sla-${issue.id}-L${targetLevel}-${recipientUid}`.slice(0, 120);
        batch.set(db.collection('notifications').doc(notifId), {
          userId: recipientUid,
          title: `SLA Level ${targetLevel}: ${issue.complaintNumber}`,
          message: `${issue.title} — ${reason}`,
          notificationType: 'escalation',
          category: 'issues',
          issueId: issue.id,
          complaintNumber: issue.complaintNumber,
          departmentId: issue.assignedDepartmentId || '',
          destinationRoute: `/issues/${issue.id}`,
          isRead: false,
          createdAt: FieldValue.serverTimestamp(),
        });
        notificationsCreated += 1;
      }

      batch.set(db.collection('audit_logs').doc(), {
        userId: triggeredByUid,
        actorName: triggeredByName,
        action: `auto_escalate_level_${targetLevel}`,
        entityType: 'issue',
        entityId: issue.id,
        details: `${issue.complaintNumber}: ${reason}`,
        createdAt: FieldValue.serverTimestamp(),
      });

      await batch.commit();
      escalationsCreated += 1;
    }

    return {
      evaluatedCount,
      escalationsCreated,
      notificationsCreated,
      skippedLocked: false,
      ranAt,
    };
  } finally {
    await lockRef.set({ lockedBy: triggeredByUid, lockedAt: ranAt, expiresAtMs: 0 }).catch(() => {});
  }
}
