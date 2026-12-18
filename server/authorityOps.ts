import type {
  AuthorityLevel,
  AuthorityMember,
  CivicIssue,
  Department,
  EscalationTriggerType,
  IssuePriority,
  IssueStatus,
  PlatformSettings,
  UserRole,
} from '../src/types/civic';
import { canTransitionStatus } from '../src/utils/civicLogic';
import {
  canAssignOfficerToDepartment,
  canDepartmentBeDeleted,
  canDepartmentHandleCategory,
  isAuthorityWithinDepartment,
} from '../src/utils/authorityLogic';
import { isSafeMediaUrl, isValidFirestoreDocId, sanitizePlainText } from './validation';

export class AuthorityOpError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'AuthorityOpError';
    this.statusCode = statusCode;
  }
}

export interface AuthorityActorContext {
  uid: string;
  role: UserRole;
  organizationId?: string;
  organizationVerified?: boolean;
  departmentId?: string;
  authorityLevel?: AuthorityLevel;
  isActive?: boolean;
}

const VALID_PRIORITIES: IssuePriority[] = ['Low', 'Medium', 'High', 'Critical'];
const VALID_STATUSES: IssueStatus[] = [
  'Submitted',
  'Awaiting Authority Routing',
  'Under Review',
  'Accepted',
  'Assigned',
  'In Progress',
  'Awaiting Citizen Information',
  'Unable to Resolve',
  'Duplicate',
  'Rejected',
  'Resolved',
  'Awaiting Citizen Confirmation',
  'Verified',
  'Closed',
  'Reopened',
];

export function authorizeAuthorityIssueAction(params: {
  actor: AuthorityActorContext;
  issue: CivicIssue;
  requireDepartmentHeadForAssignment?: boolean;
  targetDepartmentId?: string;
}): void {
  const { actor, issue } = params;

  if (!isValidFirestoreDocId(issue.id)) {
    throw new AuthorityOpError('Invalid complaint identifier.', 400);
  }

  if (actor.isActive === false) {
    throw new AuthorityOpError('Your account is currently deactivated. Contact an administrator.', 403);
  }

  if (actor.role !== 'authority' && actor.role !== 'admin') {
    throw new AuthorityOpError(
      'Privilege escalation denied. Authority or Administrator access is required.',
      403
    );
  }

  if (actor.role === 'authority') {
    if (actor.organizationId && actor.organizationVerified === false) {
      throw new AuthorityOpError(
        'Your organization is not currently verified and active. Operational complaint actions are blocked.',
        403
      );
    }

    if (actor.organizationId && issue.assignedOrganizationId && actor.organizationId !== issue.assignedOrganizationId) {
      throw new AuthorityOpError(
        'Cross-organization isolation enforced: this complaint belongs to another authority organization.',
        403
      );
    }

    if (!actor.departmentId) {
      throw new AuthorityOpError(
        'Authority profile is missing an assigned department. Contact an administrator.',
        403
      );
    }

    if (
      !isAuthorityWithinDepartment({
        role: actor.role,
        actorDepartmentId: actor.departmentId,
        targetDepartmentId: issue.assignedDepartmentId,
      })
    ) {
      throw new AuthorityOpError(
        `Department isolation enforced: this complaint belongs to ${
          issue.assignedDepartmentName || issue.assignedDepartmentId
        }.`,
        403
      );
    }

    if (params.targetDepartmentId && params.targetDepartmentId !== actor.departmentId) {
      throw new AuthorityOpError(
        'Cross-department assignment denied. Authorities may only assign within their own department.',
        403
      );
    }

    if (
      params.requireDepartmentHeadForAssignment &&
      actor.authorityLevel &&
      actor.authorityLevel !== 'department_head'
    ) {
      throw new AuthorityOpError(
        'Officer assignment requires Department Head or Administrator authority.',
        403
      );
    }
  }
}

