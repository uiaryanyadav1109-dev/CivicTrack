import type {
  AuthorityLevel,
  AuthorityMember,
  CivicIssue,
  Department,
  EscalationRecord,
  EscalationTriggerType,
  InspectionRecord,
  IssuePriority,
  PlatformSettings,
  UserRole,
} from '../types/civic';

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  id: 'global',
  criticalSlaHours: 48,
  highSlaHours: 120,
  mediumSlaHours: 240,
  lowSlaHours: 360,
  inactivityEscalationHours: 72,
  repeatedReopenThreshold: 2,
  autoEscalateCriticalAfterHours: 12,
  workingHoursPolicy: '24x7_calendar',
  closurePolicy: 'citizen_or_head',
  citizenConfirmationWindowHours: 72,
  categorySlaOverrides: [],
  notifyOnAssignment: true,
  notifyOnEscalation: true,
  notifyOnResolution: true,
  notifyOnReopen: true,
  updatedBy: 'system',
  updatedAt: '2026-01-10T08:00:00.000Z',
};

const FIELD_OFFICER_PERMISSIONS = [
  'view_assigned_issues',
  'acknowledge_assignment',
  'check_in_site',
  'update_issue_status',
  'record_inspection',
  'add_internal_note',
  'report_unable_to_resolve',
  'submit_resolution',
];

const AUTHORITY_OFFICER_PERMISSIONS = [
  'view_department_issues',
  'triage_complaint',
  'accept_reject_complaint',
  'assign_officer',
  'update_issue_status',
  'schedule_inspection',
  'record_inspection',
  'add_internal_note',
  'submit_resolution',
  'trigger_escalation',
];

export const AUTHORITY_PERMISSIONS_BY_LEVEL: Record<AuthorityLevel, string[]> = {
  officer: FIELD_OFFICER_PERMISSIONS,
  field_officer: FIELD_OFFICER_PERMISSIONS,
  authority_officer: AUTHORITY_OFFICER_PERMISSIONS,
  department_head: [
    ...AUTHORITY_OFFICER_PERMISSIONS,
    'reassign_officer',
    'override_priority',
    'acknowledge_escalation',
    'confirm_head_closure',
    'invite_department_officer',
    'export_department_reports',
  ],
};

export function getSlaHoursForPriority(
  priority: IssuePriority,
  settings: PlatformSettings = DEFAULT_PLATFORM_SETTINGS,
  categoryId?: string
): number {
  const override = categoryId
    ? settings.categorySlaOverrides?.find((item) => item.categoryId === categoryId)
    : undefined;
  switch (priority) {
    case 'Critical':
      return override?.criticalSlaHours ?? settings.criticalSlaHours;
    case 'High':
      return override?.highSlaHours ?? settings.highSlaHours;
    case 'Medium':
      return override?.mediumSlaHours ?? settings.mediumSlaHours;
    case 'Low':
    default:
      return override?.lowSlaHours ?? settings.lowSlaHours;
  }
}

export function getEffectiveSlaRemainingHours(
  issue: Pick<CivicIssue, 'status' | 'createdAt' | 'priority' | 'categoryId'>,
  settings: PlatformSettings = DEFAULT_PLATFORM_SETTINGS,
  nowMs = Date.now()
): { slaHours: number; elapsedHours: number; remainingHours: number; overdue: boolean } {
  const slaHours = getSlaHoursForPriority(issue.priority, settings, issue.categoryId);
  const createdMs = Date.parse(issue.createdAt);
  if (Number.isNaN(createdMs)) {
    return { slaHours, elapsedHours: 0, remainingHours: slaHours, overdue: false };
  }
  const rawHours = Math.max(0, (nowMs - createdMs) / (1000 * 60 * 60));
  // Note: working_hours_ist scales non-critical field SLA window cleanly for weekends/holidays when enabled
  const effectiveElapsed =
    settings.workingHoursPolicy === 'working_hours_ist' && issue.priority !== 'Critical'
      ? rawHours * (5 / 7)
      : rawHours;
  const remainingHours = Math.round(slaHours - effectiveElapsed);
  const isTerminal =
    issue.status === 'Resolved' ||
    issue.status === 'Awaiting Citizen Confirmation' ||
    issue.status === 'Verified' ||
    issue.status === 'Closed' ||
    issue.status === 'Rejected' ||
    issue.status === 'Duplicate';
  return {
    slaHours,
    elapsedHours: Math.round(effectiveElapsed),
    remainingHours,
    overdue: !isTerminal && effectiveElapsed > slaHours,
  };
}

