import type {
  CivicIssue,
  EscalationRecord,
  IssuePriority,
  SlaComputedStatus,
  SlaLifecycleEvaluation,
  SlaPauseType,
  SlaPolicy,
  SlaPolicySnapshot,
} from '../types/civic';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export const SLA_PAUSE_TYPE_LABELS: Record<SlaPauseType, string> = {
  awaiting_citizen_info: 'Awaiting Citizen Information',
  external_dependency: 'Verified External Dependency',
  temporary_suspension: 'Approved Temporary Suspension',
  operational_exception: 'Documented Operational Exception',
};

/**
 * Configurable operational defaults (not official government standards).
 * Administrators can customize, enable/disable, and version policies per
 * category, priority, department, and jurisdiction.
 */
export const DEFAULT_SLA_HOURS_BY_PRIORITY: Record<
  IssuePriority,
  { ack: number; assign: number; resolve: number; l3AfterBreach: number }
> = {
  Critical: { ack: 4, assign: 8, resolve: 48, l3AfterBreach: 12 },
  High: { ack: 12, assign: 24, resolve: 120, l3AfterBreach: 24 },
  Medium: { ack: 24, assign: 48, resolve: 240, l3AfterBreach: 48 },
  Low: { ack: 48, assign: 72, resolve: 360, l3AfterBreach: 72 },
};

export function createDefaultSlaSnapshot(
  priority: IssuePriority,
  nowIso = new Date().toISOString()
): SlaPolicySnapshot {
  const d = DEFAULT_SLA_HOURS_BY_PRIORITY[priority] ?? DEFAULT_SLA_HOURS_BY_PRIORITY.Medium;
  return {
    policyId: `default-${priority.toLowerCase()}`,
    policyName: `Configurable Default (${priority})`,
    version: 1,
    acknowledgementDeadlineHours: d.ack,
    assignmentDeadlineHours: d.assign,
    resolutionDeadlineHours: d.resolve,
    level1ThresholdPercent: 75,
    level2BreachMinutes: 0,
    level3AfterBreachHours: d.l3AfterBreach,
    workingHoursPolicy: '24x7_calendar',
    workingStartHourIst: 9,
    workingEndHourIst: 18,
    holidays: [],
    pauseStopsClock: true,
    capturedAt: nowIso,
  };
}

export function resolveSlaPolicyForIssue(
  policies: SlaPolicy[],
  params: {
    categoryId?: string;
    priority: IssuePriority;
    departmentId?: string;
    stateUt?: string;
  },
  nowIso = new Date().toISOString()
): SlaPolicySnapshot {
  const active = policies.filter((p) => p.enabled);
  const scored = active
    .map((p) => {
      if (p.categoryId && p.categoryId !== params.categoryId) return null;
      if (p.priority && p.priority !== params.priority) return null;
      if (p.departmentId && p.departmentId !== params.departmentId) return null;
      if (p.stateUt && p.stateUt !== params.stateUt) return null;

      let score = 0;
      if (p.categoryId) score += 8;
      if (p.priority) score += 4;
      if (p.departmentId) score += 2;
      if (p.stateUt) score += 1;
      return { policy: p, score };
    })
    .filter((item): item is { policy: SlaPolicy; score: number } => Boolean(item))
    .sort((a, b) => b.score - a.score || b.policy.version - a.policy.version);

  const best = scored[0]?.policy;
  if (!best) {
    return createDefaultSlaSnapshot(params.priority, nowIso);
  }

  return {
    policyId: best.id,
    policyName: best.name,
    version: best.version,
    acknowledgementDeadlineHours: best.acknowledgementDeadlineHours,
    assignmentDeadlineHours: best.assignmentDeadlineHours,
    resolutionDeadlineHours: best.resolutionDeadlineHours,
    level1ThresholdPercent: best.level1ThresholdPercent,
    level2BreachMinutes: best.level2BreachMinutes,
    level3AfterBreachHours: best.level3AfterBreachHours,
    workingHoursPolicy: best.workingHoursPolicy,
    workingStartHourIst: best.workingStartHourIst,
    workingEndHourIst: best.workingEndHourIst,
    holidays: Array.isArray(best.holidays) ? [...best.holidays] : [],
    pauseStopsClock: best.pauseStopsClock,
    capturedAt: nowIso,
  };
}