export function validateAssignmentRequest(params: {
  actor: AuthorityActorContext;
  issue: CivicIssue;
  department: Department;
  officer: AuthorityMember;
  inspectionDeadline?: unknown;
  assignmentNote?: unknown;
}): {
  departmentId: string;
  departmentName: string;
  assignedOfficerId: string;
  assignedOfficerName: string;
  inspectionDeadline?: string;
  assignmentNote?: string;
} {
  authorizeAuthorityIssueAction({
    actor: params.actor,
    issue: params.issue,
    requireDepartmentHeadForAssignment: true,
    targetDepartmentId: params.department.id,
  });

  if (params.issue.status === 'Verified') {
    throw new AuthorityOpError('Verified issues are closed and cannot be reassigned.', 400);
  }

  const deptCheck = canDepartmentHandleCategory(params.department, params.issue.categoryId);
  if (!deptCheck.allowed) {
    throw new AuthorityOpError(deptCheck.reason || 'Department cannot handle this category.', 400);
  }

  const officerCheck = canAssignOfficerToDepartment(params.officer, params.department.id);
  if (!officerCheck.allowed) {
    throw new AuthorityOpError(officerCheck.reason || 'Officer mismatch.', 400);
  }

  const deadline = sanitizePlainText(params.inspectionDeadline, 64);
  if (deadline && Number.isNaN(Date.parse(deadline))) {
    throw new AuthorityOpError('Invalid inspection deadline timestamp format.', 400);
  }

  const note = sanitizePlainText(params.assignmentNote, 800);

  return {
    departmentId: params.department.id,
    departmentName: params.department.departmentName,
    assignedOfficerId: params.officer.uid,
    assignedOfficerName: params.officer.officerName || params.officer.title || 'Field Officer',
    inspectionDeadline: deadline || undefined,
    assignmentNote: note || undefined,
  };
}

export function validateStatusAndPriorityUpdate(params: {
  actor: AuthorityActorContext;
  issue: CivicIssue;
  nextStatus: unknown;
  nextPriority: unknown;
  officialRemarks: unknown;
  priorityOverrideReason?: unknown;
  resolutionDescription?: unknown;
  afterImageUrl?: unknown;
}): {
  nextStatus: IssueStatus;
  nextPriority: IssuePriority;
  officialRemarks: string;
  priorityChanged: boolean;
  priorityOverrideReason?: string;
  resolutionDescription?: string;
} {
  authorizeAuthorityIssueAction({ actor: params.actor, issue: params.issue });

  const status = String(params.nextStatus ?? '') as IssueStatus;
  if (!VALID_STATUSES.includes(status)) {
    throw new AuthorityOpError('Invalid complaint status value.', 400);
  }

  const remarks = sanitizePlainText(params.officialRemarks, 2000);
  if (remarks.length < 3) {
    throw new AuthorityOpError('Official remarks must be at least 3 characters.', 400);
  }

  const transition = canTransitionStatus({
    role: params.actor.role,
    authorityLevel: params.actor.authorityLevel,
    currentStatus: params.issue.status,
    nextStatus: status,
    isIssueOwner: false,
    isAssignedOfficer: params.issue.assignedAuthorityId === params.actor.uid,
    remarks,
  });
  if (!transition.allowed) {
    throw new AuthorityOpError(transition.reason || 'Status transition not permitted.', 403);
  }

  const priority = String(params.nextPriority ?? params.issue.priority) as IssuePriority;
  if (!VALID_PRIORITIES.includes(priority)) {
    throw new AuthorityOpError('Invalid priority value.', 400);
  }

  const priorityChanged = priority !== params.issue.priority;
  const overrideReason = sanitizePlainText(params.priorityOverrideReason, 600);
  if (priorityChanged && overrideReason.length < 5) {
    throw new AuthorityOpError(
      'Changing official priority requires a clear justification (at least 5 characters).',
      400
    );
  }

  const resolutionDesc = sanitizePlainText(params.resolutionDescription, 2000);
  const afterImg = sanitizePlainText(params.afterImageUrl, 512);
  if (afterImg && !isSafeMediaUrl(afterImg)) {
    throw new AuthorityOpError('After-repair image URL must be an approved upload or HTTPS image.', 400);
  }
  if (status === 'Resolved') {
    if (resolutionDesc.length < 10) {
      throw new AuthorityOpError(
        'Resolving a complaint requires a detailed resolution summary (at least 10 characters).',
        400
      );
    }
    if (!afterImg && !params.issue.afterImageUrl) {
      throw new AuthorityOpError(
        'Resolving a complaint requires uploaded after-repair photographic evidence.',
        400
      );
    }
  }

  return {
    nextStatus: status,
    nextPriority: priority,
    officialRemarks: remarks,
    priorityChanged,
    priorityOverrideReason: overrideReason || undefined,
    resolutionDescription: resolutionDesc || undefined,
  };
}