export function isIssueOverdueWithSettings(
  issue: Pick<CivicIssue, 'status' | 'createdAt' | 'priority' | 'categoryId'>,
  settings: PlatformSettings = DEFAULT_PLATFORM_SETTINGS,
  nowMs = Date.now()
): boolean {
  return getEffectiveSlaRemainingHours(issue, settings, nowMs).overdue;
}

export interface EscalationCandidate {
  issueId: string;
  complaintNumber: string;
  title: string;
  departmentId: string;
  priority: IssuePriority;
  status: CivicIssue['status'];
  triggerType: EscalationTriggerType;
  recommendedLevel: 1 | 2 | 3;
  reason: string;
  hoursElapsed: number;
}

export function evaluateEscalationTriggers(
  issues: CivicIssue[],
  settings: PlatformSettings = DEFAULT_PLATFORM_SETTINGS,
  nowMs = Date.now()
): EscalationCandidate[] {
  const candidates: EscalationCandidate[] = [];

  for (const issue of issues) {
    if (
      issue.status === 'Resolved' ||
      issue.status === 'Awaiting Citizen Confirmation' ||
      issue.status === 'Verified' ||
      issue.status === 'Closed' ||
      issue.status === 'Rejected' ||
      issue.status === 'Duplicate'
    )
      continue;

    const createdMs = Date.parse(issue.createdAt);
    const updatedMs = Date.parse(issue.updatedAt || issue.createdAt);
    const ageHours = Number.isNaN(createdMs) ? 0 : Math.max(0, (nowMs - createdMs) / 3600000);
    const idleHours = Number.isNaN(updatedMs) ? ageHours : Math.max(0, (nowMs - updatedMs) / 3600000);
    const slaHours = getSlaHoursForPriority(issue.priority, settings);
    const departmentId = issue.assignedDepartmentId || 'unassigned';

    if (
      issue.priority === 'Critical' &&
      issue.status === 'Submitted' &&
      ageHours >= settings.autoEscalateCriticalAfterHours
    ) {
      candidates.push({
        issueId: issue.id,
        complaintNumber: issue.complaintNumber,
        title: issue.title,
        departmentId,
        priority: issue.priority,
        status: issue.status,
        triggerType: 'critical_unreviewed',
        recommendedLevel: 3,
        reason: `Critical complaint awaiting initial review for ${Math.round(ageHours)}h (threshold ${settings.autoEscalateCriticalAfterHours}h).`,
        hoursElapsed: Math.round(ageHours),
      });
      continue;
    }

    if ((issue.reopenCount ?? 0) >= settings.repeatedReopenThreshold) {
      candidates.push({
        issueId: issue.id,
        complaintNumber: issue.complaintNumber,
        title: issue.title,
        departmentId,
        priority: issue.priority,
        status: issue.status,
        triggerType: 'repeated_reopen',
        recommendedLevel: 3,
        reason: `Reopened ${issue.reopenCount} times by citizen (threshold ${settings.repeatedReopenThreshold}). Requires supervisor audit.`,
        hoursElapsed: Math.round(idleHours),
      });
      continue;
    }

    if (ageHours > slaHours) {
      const overshoot = ageHours - slaHours;
      candidates.push({
        issueId: issue.id,
        complaintNumber: issue.complaintNumber,
        title: issue.title,
        departmentId,
        priority: issue.priority,
        status: issue.status,
        triggerType: 'sla_overdue',
        recommendedLevel: issue.priority === 'Critical' || overshoot > 48 ? 3 : 2,
        reason: `${issue.priority} SLA (${slaHours}h) exceeded by ${Math.round(overshoot)}h.`,
        hoursElapsed: Math.round(ageHours),
      });
      continue;
    }

    if (idleHours >= settings.inactivityEscalationHours) {
      candidates.push({
        issueId: issue.id,
        complaintNumber: issue.complaintNumber,
        title: issue.title,
        departmentId,
        priority: issue.priority,
        status: issue.status,
        triggerType: 'prolonged_inactivity',
        recommendedLevel: 1,
        reason: `No operational progress recorded for ${Math.round(idleHours)}h (inactivity cap ${settings.inactivityEscalationHours}h).`,
        hoursElapsed: Math.round(idleHours),
      });
    }
  }

  return candidates.sort((a, b) => b.recommendedLevel - a.recommendedLevel || b.hoursElapsed - a.hoursElapsed);
}