function toIstParts(ms: number): { dateStr: string; dayOfWeek: number; hour: number } {
  const ist = new Date(ms + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return {
    dateStr: `${y}-${m}-${d}`,
    dayOfWeek: ist.getUTCDay(), // 0 Sun .. 6 Sat
    hour: ist.getUTCHours(),
  };
}

export function isIstWorkingHour(ms: number, snapshot: SlaPolicySnapshot): boolean {
  if (snapshot.workingHoursPolicy !== 'working_hours_ist') return true;
  const { dateStr, dayOfWeek, hour } = toIstParts(ms);
  if (dayOfWeek === 0) return false; // Sunday closed
  if (snapshot.holidays.includes(dateStr)) return false;
  const start = Math.max(0, Math.min(23, snapshot.workingStartHourIst));
  const end = Math.max(start + 1, Math.min(24, snapshot.workingEndHourIst));
  return hour >= start && hour < end;
}

export function computeElapsedSlaMs(
  startMs: number,
  endMs: number,
  snapshot: SlaPolicySnapshot,
  totalPausedMs = 0
): number {
  if (endMs <= startMs) return 0;
  let activeMs = 0;

  if (snapshot.workingHoursPolicy !== 'working_hours_ist') {
    activeMs = endMs - startMs;
  } else {
    // Step in 1-hour increments for deterministic, DST-free Asia/Kolkata calculation
    const step = 60 * 60 * 1000;
    let cursor = startMs;
    while (cursor < endMs) {
      const next = Math.min(endMs, cursor + step);
      if (isIstWorkingHour(cursor, snapshot)) {
        activeMs += next - cursor;
      }
      cursor = next;
    }
  }

  return Math.max(0, activeMs - Math.max(0, totalPausedMs));
}

export function computeSlaDeadlineIso(
  startIso: string,
  targetHours: number,
  snapshot: SlaPolicySnapshot,
  totalPausedMs = 0
): string {
  const startMs = Date.parse(startIso);
  if (Number.isNaN(startMs)) return new Date().toISOString();
  const safeHours = Math.max(1, targetHours);

  if (snapshot.workingHoursPolicy !== 'working_hours_ist') {
    return new Date(startMs + safeHours * 3600000 + Math.max(0, totalPausedMs)).toISOString();
  }

  let remainingMs = safeHours * 3600000 + Math.max(0, totalPausedMs);
  let cursor = startMs;
  const step = 60 * 60 * 1000;
  // Cap loop at 365 days to guarantee termination
  const maxCursor = startMs + 365 * 24 * step;

  while (remainingMs > 0 && cursor < maxCursor) {
    if (isIstWorkingHour(cursor, snapshot)) {
      const chunk = Math.min(step, remainingMs);
      remainingMs -= chunk;
      cursor += chunk;
    } else {
      cursor += step;
    }
  }

  return new Date(cursor).toISOString();
}

export function isIssueSlaTerminal(status: CivicIssue['status']): boolean {
  return (
    status === 'Resolved' ||
    status === 'Awaiting Citizen Confirmation' ||
    status === 'Verified' ||
    status === 'Closed' ||
    status === 'Rejected' ||
    status === 'Duplicate'
  );
}

export function evaluateIssueSlaLifecycle(
  issue: CivicIssue,
  snapshotOverride?: SlaPolicySnapshot,
  nowMs = Date.now()
): SlaLifecycleEvaluation {
  const snapshot =
    issue.slaSnapshot ??
    snapshotOverride ??
    createDefaultSlaSnapshot(issue.priority, issue.createdAt);

  const submittedMs = Date.parse(issue.createdAt);
  const safeSubmittedMs = Number.isNaN(submittedMs) ? nowMs : submittedMs;
  const isCompleted = isIssueSlaTerminal(issue.status);
  const isPaused = Boolean(issue.slaPaused) && !isCompleted;

  const basePausedMs = Math.max(0, issue.slaTotalPausedMs ?? 0);
  const activePauseMs =
    isPaused && snapshot.pauseStopsClock && issue.slaPausedAt
      ? Math.max(0, nowMs - Date.parse(issue.slaPausedAt))
      : 0;
  const totalPausedMs = basePausedMs + (Number.isNaN(activePauseMs) ? 0 : activePauseMs);

  const ackDeadlineAt =
    issue.slaAckDeadlineAt ??
    computeSlaDeadlineIso(issue.createdAt, snapshot.acknowledgementDeadlineHours, snapshot, totalPausedMs);
  const assignDeadlineAt =
    issue.slaAssignDeadlineAt ??
    computeSlaDeadlineIso(issue.createdAt, snapshot.assignmentDeadlineHours, snapshot, totalPausedMs);
  const resolutionDeadlineAt =
    issue.slaDeadlineAt && totalPausedMs === 0
      ? issue.slaDeadlineAt
      : computeSlaDeadlineIso(issue.createdAt, snapshot.resolutionDeadlineHours, snapshot, totalPausedMs);

  const endMs =
    isCompleted && issue.resolvedAt
      ? Date.parse(issue.resolvedAt) || nowMs
      : nowMs;

  const targetMs = Math.max(1, snapshot.resolutionDeadlineHours * 3600000);
  const elapsedMs = computeElapsedSlaMs(
    safeSubmittedMs,
    endMs,
    snapshot,
    snapshot.pauseStopsClock ? totalPausedMs : 0
  );
  const remainingMs = targetMs - elapsedMs;
  const percentConsumed = Math.min(999, Math.max(0, Math.round((elapsedMs / targetMs) * 100)));

  const ackDone = Boolean(issue.acknowledgedAt || issue.acknowledgedByOfficerAt || issue.status !== 'Submitted');
  const ackDeadlineMs = Date.parse(ackDeadlineAt);
  const ackBreached = !isCompleted && !isPaused && !ackDone && !Number.isNaN(ackDeadlineMs) && nowMs > ackDeadlineMs;

  let breachStatus: SlaComputedStatus = 'on_track';
  if (isCompleted) {
    breachStatus = 'completed';
  } else if (isPaused) {
    breachStatus = 'paused';
  } else if (remainingMs < 0 || ackBreached) {
    breachStatus = 'breached';
  } else if (percentConsumed >= snapshot.level1ThresholdPercent) {
    breachStatus = 'approaching';
  }

  let escalationLevel: 0 | 1 | 2 | 3 = issue.escalationLevel ?? 0;
  if (!isCompleted && !isPaused) {
    const breachHours = remainingMs < 0 ? Math.abs(remainingMs) / 3600000 : 0;
    if (remainingMs < 0 && breachHours >= snapshot.level3AfterBreachHours) {
      escalationLevel = Math.max(escalationLevel, 3) as 0 | 1 | 2 | 3;
    } else if (remainingMs < -snapshot.level2BreachMinutes * 60000 || ackBreached) {
      escalationLevel = Math.max(escalationLevel, 2) as 0 | 1 | 2 | 3;
    } else if (percentConsumed >= snapshot.level1ThresholdPercent) {
      escalationLevel = Math.max(escalationLevel, 1) as 0 | 1 | 2 | 3;
    }
  }

  return {
    issueId: issue.id,
    submittedAt: issue.createdAt,
    acknowledgedAt: issue.acknowledgedAt ?? issue.acknowledgedByOfficerAt,
    assignedAt: issue.assignedAt,
    workStartedAt: issue.workStartedAt,
    resolvedAt: issue.resolvedAt,
    verifiedAt: issue.verificationDate,
    closedAt: issue.status === 'Closed' ? issue.updatedAt : undefined,
    ackDeadlineAt,
    assignDeadlineAt,
    resolutionDeadlineAt,
    elapsedMs,
    remainingMs,
    targetMs,
    percentConsumed,
    breachStatus,
    ackBreached,
    escalationLevel,
    isPaused,
    pauseType: issue.slaPauseType,
    pauseReason: issue.slaPauseReason,
    pausedAt: issue.slaPausedAt,
    totalPausedMs,
  };
}

export function formatSlaDuration(ms: number): string {
  const abs = Math.abs(ms);
  const totalMinutes = Math.floor(abs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function formatIstDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return (
    new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d) + ' IST'
  );
}

export interface SlaDashboardSummary {
  totalActiveSlas: number;
  approachingDeadlines: number;
  overdueComplaints: number;
  escalatedComplaints: number;
  pausedComplaints: number;
  avgResolutionHours: number;
  compliancePercent: number;
  byEscalationLevel: Array<{ level: string; count: number }>;
  byCategory: Array<{ category: string; active: number; breached: number }>;
  items: Array<{
    issue: CivicIssue;
    sla: SlaLifecycleEvaluation;
    openEscalations: EscalationRecord[];
  }>;
}

export function buildSlaDashboardSummary(
  issues: CivicIssue[],
  escalations: EscalationRecord[],
  nowMs = Date.now()
): SlaDashboardSummary {
  let totalActiveSlas = 0;
  let approachingDeadlines = 0;
  let overdueComplaints = 0;
  let escalatedComplaints = 0;
  let pausedComplaints = 0;
  let resolvedCount = 0;
  let resolvedWithinSla = 0;
  let totalResolvedHours = 0;

  const escByIssue = new Map<string, EscalationRecord[]>();
  for (const e of escalations) {
    const list = escByIssue.get(e.issueId) ?? [];
    list.push(e);
    escByIssue.set(e.issueId, list);
  }

  const levelCounts = new Map<number, number>([
    [1, 0],
    [2, 0],
    [3, 0],
  ]);
  const catStats = new Map<string, { active: number; breached: number }>();
  const items: SlaDashboardSummary['items'] = [];

  for (const issue of issues) {
    const sla = evaluateIssueSlaLifecycle(issue, undefined, nowMs);
    const openEscalations = (escByIssue.get(issue.id) ?? []).filter((e) => e.status !== 'resolved');

    if (sla.breachStatus !== 'completed') {
      totalActiveSlas += 1;
      if (sla.breachStatus === 'approaching') approachingDeadlines += 1;
      if (sla.breachStatus === 'breached') overdueComplaints += 1;
      if (sla.breachStatus === 'paused') pausedComplaints += 1;
      if (issue.escalated || sla.escalationLevel > 0 || openEscalations.length > 0) {
        escalatedComplaints += 1;
      }
      if (sla.escalationLevel > 0) {
        levelCounts.set(sla.escalationLevel, (levelCounts.get(sla.escalationLevel) ?? 0) + 1);
      }

      const catKey = issue.categoryName || issue.categoryId || 'Other';
      const curCat = catStats.get(catKey) ?? { active: 0, breached: 0 };
      curCat.active += 1;
      if (sla.breachStatus === 'breached') curCat.breached += 1;
      catStats.set(catKey, curCat);
    } else if (issue.resolvedAt) {
      resolvedCount += 1;
      const hrs = sla.elapsedMs / 3600000;
      totalResolvedHours += hrs;
      if (sla.remainingMs >= 0) resolvedWithinSla += 1;
    }

    items.push({ issue, sla, openEscalations });
  }

  items.sort((a, b) => {
    const rank = (s: SlaComputedStatus) =>
      s === 'breached' ? 0 : s === 'approaching' ? 1 : s === 'paused' ? 2 : s === 'on_track' ? 3 : 4;
    return rank(a.sla.breachStatus) - rank(b.sla.breachStatus) || a.sla.remainingMs - b.sla.remainingMs;
  });

  return {
    totalActiveSlas,
    approachingDeadlines,
    overdueComplaints,
    escalatedComplaints,
    pausedComplaints,
    avgResolutionHours: resolvedCount > 0 ? Math.round((totalResolvedHours / resolvedCount) * 10) / 10 : 0,
    compliancePercent: resolvedCount > 0 ? Math.round((resolvedWithinSla / resolvedCount) * 100) : 100,
    byEscalationLevel: [
      { level: 'Level 1 (Approaching)', count: levelCounts.get(1) ?? 0 },
      { level: 'Level 2 (Dept Head)', count: levelCounts.get(2) ?? 0 },
      { level: 'Level 3 (Admin)', count: levelCounts.get(3) ?? 0 },
    ],
    byCategory: Array.from(catStats.entries())
      .map(([category, v]) => ({ category, ...v }))
      .sort((a, b) => b.breached - a.breached || b.active - a.active),
    items,
  };
}