export function validateInspectionSubmission(params: {
  actor: AuthorityActorContext;
  issue: CivicIssue;
  mode: 'schedule' | 'complete';
  scheduledAt?: unknown;
  findings?: unknown;
  locationObservations?: unknown;
  recommendedNextAction?: unknown;
  evidenceUrls?: unknown;
}): {
  scheduledAt: string;
  status: 'scheduled' | 'completed';
  findings?: string;
  locationObservations?: string;
  recommendedNextAction?: string;
  evidenceUrls: string[];
  marksIssueResolved: false;
} {
  authorizeAuthorityIssueAction({ actor: params.actor, issue: params.issue });

  const scheduledAt = sanitizePlainText(params.scheduledAt, 64) || new Date().toISOString();
  if (Number.isNaN(Date.parse(scheduledAt))) {
    throw new AuthorityOpError('Provide a valid scheduled date/time for the field inspection.', 400);
  }

  const findings = sanitizePlainText(params.findings, 2000);
  const locationObservations = sanitizePlainText(params.locationObservations, 600);
  const recommendedNextAction = sanitizePlainText(params.recommendedNextAction, 500);
  const evidenceUrls = Array.isArray(params.evidenceUrls)
    ? params.evidenceUrls
        .map((u) => sanitizePlainText(u, 512))
        .filter(Boolean)
        .slice(0, 5)
    : [];
  if (evidenceUrls.some((url) => !isSafeMediaUrl(url))) {
    throw new AuthorityOpError('Inspection evidence URLs must be approved uploads or HTTPS images.', 400);
  }

  if (params.mode === 'complete' && findings.length < 8) {
    throw new AuthorityOpError(
      'Completing an inspection requires detailed field findings (at least 8 characters).',
      400
    );
  }

  return {
    scheduledAt,
    status: params.mode === 'complete' ? 'completed' : 'scheduled',
    findings: findings || undefined,
    locationObservations: locationObservations || undefined,
    recommendedNextAction: recommendedNextAction || undefined,
    evidenceUrls,
    marksIssueResolved: false,
  };
}

export function validateInternalNoteSubmission(params: {
  actor: AuthorityActorContext;
  issue: CivicIssue;
  note: unknown;
  noteType?: unknown;
}): {
  note: string;
  noteType: 'assignment' | 'inspection' | 'escalation' | 'general';
} {
  authorizeAuthorityIssueAction({ actor: params.actor, issue: params.issue });

  const note = sanitizePlainText(params.note, 1500);
  if (note.length < 2) {
    throw new AuthorityOpError('Internal note cannot be empty.', 400);
  }

  const rawType = String(params.noteType ?? 'general');
  const noteType = (
    ['assignment', 'inspection', 'escalation', 'general'].includes(rawType) ? rawType : 'general'
  ) as 'assignment' | 'inspection' | 'escalation' | 'general';

  return { note, noteType };
}

export function validateEscalationSubmission(params: {
  actor: AuthorityActorContext;
  issue: CivicIssue;
  level: unknown;
  reason: unknown;
  triggerType?: unknown;
}): {
  level: 1 | 2 | 3;
  reason: string;
  triggerType: EscalationTriggerType;
} {
  authorizeAuthorityIssueAction({ actor: params.actor, issue: params.issue });

  if (params.issue.status === 'Verified' || params.issue.status === 'Resolved') {
    throw new AuthorityOpError('Resolved or Verified issues cannot be escalated.', 400);
  }

  const numericLevel = Number(params.level ?? 2);
  if (![1, 2, 3].includes(numericLevel)) {
    throw new AuthorityOpError('Escalation level must be 1, 2, or 3.', 400);
  }

  const reason = sanitizePlainText(params.reason, 600);
  if (reason.length < 5) {
    throw new AuthorityOpError('Provide a clear escalation reason (at least 5 characters).', 400);
  }

  const rawTrigger = String(params.triggerType ?? 'manual');
  const allowedTriggers: EscalationTriggerType[] = [
    'sla_overdue',
    'critical_unreviewed',
    'repeated_reopen',
    'prolonged_inactivity',
    'manual',
  ];
  const triggerType = (
    allowedTriggers.includes(rawTrigger as EscalationTriggerType) ? rawTrigger : 'manual'
  ) as EscalationTriggerType;

  return {
    level: numericLevel as 1 | 2 | 3,
    reason,
    triggerType,
  };
}