export interface AuthorityMetricsSummary {
  totalAssigned: number;
  newlyAssigned: number;
  pendingInspections: number;
  inProgress: number;
  criticalCount: number;
  overdueCount: number;
  resolvedCount: number;
  avgResolutionHours: number;
  unassignedInQueue: number;
  openEscalationsCount: number;
  upcomingDeadlines: Array<{
    issueId: string;
    complaintNumber: string;
    title: string;
    deadline: string;
    priority: IssuePriority;
    hoursRemaining: number;
  }>;
  priorityDistribution: Array<{ priority: IssuePriority; count: number }>;
  geographicDistribution: Array<{ areaWard: string; total: number; criticalOrHigh: number; resolved: number }>;
  resolutionTrend: Array<{ label: string; resolved: number; opened: number }>;
}

export function computeAuthorityMetrics(params: {
  issues: CivicIssue[];
  inspections?: InspectionRecord[];
  escalations?: EscalationRecord[];
  settings?: PlatformSettings;
  departmentId?: string;
  nowMs?: number;
}): AuthorityMetricsSummary {
  const settings = params.settings ?? DEFAULT_PLATFORM_SETTINGS;
  const nowMs = params.nowMs ?? Date.now();
  const deptIssues = params.departmentId
    ? params.issues.filter((i) => i.assignedDepartmentId === params.departmentId)
    : params.issues.filter((i) => Boolean(i.assignedDepartmentId));

  const unassignedInQueue = params.issues.filter(
    (i) =>
      !i.assignedDepartmentId &&
      i.status !== 'Resolved' &&
      i.status !== 'Awaiting Citizen Confirmation' &&
      i.status !== 'Verified' &&
      i.status !== 'Closed' &&
      i.status !== 'Rejected' &&
      i.status !== 'Duplicate'
  ).length;

  const totalAssigned = deptIssues.length;
  const newlyAssigned = deptIssues.filter((i) => i.status === 'Assigned' || i.status === 'Accepted').length;
  const inProgress = deptIssues.filter((i) => i.status === 'In Progress').length;
  const criticalCount = deptIssues.filter(
    (i) =>
      i.priority === 'Critical' &&
      i.status !== 'Resolved' &&
      i.status !== 'Awaiting Citizen Confirmation' &&
      i.status !== 'Verified' &&
      i.status !== 'Closed' &&
      i.status !== 'Rejected' &&
      i.status !== 'Duplicate'
  ).length;
  const overdueCount = deptIssues.filter((i) => isIssueOverdueWithSettings(i, settings, nowMs)).length;
  const resolvedList = deptIssues.filter(
    (i) =>
      i.status === 'Resolved' ||
      i.status === 'Awaiting Citizen Confirmation' ||
      i.status === 'Verified' ||
      i.status === 'Closed'
  );
  const resolvedCount = resolvedList.length;

  const scopedInspections = (params.inspections ?? []).filter(
    (insp) => !params.departmentId || insp.departmentId === params.departmentId
  );
  const pendingInspections = scopedInspections.filter((i) => i.status === 'scheduled').length;

  const scopedEscalations = (params.escalations ?? []).filter(
    (esc) => !params.departmentId || esc.departmentId === params.departmentId
  );
  const openEscalationsCount = scopedEscalations.filter((e) => e.status !== 'resolved').length;

  const resolutionHours: number[] = [];
  for (const issue of resolvedList) {
    if (issue.resolvedAt) {
      const start = Date.parse(issue.createdAt);
      const end = Date.parse(issue.resolvedAt);
      if (!Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
        resolutionHours.push((end - start) / 3600000);
      }
    }
  }
  const avgResolutionHours =
    resolutionHours.length > 0
      ? Math.round(resolutionHours.reduce((sum, h) => sum + h, 0) / resolutionHours.length)
      : 0;

  const upcomingDeadlines = deptIssues
    .filter((i) => i.inspectionDeadline && i.status !== 'Resolved' && i.status !== 'Verified')
    .map((i) => {
      const dlMs = Date.parse(i.inspectionDeadline!);
      return {
        issueId: i.id,
        complaintNumber: i.complaintNumber,
        title: i.title,
        deadline: i.inspectionDeadline!,
        priority: i.priority,
        hoursRemaining: Number.isNaN(dlMs) ? 0 : Math.round((dlMs - nowMs) / 3600000),
      };
    })
    .sort((a, b) => a.hoursRemaining - b.hoursRemaining)
    .slice(0, 6);

  const priorityOrder: IssuePriority[] = ['Critical', 'High', 'Medium', 'Low'];
  const priorityDistribution = priorityOrder.map((priority) => ({
    priority,
    count: deptIssues.filter((i) => i.priority === priority).length,
  }));

  const geoMap = new Map<string, { total: number; criticalOrHigh: number; resolved: number }>();
  const trendMap = new Map<string, { resolved: number; opened: number }>();

  for (const issue of deptIssues) {
    const ward = issue.areaWard || 'Unassigned Ward';
    const g = geoMap.get(ward) ?? { total: 0, criticalOrHigh: 0, resolved: 0 };
    g.total += 1;
    if (issue.priority === 'Critical' || issue.priority === 'High') g.criticalOrHigh += 1;
    if (issue.status === 'Resolved' || issue.status === 'Verified') g.resolved += 1;
    geoMap.set(ward, g);

    const d = new Date(issue.createdAt);
    const label = Number.isNaN(d.getTime())
      ? 'Current'
      : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const t = trendMap.get(label) ?? { resolved: 0, opened: 0 };
    t.opened += 1;
    if (issue.status === 'Resolved' || issue.status === 'Verified') t.resolved += 1;
    trendMap.set(label, t);
  }

  return {
    totalAssigned,
    newlyAssigned,
    pendingInspections,
    inProgress,
    criticalCount,
    overdueCount,
    resolvedCount,
    avgResolutionHours,
    unassignedInQueue,
    openEscalationsCount,
    upcomingDeadlines,
    priorityDistribution,
    geographicDistribution: Array.from(geoMap.entries())
      .map(([areaWard, val]) => ({ areaWard, ...val }))
      .sort((a, b) => b.total - a.total),
    resolutionTrend: Array.from(trendMap.entries()).map(([label, val]) => ({ label, ...val })),
  };
}

export function canDepartmentHandleCategory(
  department: Pick<Department, 'id' | 'isActive' | 'authorizedCategoryIds'>,
  categoryId: string
): { allowed: boolean; reason?: string } {
  if (department.isActive === false) {
    return { allowed: false, reason: 'Selected department is deactivated and cannot accept assignments.' };
  }
  if (
    Array.isArray(department.authorizedCategoryIds) &&
    department.authorizedCategoryIds.length > 0 &&
    !department.authorizedCategoryIds.includes(categoryId)
  ) {
    return {
      allowed: false,
      reason: 'Department is not authorized for this complaint category.',
    };
  }
  return { allowed: true };
}

export function canAssignOfficerToDepartment(
  officer: Pick<AuthorityMember, 'uid' | 'departmentId' | 'organizationId' | 'isActive'>,
  targetDepartmentId: string,
  targetOrganizationId?: string
): { allowed: boolean; reason?: string } {
  if (!officer.isActive) {
    return { allowed: false, reason: 'Selected officer account is inactive.' };
  }
  if (targetOrganizationId && officer.organizationId && officer.organizationId !== targetOrganizationId) {
    return {
      allowed: false,
      reason: 'Officer belongs to a different organization and cannot be assigned across organization tenants.',
    };
  }
  if (officer.departmentId !== targetDepartmentId) {
    return {
      allowed: false,
      reason: 'Officer belongs to a different municipal department and cannot be assigned across departments.',
    };
  }
  return { allowed: true };
}

export function canDepartmentBeDeleted(
  departmentId: string,
  issues: Pick<CivicIssue, 'assignedDepartmentId'>[]
): { allowed: boolean; referencedCount: number; reason?: string } {
  const referencedCount = issues.filter((i) => i.assignedDepartmentId === departmentId).length;
  if (referencedCount > 0) {
    return {
      allowed: false,
      referencedCount,
      reason: `Department has ${referencedCount} historical or active complaint(s). Deactivate the department instead of deleting it.`,
    };
  }
  return { allowed: true, referencedCount: 0 };
}

export function isAuthorityWithinDepartment(params: {
  role: UserRole;
  actorDepartmentId?: string;
  targetDepartmentId?: string;
  actorOrganizationId?: string;
  targetOrganizationId?: string;
}): boolean {
  if (params.role === 'admin') return true;
  if (params.role !== 'authority') return false;
  if (!params.actorDepartmentId) return false;
  if (
    params.actorOrganizationId &&
    params.targetOrganizationId &&
    params.actorOrganizationId !== params.targetOrganizationId
  ) {
    return false;
  }
  // Unassigned intake complaints may be claimed/triaged into the officer's own department
  if (!params.targetDepartmentId) return true;
  return params.actorDepartmentId === params.targetDepartmentId;
}