export function validateAdminDepartmentMutation(params: {
  actor: AuthorityActorContext;
  action: 'create' | 'update' | 'deactivate' | 'delete';
  departmentId?: string;
  departmentName?: unknown;
  description?: unknown;
  contactEmail?: unknown;
  issues?: CivicIssue[];
}): { valid: true } {
  if (params.actor.role !== 'admin') {
    throw new AuthorityOpError('Administrator privileges are required for department governance.', 403);
  }

  if (params.action === 'delete' && params.departmentId && params.issues) {
    const check = canDepartmentBeDeleted(params.departmentId, params.issues);
    if (!check.allowed) {
      throw new AuthorityOpError(check.reason || 'Cannot delete department with linked complaints.', 400);
    }
  }

  if (params.action === 'create' || params.action === 'update') {
    const name = sanitizePlainText(params.departmentName, 120);
    const email = sanitizePlainText(params.contactEmail, 254);
    if (name.length < 2) {
      throw new AuthorityOpError('Department name must be at least 2 characters.', 400);
    }
    if (!email.includes('@') || email.length < 5) {
      throw new AuthorityOpError('Provide a valid departmental contact email.', 400);
    }
  }

  return { valid: true };
}

export function validatePlatformSettingsInput(
  actor: AuthorityActorContext,
  body: Record<string, unknown>
): Omit<PlatformSettings, 'updatedBy' | 'updatedAt'> {
  if (actor.role !== 'admin') {
    throw new AuthorityOpError('Administrator privileges are required to modify platform settings.', 403);
  }

  const intRange = (val: unknown, name: string, min: number, max: number): number => {
    const n = Math.round(Number(val));
    if (!Number.isFinite(n) || n < min || n > max) {
      throw new AuthorityOpError(`${name} must be an integer between ${min} and ${max}.`, 400);
    }
    return n;
  };

  const rawPolicy = body.workingHoursPolicy;
  const workingHoursPolicy =
    rawPolicy === 'working_hours_ist' || rawPolicy === '24x7_calendar'
      ? rawPolicy
      : '24x7_calendar';

  const rawOverrides = Array.isArray(body.categorySlaOverrides)
    ? body.categorySlaOverrides.slice(0, 15)
    : [];
  const categorySlaOverrides = rawOverrides
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const item = entry as Record<string, unknown>;
      const categoryId = sanitizePlainText(item.categoryId, 128);
      if (!isValidFirestoreDocId(categoryId)) {
        throw new AuthorityOpError('Category SLA override contains an invalid category identifier.', 400);
      }
      return {
        categoryId,
        criticalSlaHours: intRange(item.criticalSlaHours, `${categoryId} Critical SLA hours`, 1, 720),
        highSlaHours: intRange(item.highSlaHours, `${categoryId} High SLA hours`, 1, 1440),
        mediumSlaHours: intRange(item.mediumSlaHours, `${categoryId} Medium SLA hours`, 1, 2160),
        lowSlaHours: intRange(item.lowSlaHours, `${categoryId} Low SLA hours`, 1, 4320),
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  return {
    id: 'global',
    criticalSlaHours: intRange(body.criticalSlaHours, 'Critical SLA hours', 1, 720),
    highSlaHours: intRange(body.highSlaHours, 'High SLA hours', 1, 1440),
    mediumSlaHours: intRange(body.mediumSlaHours, 'Medium SLA hours', 1, 2160),
    lowSlaHours: intRange(body.lowSlaHours, 'Low SLA hours', 1, 4320),
    inactivityEscalationHours: intRange(
      body.inactivityEscalationHours,
      'Inactivity escalation hours',
      1,
      1440
    ),
    repeatedReopenThreshold: intRange(body.repeatedReopenThreshold, 'Repeated reopen threshold', 1, 20),
    autoEscalateCriticalAfterHours: intRange(
      body.autoEscalateCriticalAfterHours,
      'Critical auto-escalation hours',
      1,
      168
    ),
    workingHoursPolicy,
    categorySlaOverrides,
    notifyOnAssignment: Boolean(body.notifyOnAssignment),
    notifyOnEscalation: Boolean(body.notifyOnEscalation),
    notifyOnResolution: Boolean(body.notifyOnResolution),
    notifyOnReopen: Boolean(body.notifyOnReopen),
  };
}

