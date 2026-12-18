import type {
  AdminAnalyticsPayload,
  AnalyticsFilterState,
  AnalyticsKpiSummary,
  AreaSummaryStat,
  AuthorityMember,
  CategoryAnalyticsRow,
  CivicIssue,
  Department,
  DepartmentPerformanceRow,
  IssueCategory,
  IssuePriority,
  IssueStatus,
  OfficerPerformanceRow,
  PriorityAnalyticsRow,
  PublicResolvedSample,
  PublicTransparencyPayload,
  RecurringHotspotTrend,
  PlatformSettings,
  TrendBucketPoint,
  TrendGranularity,
} from '../types/civic';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_DEPARTMENTS,
  ISSUE_PRIORITIES,
  ISSUE_STATUS_PIPELINE,
} from './civicLogic';
import { DEFAULT_PLATFORM_SETTINGS, isIssueOverdueWithSettings } from './authorityLogic';
import { haversineDistanceMeters } from './geoLogic';

export const DEFAULT_ANALYTICS_FILTERS: AnalyticsFilterState = {
  datePreset: 'all',
  fromDate: '',
  toDate: '',
  departmentId: 'all',
  categoryId: 'all',
  status: 'all',
  priority: 'all',
  areaWard: 'all',
  stateUt: 'all',
  officerId: 'all',
  granularity: 'monthly',
};

const SEVERITY_WEIGHTS: Record<IssuePriority, number> = {
  Critical: 4,
  High: 2,
  Medium: 1,
  Low: 0.5,
};

export function normalizeAnalyticsFilters(
  raw?: Partial<AnalyticsFilterState>
): AnalyticsFilterState {
  const datePreset =
    raw?.datePreset && ['7d', '30d', '90d', '365d', 'all', 'custom'].includes(raw.datePreset)
      ? raw.datePreset
      : 'all';
  const granularity =
    raw?.granularity && ['daily', 'weekly', 'monthly', 'yearly'].includes(raw.granularity)
      ? raw.granularity
      : 'monthly';

  return {
    datePreset,
    fromDate: typeof raw?.fromDate === 'string' ? raw.fromDate.slice(0, 20) : '',
    toDate: typeof raw?.toDate === 'string' ? raw.toDate.slice(0, 20) : '',
    departmentId: typeof raw?.departmentId === 'string' && raw.departmentId ? raw.departmentId : 'all',
    categoryId: typeof raw?.categoryId === 'string' && raw.categoryId ? raw.categoryId : 'all',
    status: typeof raw?.status === 'string' && raw.status ? raw.status : 'all',
    priority: typeof raw?.priority === 'string' && raw.priority ? raw.priority : 'all',
    areaWard: typeof raw?.areaWard === 'string' && raw.areaWard ? raw.areaWard : 'all',
    stateUt: typeof raw?.stateUt === 'string' && raw.stateUt ? raw.stateUt : 'all',
    officerId: typeof raw?.officerId === 'string' && raw.officerId ? raw.officerId : 'all',
    granularity,
  };
}

export interface ResolvedDateWindow {
  fromMs: number | null;
  toMs: number | null;
  prevFromMs: number | null;
  prevToMs: number | null;
  periodLabel: string;
  comparisonLabel: string;
}

export function resolveDateWindow(
  filters: Pick<AnalyticsFilterState, 'datePreset' | 'fromDate' | 'toDate'>,
  nowMs = Date.now()
): ResolvedDateWindow {
  const dayMs = 24 * 60 * 60 * 1000;

  if (filters.datePreset === 'custom') {
    const parsedFrom = filters.fromDate ? Date.parse(`${filters.fromDate}T00:00:00.000Z`) : NaN;
    const parsedTo = filters.toDate ? Date.parse(`${filters.toDate}T23:59:59.999Z`) : NaN;
    const fromMs = Number.isNaN(parsedFrom) ? null : parsedFrom;
    const toMs = Number.isNaN(parsedTo) ? null : parsedTo;

    if (fromMs !== null && toMs !== null && toMs >= fromMs) {
      const span = Math.max(dayMs, toMs - fromMs);
      return {
        fromMs,
        toMs,
        prevFromMs: fromMs - span,
        prevToMs: fromMs - 1,
        periodLabel: `${filters.fromDate} to ${filters.toDate}`,
        comparisonLabel: 'Preceding equal-length window',
      };
    }

    return {
      fromMs,
      toMs,
      prevFromMs: null,
      prevToMs: null,
      periodLabel:
        fromMs !== null
          ? `From ${filters.fromDate}`
          : toMs !== null
          ? `Through ${filters.toDate}`
          : 'Custom range',
      comparisonLabel: 'Open-ended custom range (no prior period delta)',
    };
  }

  if (filters.datePreset === 'all') {
    return {
      fromMs: null,
      toMs: null,
      prevFromMs: null,
      prevToMs: null,
      periodLabel: 'All Recorded History',
      comparisonLabel: 'All-time scope (no prior period comparison)',
    };
  }

  const days =
    filters.datePreset === '7d'
      ? 7
      : filters.datePreset === '30d'
      ? 30
      : filters.datePreset === '90d'
      ? 90
      : 365;
  const span = days * dayMs;
  const toMs = nowMs;
  const fromMs = toMs - span;

  return {
    fromMs,
    toMs,
    prevFromMs: fromMs - span,
    prevToMs: fromMs - 1,
    periodLabel: `Last ${days} Days`,
    comparisonLabel: `Prior ${days} Days`,
  };
}

export function isResolvedStatus(status: IssueStatus): boolean {
  return status === 'Resolved' || status === 'Verified';
}

export function filterIssuesForAnalytics(
  issues: CivicIssue[],
  filters: AnalyticsFilterState,
  options: { nowMs?: number; allowOfficerFilter?: boolean } = {}
): CivicIssue[] {
  const nowMs = options.nowMs ?? Date.now();
  const window = resolveDateWindow(filters, nowMs);

  return issues.filter((issue) => {
    const createdMs = Date.parse(issue.createdAt);
    if (window.fromMs !== null && !Number.isNaN(createdMs) && createdMs < window.fromMs) {
      return false;
    }
    if (window.toMs !== null && !Number.isNaN(createdMs) && createdMs > window.toMs) {
      return false;
    }
    if (filters.departmentId !== 'all' && issue.assignedDepartmentId !== filters.departmentId) {
      return false;
    }
    if (filters.categoryId !== 'all' && issue.categoryId !== filters.categoryId) {
      return false;
    }
    if (filters.status !== 'all' && issue.status !== filters.status) {
      return false;
    }
    if (filters.priority !== 'all' && issue.priority !== filters.priority) {
      return false;
    }
    if (filters.areaWard !== 'all' && (issue.areaWard || 'Unassigned Ward') !== filters.areaWard) {
      return false;
    }
    if (
      filters.stateUt &&
      filters.stateUt !== 'all' &&
      (issue.stateUt || '').toLowerCase() !== filters.stateUt.toLowerCase()
    ) {
      return false;
    }
    if (
      options.allowOfficerFilter &&
      filters.officerId !== 'all' &&
      issue.assignedAuthorityId !== filters.officerId
    ) {
      return false;
    }
    return true;
  });
}

function computePercentDelta(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export function getResolutionHours(issue: CivicIssue): number | null {
  if (!isResolvedStatus(issue.status) || !issue.resolvedAt) return null;
  const start = Date.parse(issue.createdAt);
  const end = Date.parse(issue.resolvedAt);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return Number(((end - start) / 3600000).toFixed(1));
}

export function computeExecutiveKpis(params: {
  allIssues: CivicIssue[];
  filteredIssues: CivicIssue[];
  filters: AnalyticsFilterState;
  settings?: PlatformSettings;
  nowMs?: number;
}): AnalyticsKpiSummary {
  const nowMs = params.nowMs ?? Date.now();
  const settings = params.settings ?? DEFAULT_PLATFORM_SETTINGS;
  const window = resolveDateWindow(params.filters, nowMs);
  const list = params.filteredIssues;

  const totalComplaints = list.length;
  const resolvedComplaints = list.filter((i) => isResolvedStatus(i.status)).length;
  const verifiedComplaints = list.filter((i) => i.status === 'Verified').length;
  const inProgressComplaints = list.filter((i) => i.status === 'In Progress').length;
  const reopenedComplaints = list.filter(
    (i) => i.status === 'Reopened' || (i.reopenCount ?? 0) > 0
  ).length;
  const pendingComplaints = list.filter((i) =>
    ['Submitted', 'Under Review', 'Assigned', 'Reopened'].includes(i.status)
  ).length;
  const openComplaints = totalComplaints - resolvedComplaints;
  const overdueComplaints = list.filter((i) =>
    isIssueOverdueWithSettings(i, settings, nowMs)
  ).length;
  const criticalComplaints = list.filter(
    (i) => i.priority === 'Critical' && !isResolvedStatus(i.status)
  ).length;

  const durations: number[] = [];
  for (const issue of list) {
    const hrs = getResolutionHours(issue);
    if (hrs !== null) durations.push(hrs);
  }
  const avgResolutionHours =
    durations.length > 0
      ? Math.round(durations.reduce((acc, v) => acc + v, 0) / durations.length)
      : 0;

  const resolutionSuccessRatePercent =
    totalComplaints > 0 ? Math.round((resolvedComplaints / totalComplaints) * 100) : 0;

  // Citizen satisfaction proxy: proportion of resolved issues confirmed/verified by citizens
  const citizenSatisfactionRatePercent =
    resolvedComplaints > 0 ? Math.round((verifiedComplaints / resolvedComplaints) * 100) : null;

  const periodReceived = totalComplaints;
  const periodResolved = resolvedComplaints;

  let periodReceivedDeltaPercent: number | null = null;
  let periodResolvedDeltaPercent: number | null = null;

  if (window.prevFromMs !== null && window.prevToMs !== null) {
    const nonDateFilters: AnalyticsFilterState = {
      ...params.filters,
      datePreset: 'all',
      fromDate: '',
      toDate: '',
    };
    const attributeMatched = filterIssuesForAnalytics(params.allIssues, nonDateFilters, { nowMs });
    const prevReceived = attributeMatched.filter((i) => {
      const ms = Date.parse(i.createdAt);
      return !Number.isNaN(ms) && ms >= window.prevFromMs! && ms <= window.prevToMs!;
    }).length;
    const prevResolved = attributeMatched.filter((i) => {
      if (!isResolvedStatus(i.status)) return false;
      const ms = Date.parse(i.resolvedAt || i.updatedAt || i.createdAt);
      return !Number.isNaN(ms) && ms >= window.prevFromMs! && ms <= window.prevToMs!;
    }).length;

    periodReceivedDeltaPercent = computePercentDelta(periodReceived, prevReceived);
    periodResolvedDeltaPercent = computePercentDelta(periodResolved, prevResolved);
  }

  return {
    totalComplaints,
    openComplaints,
    resolvedComplaints,
    pendingComplaints,
    inProgressComplaints,
    verifiedComplaints,
    reopenedComplaints,
    overdueComplaints,
    criticalComplaints,
    avgResolutionHours,
    resolutionSuccessRatePercent,
    citizenSatisfactionRatePercent,
    periodReceived,
    periodResolved,
    periodReceivedDeltaPercent,
    periodResolvedDeltaPercent,
    periodLabel: window.periodLabel,
  };
}

function getBucketKeyAndLabel(
  isoDate: string,
  granularity: TrendGranularity
): { key: string; label: string } | null {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return null;

  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');

  if (granularity === 'yearly') {
    return { key: String(year), label: String(year) };
  }
  if (granularity === 'monthly') {
    const label = date.toLocaleDateString('en-US', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    });
    return { key: `${year}-${month}`, label };
  }
  if (granularity === 'weekly') {
    const tmp = new Date(Date.UTC(year, date.getUTCMonth(), date.getUTCDate()));
    const dayNum = tmp.getUTCDay() || 7;
    tmp.setUTCDate(tmp.getUTCDate() - dayNum + 1);
    const wY = tmp.getUTCFullYear();
    const wM = String(tmp.getUTCMonth() + 1).padStart(2, '0');
    const wD = String(tmp.getUTCDate()).padStart(2, '0');
    return {
      key: `${wY}-${wM}-${wD}`,
      label: `Wk ${wM}/${wD}`,
    };
  }
  return {
    key: `${year}-${month}-${day}`,
    label: `${month}/${day}`,
  };
}

export function buildTrendSeries(
  issues: CivicIssue[],
  granularity: TrendGranularity
): TrendBucketPoint[] {
  const map = new Map<
    string,
    { label: string; reported: number; resolved: number; reopened: number; unresolved: number }
  >();

  for (const issue of issues) {
    const createdBucket = getBucketKeyAndLabel(issue.createdAt, granularity);
    if (createdBucket) {
      const entry = map.get(createdBucket.key) ?? {
        label: createdBucket.label,
        reported: 0,
        resolved: 0,
        reopened: 0,
        unresolved: 0,
      };
      entry.reported += 1;
      if (issue.status === 'Reopened' || (issue.reopenCount ?? 0) > 0) {
        entry.reopened += 1;
      }
      if (!isResolvedStatus(issue.status)) {
        entry.unresolved += 1;
      }
      map.set(createdBucket.key, entry);
    }

    if (isResolvedStatus(issue.status)) {
      const resolvedBucket = getBucketKeyAndLabel(
        issue.resolvedAt || issue.updatedAt || issue.createdAt,
        granularity
      );
      if (resolvedBucket) {
        const entry = map.get(resolvedBucket.key) ?? {
          label: resolvedBucket.label,
          reported: 0,
          resolved: 0,
          reopened: 0,
          unresolved: 0,
        };
        entry.resolved += 1;
        map.set(resolvedBucket.key, entry);
      }
    }
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-18)
    .map(([key, v]) => ({
      key,
      label: v.label,
      reported: v.reported,
      resolved: v.resolved,
      reopened: v.reopened,
      pendingAtSnapshot: v.unresolved,
    }));
}

export function computeCategoryAnalytics(
  issues: CivicIssue[],
  categories: IssueCategory[] = DEFAULT_CATEGORIES,
  settings: PlatformSettings = DEFAULT_PLATFORM_SETTINGS,
  nowMs = Date.now()
): CategoryAnalyticsRow[] {
  const catMap = new Map<
    string,
    {
      categoryId: string;
      categoryName: string;
      total: number;
      resolved: number;
      pending: number;
      overdue: number;
      durations: number[];
    }
  >();

  for (const cat of categories) {
    catMap.set(cat.id, {
      categoryId: cat.id,
      categoryName: cat.name,
      total: 0,
      resolved: 0,
      pending: 0,
      overdue: 0,
      durations: [],
    });
  }

  for (const issue of issues) {
    const key = issue.categoryId || issue.categoryName || 'other';
    const row = catMap.get(key) ?? {
      categoryId: key,
      categoryName: issue.categoryName || key,
      total: 0,
      resolved: 0,
      pending: 0,
      overdue: 0,
      durations: [],
    };
    row.total += 1;
    if (isResolvedStatus(issue.status)) {
      row.resolved += 1;
      const hrs = getResolutionHours(issue);
      if (hrs !== null) row.durations.push(hrs);
    } else {
      row.pending += 1;
      if (isIssueOverdueWithSettings(issue, settings, nowMs)) {
        row.overdue += 1;
      }
    }
    catMap.set(key, row);
  }

  return Array.from(catMap.values())
    .filter((r) => r.total > 0)
    .map((r) => ({
      categoryId: r.categoryId,
      categoryName: r.categoryName,
      total: r.total,
      resolved: r.resolved,
      pending: r.pending,
      overdue: r.overdue,
      avgResolutionHours:
        r.durations.length > 0
          ? Math.round(r.durations.reduce((a, b) => a + b, 0) / r.durations.length)
          : 0,
      resolutionRatePercent: r.total > 0 ? Math.round((r.resolved / r.total) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export function computePriorityAnalytics(
  issues: CivicIssue[],
  settings: PlatformSettings = DEFAULT_PLATFORM_SETTINGS,
  nowMs = Date.now()
): PriorityAnalyticsRow[] {
  return ISSUE_PRIORITIES.map((priority) => {
    const subset = issues.filter((i) => i.priority === priority);
    return {
      priority,
      count: subset.length,
      resolvedCount: subset.filter((i) => isResolvedStatus(i.status)).length,
      overdueCount: subset.filter((i) => isIssueOverdueWithSettings(i, settings, nowMs)).length,
    };
  });
}

export function computeDepartmentPerformance(params: {
  issues: CivicIssue[];
  departments?: Department[];
  authorities?: AuthorityMember[];
  settings?: PlatformSettings;
  nowMs?: number;
}): DepartmentPerformanceRow[] {
  const nowMs = params.nowMs ?? Date.now();
  const settings = params.settings ?? DEFAULT_PLATFORM_SETTINGS;
  const departments = params.departments?.length ? params.departments : DEFAULT_DEPARTMENTS;
  const authorities = params.authorities ?? [];
  const totalDeptAssigned = params.issues.filter((i) => Boolean(i.assignedDepartmentId)).length;

  return departments
    .map((dept) => {
      const deptIssues = params.issues.filter((i) => i.assignedDepartmentId === dept.id);
      const totalAssigned = deptIssues.length;
      const resolvedList = deptIssues.filter((i) => isResolvedStatus(i.status));
      const resolvedCount = resolvedList.length;
      const pendingCount = totalAssigned - resolvedCount;
      const overdueCount = deptIssues.filter((i) =>
        isIssueOverdueWithSettings(i, settings, nowMs)
      ).length;

      const durations: number[] = [];
      let severityWeightedLoad = 0;
      let criticalOrHighCount = 0;
      for (const issue of deptIssues) {
        severityWeightedLoad += SEVERITY_WEIGHTS[issue.priority] ?? 1;
        if (issue.priority === 'Critical' || issue.priority === 'High') {
          criticalOrHighCount += 1;
        }
        const hrs = getResolutionHours(issue);
        if (hrs !== null) durations.push(hrs);
      }

      const avgResolutionHours =
        durations.length > 0
          ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
          : 0;
      const resolutionRatePercent =
        totalAssigned > 0 ? Math.round((resolvedCount / totalAssigned) * 100) : 0;
      const workloadSharePercent =
        totalDeptAssigned > 0 ? Math.round((totalAssigned / totalDeptAssigned) * 100) : 0;
      const activeOfficers = authorities.filter(
        (a) => a.departmentId === dept.id && a.isActive
      ).length;

      const contextNote =
        totalAssigned === 0
          ? 'No assigned complaints in current filter window.'
          : `${criticalOrHighCount}/${totalAssigned} high/critical cases · complexity score ${severityWeightedLoad.toFixed(1)} (interpret resolution speed alongside case severity).`;

      return {
        departmentId: dept.id,
        departmentName: dept.departmentName,
        totalAssigned,
        resolvedCount,
        pendingCount,
        overdueCount,
        avgResolutionHours,
        resolutionRatePercent,
        severityWeightedLoad: Number(severityWeightedLoad.toFixed(1)),
        workloadSharePercent,
        activeOfficers,
        contextNote,
      };
    })
    .sort((a, b) => b.totalAssigned - a.totalAssigned);
}

export function computeOfficerPerformance(params: {
  issues: CivicIssue[];
  authorities: AuthorityMember[];
  departments?: Department[];
  settings?: PlatformSettings;
  allowedDepartmentId?: string;
  nowMs?: number;
}): OfficerPerformanceRow[] {
  const nowMs = params.nowMs ?? Date.now();
  const settings = params.settings ?? DEFAULT_PLATFORM_SETTINGS;
  const departments = params.departments?.length ? params.departments : DEFAULT_DEPARTMENTS;

  const deptNameById = new Map(departments.map((d) => [d.id, d.departmentName]));

  const officerMap = new Map<
    string,
    {
      officerId: string;
      officerName: string;
      departmentId: string;
      authorityLevel: AuthorityMember['authorityLevel'];
    }
  >();

  for (const auth of params.authorities) {
    if (!auth.isActive) continue;
    if (params.allowedDepartmentId && auth.departmentId !== params.allowedDepartmentId) continue;
    officerMap.set(auth.uid, {
      officerId: auth.uid,
      officerName: auth.officerName || auth.title || 'Field Officer',
      departmentId: auth.departmentId,
      authorityLevel: auth.authorityLevel,
    });
  }

  for (const issue of params.issues) {
    if (!issue.assignedAuthorityId) continue;
    if (
      params.allowedDepartmentId &&
      issue.assignedDepartmentId !== params.allowedDepartmentId
    ) {
      continue;
    }
    if (!officerMap.has(issue.assignedAuthorityId)) {
      officerMap.set(issue.assignedAuthorityId, {
        officerId: issue.assignedAuthorityId,
        officerName: issue.assignedOfficerName || 'Assigned Officer',
        departmentId: issue.assignedDepartmentId || 'unassigned',
        authorityLevel: 'officer',
      });
    }
  }

  const scopedTotalAssigned = Array.from(officerMap.keys()).reduce(
    (sum, uid) =>
      sum + params.issues.filter((i) => i.assignedAuthorityId === uid).length,
    0
  );

  return Array.from(officerMap.values())
    .map((officer) => {
      const assigned = params.issues.filter(
        (i) =>
          i.assignedAuthorityId === officer.officerId &&
          (!params.allowedDepartmentId || i.assignedDepartmentId === params.allowedDepartmentId)
      );
      const completed = assigned.filter((i) => isResolvedStatus(i.status));
      const pending = assigned.length - completed.length;
      const overdue = assigned.filter((i) =>
        isIssueOverdueWithSettings(i, settings, nowMs)
      ).length;
      const durations: number[] = [];
      let latestMs = 0;

      for (const issue of assigned) {
        const hrs = getResolutionHours(issue);
        if (hrs !== null) durations.push(hrs);
        const ts = Date.parse(issue.updatedAt || issue.createdAt);
        if (!Number.isNaN(ts) && ts > latestMs) latestMs = ts;
      }

      return {
        officerId: officer.officerId,
        officerName: officer.officerName,
        departmentId: officer.departmentId,
        departmentName: deptNameById.get(officer.departmentId) || officer.departmentId,
        authorityLevel: officer.authorityLevel,
        assignedCount: assigned.length,
        completedCount: completed.length,
        pendingCount: pending,
        overdueCount: overdue,
        avgHandlingHours:
          durations.length > 0
            ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
            : 0,
        workloadPercent:
          scopedTotalAssigned > 0
            ? Math.round((assigned.length / scopedTotalAssigned) * 100)
            : 0,
        recentActivityAt: latestMs > 0 ? new Date(latestMs).toISOString() : null,
      };
    })
    .sort((a, b) => b.assignedCount - a.assignedCount || a.officerName.localeCompare(b.officerName));
}

export function computePublicAreaStats(
  issues: CivicIssue[],
  settings: PlatformSettings = DEFAULT_PLATFORM_SETTINGS,
  nowMs = Date.now()
): AreaSummaryStat[] {
  const areaMap = new Map<
    string,
    {
      total: number;
      resolved: number;
      pending: number;
      criticalOrHigh: number;
      overdue: number;
      catCounts: Map<string, number>;
      latSum: number;
      lngSum: number;
      coordCount: number;
    }
  >();

  for (const issue of issues) {
    const ward = issue.areaWard || 'Unassigned Ward';
    const entry = areaMap.get(ward) ?? {
      total: 0,
      resolved: 0,
      pending: 0,
      criticalOrHigh: 0,
      overdue: 0,
      catCounts: new Map<string, number>(),
      latSum: 0,
      lngSum: 0,
      coordCount: 0,
    };

    entry.total += 1;
    if (isResolvedStatus(issue.status)) {
      entry.resolved += 1;
    } else {
      entry.pending += 1;
    }
    if (issue.priority === 'Critical' || issue.priority === 'High') {
      entry.criticalOrHigh += 1;
    }
    if (isIssueOverdueWithSettings(issue, settings, nowMs)) {
      entry.overdue += 1;
    }
    entry.catCounts.set(
      issue.categoryName || 'Other',
      (entry.catCounts.get(issue.categoryName || 'Other') ?? 0) + 1
    );

    if (
      Number.isFinite(issue.latitude) &&
      Number.isFinite(issue.longitude) &&
      (issue.latitude !== 0 || issue.longitude !== 0)
    ) {
      entry.latSum += issue.latitude;
      entry.lngSum += issue.longitude;
      entry.coordCount += 1;
    }

    areaMap.set(ward, entry);
  }

  return Array.from(areaMap.entries())
    .map(([areaWard, entry]) => {
      let topCategory = 'General';
      let topCount = -1;
      for (const [cat, c] of entry.catCounts.entries()) {
        if (c > topCount) {
          topCategory = cat;
          topCount = c;
        }
      }
      // Coarse centroid (~110m rounding) avoids revealing exact residential street coordinates publicly
      const centerLatitude =
        entry.coordCount > 0 ? Number((entry.latSum / entry.coordCount).toFixed(3)) : 22.594;
      const centerLongitude =
        entry.coordCount > 0 ? Number((entry.lngSum / entry.coordCount).toFixed(3)) : 78.963;

      return {
        areaWard,
        total: entry.total,
        resolved: entry.resolved,
        pending: entry.pending,
        criticalOrHigh: entry.criticalOrHigh,
        overdue: entry.overdue,
        resolutionRatePercent: entry.total > 0 ? Math.round((entry.resolved / entry.total) * 100) : 0,
        topCategory,
        centerLatitude,
        centerLongitude,
      };
    })
    .sort((a, b) => b.total - a.total);
}

/**
 * Detects recurring civic patterns across nearby locations, high-frequency categories,
 * unresolved concentrations, and repeated reopens — distinct from exact duplicates.
 */
export function detectRecurringCivicHotspots(
  issues: CivicIssue[],
  nowMs = Date.now()
): RecurringHotspotTrend[] {
  const groups = new Map<string, CivicIssue[]>();

  for (const issue of issues) {
    const ward = issue.areaWard || 'Unassigned Ward';
    const catKey = issue.categoryId || issue.categoryName || 'other';
    const key = `${ward}::${catKey}`;
    const list = groups.get(key) ?? [];
    list.push(issue);
    groups.set(key, list);
  }

  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  const trends: RecurringHotspotTrend[] = [];

  for (const [, group] of groups.entries()) {
    const reopenTotal = group.reduce((sum, i) => sum + (i.reopenCount ?? 0), 0);
    const unresolvedCount = group.filter((i) => !isResolvedStatus(i.status)).length;
    if (group.length < 2 && reopenTotal === 0) {
      continue;
    }

    const first = group[0];
    const validCoords = group.filter(
      (i) => Number.isFinite(i.latitude) && Number.isFinite(i.longitude) && (i.latitude !== 0 || i.longitude !== 0)
    );
    const centerLat =
      validCoords.length > 0
        ? validCoords.reduce((s, i) => s + i.latitude, 0) / validCoords.length
        : 22.5937;
    const centerLng =
      validCoords.length > 0
        ? validCoords.reduce((s, i) => s + i.longitude, 0) / validCoords.length
        : 78.9629;

    let maxSpread = 350;
    if (validCoords.length >= 2) {
      maxSpread = Math.max(
        250,
        Math.round(
          Math.max(
            ...validCoords.map((i) =>
              haversineDistanceMeters(centerLat, centerLng, i.latitude, i.longitude)
            )
          )
        )
      );
    }

    const recent30 = group.filter((i) => {
      const ms = Date.parse(i.createdAt);
      return !Number.isNaN(ms) && ms >= nowMs - thirtyDaysMs;
    }).length;
    const prior30 = group.filter((i) => {
      const ms = Date.parse(i.createdAt);
      return !Number.isNaN(ms) && ms >= nowMs - 2 * thirtyDaysMs && ms < nowMs - thirtyDaysMs;
    }).length;
    const growthPercent = computePercentDelta(recent30, prior30);

    const observationParts: string[] = [];
    if (group.length >= 2) {
      observationParts.push(
        `${group.length} ${first.categoryName} reports concentrated across ${first.areaWard}`
      );
    } else {
      observationParts.push(
        `Repeated service reopenings (${reopenTotal}) in ${first.categoryName} at ${first.areaWard}`
      );
    }
    if (unresolvedCount > 0) {
      observationParts.push(`${unresolvedCount} still active/pending`);
    }
    if (reopenTotal > 0) {
      observationParts.push(`${reopenTotal} total citizen reopen(s)`);
    }

    trends.push({
      id: `trend-${first.areaWard.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${first.categoryId}`,
      areaWard: first.areaWard || 'Unassigned Ward',
      categoryId: first.categoryId,
      categoryName: first.categoryName,
      incidentCount: group.length,
      unresolvedCount,
      reopenTotal,
      growthPercent,
      centerLatitude: Number(centerLat.toFixed(3)),
      centerLongitude: Number(centerLng.toFixed(3)),
      radiusMeters: Math.min(2500, maxSpread),
      supportingComplaintNumbers: group.slice(0, 8).map((i) => i.complaintNumber),
      observation: `${observationParts.join('; ')}.`,
      distinctionNote:
        'Recurring trend pattern identifies systemic area maintenance volume; individual reports remain separate incidents unless verified as duplicates.',
    });
  }

  return trends.sort(
    (a, b) =>
      b.incidentCount - a.incidentCount ||
      b.reopenTotal - a.reopenTotal ||
      b.unresolvedCount - a.unresolvedCount
  );
}

export function sanitizePublicResolvedSample(issue: CivicIssue): PublicResolvedSample {
  return {
    id: issue.id,
    complaintNumber: issue.complaintNumber,
    title: issue.title,
    categoryName: issue.categoryName,
    areaWard: issue.areaWard || 'Municipal District',
    status: issue.status,
    priority: issue.priority,
    resolvedAt: issue.resolvedAt,
    resolutionHours: getResolutionHours(issue) ?? undefined,
    citizenVerified: Boolean(issue.citizenVerified),
  };
}

export function buildPublicTransparencyPayload(params: {
  issues: CivicIssue[];
  source: 'firestore' | 'demonstration';
  filters?: Partial<AnalyticsFilterState>;
  categories?: IssueCategory[];
  departments?: Department[];
  settings?: PlatformSettings;
  nowMs?: number;
  cached?: boolean;
}): PublicTransparencyPayload {
  const nowMs = params.nowMs ?? Date.now();
  const filters = normalizeAnalyticsFilters({ ...params.filters, officerId: 'all' });
  const filteredIssues = filterIssuesForAnalytics(params.issues, filters, {
    nowMs,
    allowOfficerFilter: false,
  });
  const window = resolveDateWindow(filters, nowMs);
  const categories = params.categories?.length ? params.categories : DEFAULT_CATEGORIES;
  const departments = params.departments?.length ? params.departments : DEFAULT_DEPARTMENTS;

  const kpis = computeExecutiveKpis({
    allIssues: params.issues,
    filteredIssues,
    filters,
    settings: params.settings,
    nowMs,
  });

  const trends = buildTrendSeries(filteredIssues, filters.granularity);
  const byCategory = computeCategoryAnalytics(filteredIssues, categories, params.settings, nowMs);
  const byStatus = ISSUE_STATUS_PIPELINE.map((status) => ({
    status,
    count: filteredIssues.filter((i) => i.status === status).length,
  }));
  const byPriority = computePriorityAnalytics(filteredIssues, params.settings, nowMs);
  const deptPerf = computeDepartmentPerformance({
    issues: filteredIssues,
    departments,
    settings: params.settings,
    nowMs,
  });

  const departmentAggregates = deptPerf.map((d) => ({
    departmentId: d.departmentId,
    departmentName: d.departmentName,
    totalAssigned: d.totalAssigned,
    resolvedCount: d.resolvedCount,
    pendingCount: d.pendingCount,
    avgResolutionHours: d.avgResolutionHours,
    resolutionRatePercent: d.resolutionRatePercent,
    severityWeightedLoad: d.severityWeightedLoad,
    contextNote: d.contextNote,
  }));

  const areaStats = computePublicAreaStats(filteredIssues, params.settings, nowMs);
  const recurringHotspots = detectRecurringCivicHotspots(filteredIssues, nowMs);
  const recentlyResolved = filteredIssues
    .filter((i) => isResolvedStatus(i.status))
    .sort(
      (a, b) =>
        Date.parse(b.resolvedAt || b.updatedAt || b.createdAt) -
        Date.parse(a.resolvedAt || a.updatedAt || a.createdAt)
    )
    .slice(0, 8)
    .map(sanitizePublicResolvedSample);

  const uniqueAreas = Array.from(
    new Set(params.issues.map((i) => i.areaWard || 'Unassigned Ward'))
  ).sort();
  const uniqueStates = Array.from(
    new Set(params.issues.map((i) => i.stateUt).filter((s): s is string => Boolean(s)))
  ).sort();

  return {
    source: params.source,
    generatedAt: new Date(nowMs).toISOString(),
    cached: Boolean(params.cached),
    filtersApplied: filters,
    filterOptions: {
      categories: categories.map((c) => ({ id: c.id, name: c.name })),
      departments: departments.map((d) => ({ id: d.id, name: d.departmentName })),
      areas: uniqueAreas,
      states: uniqueStates,
    },
    kpis,
    trends,
    byCategory,
    byStatus,
    byPriority,
    departmentAggregates,
    areaStats,
    recurringHotspots,
    recentlyResolved,
    methodology: {
      periodWindow: window.periodLabel,
      comparisonWindow: window.comparisonLabel,
      calculationNotes: [
        'Resolution rate equals (Resolved + Citizen-Verified complaints) / Total filtered complaints.',
        'Average resolution time measures elapsed hours from initial submission to official resolution timestamp on completed tickets.',
        'Citizen satisfaction proxy reflects the share of resolved complaints explicitly verified by the reporting citizen.',
        'Department metrics include severity-weighted workload (Critical=4, High=2, Medium=1, Low=0.5) so high-complexity units are not judged on raw ticket counts alone.',
      ],
      limitations: [
        'Submitted complaint density reflects citizen reporting participation and mobile access, not necessarily all physical defects across wards.',
        'Public coordinates and area centroids are rounded (~110m grid) and all reporter PII, private emails, exact addresses, and internal officer notes are omitted.',
      ],
    },
  };
}

export function buildAdminAnalyticsPayload(params: {
  issues: CivicIssue[];
  source: 'firestore' | 'demonstration';
  filters?: Partial<AnalyticsFilterState>;
  categories?: IssueCategory[];
  departments?: Department[];
  authorities?: AuthorityMember[];
  settings?: PlatformSettings;
  allowedOfficerDepartmentId?: string;
  nowMs?: number;
  cached?: boolean;
}): AdminAnalyticsPayload {
  const nowMs = params.nowMs ?? Date.now();
  const filters = normalizeAnalyticsFilters(params.filters);
  const filteredIssues = filterIssuesForAnalytics(params.issues, filters, {
    nowMs,
    allowOfficerFilter: true,
  });

  const base = buildPublicTransparencyPayload({
    issues: params.issues,
    source: params.source,
    filters,
    categories: params.categories,
    departments: params.departments,
    settings: params.settings,
    nowMs,
    cached: params.cached,
  });

  // Override base filtered datasets with officer-filtered subset when officer filter is active
  const activeIssues = filters.officerId !== 'all' ? filteredIssues : filteredIssues;
  const kpis =
    filters.officerId !== 'all'
      ? computeExecutiveKpis({
          allIssues: params.issues,
          filteredIssues: activeIssues,
          filters,
          settings: params.settings,
          nowMs,
        })
      : base.kpis;

  const departmentPerformance = computeDepartmentPerformance({
    issues: activeIssues,
    departments: params.departments,
    authorities: params.authorities,
    settings: params.settings,
    nowMs,
  });

  const officerPerformance = computeOfficerPerformance({
    issues: activeIssues,
    authorities: params.authorities ?? [],
    departments: params.departments,
    settings: params.settings,
    allowedDepartmentId: params.allowedOfficerDepartmentId,
    nowMs,
  });

  return {
    ...base,
    filtersApplied: filters,
    kpis,
    departmentPerformance,
    officerPerformance,
    officerScopeNotice: params.allowedOfficerDepartmentId
      ? `Officer workload insights are isolated strictly to department ${params.allowedOfficerDepartmentId}.`
      : 'City-wide officer workload insights (operational handling metrics only; personal employee contact data excluded).',
  };
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) and wraps per RFC 4180.
 */
export function escapeCsvCell(value: unknown): string {
  let raw = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(raw)) {
    raw = `'${raw}`;
  }
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function buildAnalyticsCsv(
  payload: PublicTransparencyPayload | AdminAnalyticsPayload,
  scope: 'public' | 'executive'
): string {
  const lines: string[] = [];
  const pushRow = (cells: unknown[]) => {
    lines.push(cells.map(escapeCsvCell).join(','));
  };

  pushRow(['CivicTrack Analytics Report', scope === 'executive' ? 'Executive Governance' : 'Public Transparency']);
  pushRow(['Data Source', payload.source === 'firestore' ? 'Live Cloud Firestore' : 'Demonstration Dataset']);
  pushRow(['Generated At', payload.generatedAt]);
  pushRow(['Period Window', payload.methodology.periodWindow]);
  pushRow([]);

  pushRow(['KPI Metric', 'Value']);
  pushRow(['Total Complaints', payload.kpis.totalComplaints]);
  pushRow(['Open Complaints', payload.kpis.openComplaints]);
  pushRow(['Resolved Complaints', payload.kpis.resolvedComplaints]);
  pushRow(['Pending Complaints', payload.kpis.pendingComplaints]);
  pushRow(['In Progress Complaints', payload.kpis.inProgressComplaints]);
  pushRow(['Overdue SLA Complaints', payload.kpis.overdueComplaints]);
  pushRow(['Critical Open Complaints', payload.kpis.criticalComplaints]);
  pushRow(['Average Resolution Time (Hours)', payload.kpis.avgResolutionHours]);
  pushRow(['Resolution Success Rate (%)', payload.kpis.resolutionSuccessRatePercent]);
  pushRow([
    'Citizen Verification Satisfaction (%)',
    payload.kpis.citizenSatisfactionRatePercent !== null
      ? payload.kpis.citizenSatisfactionRatePercent
      : 'Insufficient resolved records',
  ]);
  pushRow([]);

  pushRow(['Category', 'Total', 'Resolved', 'Pending', 'Overdue', 'Avg Resolution (h)', 'Resolution Rate (%)']);
  for (const row of payload.byCategory) {
    pushRow([
      row.categoryName,
      row.total,
      row.resolved,
      row.pending,
      row.overdue,
      row.avgResolutionHours,
      row.resolutionRatePercent,
    ]);
  }
  pushRow([]);

  pushRow([
    'Department',
    'Assigned',
    'Resolved',
    'Pending',
    'Avg Resolution (h)',
    'Resolution Rate (%)',
    'Severity Weighted Load',
    'Workload Context',
  ]);
  for (const dept of payload.departmentAggregates) {
    pushRow([
      dept.departmentName,
      dept.totalAssigned,
      dept.resolvedCount,
      dept.pendingCount,
      dept.avgResolutionHours,
      dept.resolutionRatePercent,
      dept.severityWeightedLoad,
      dept.contextNote,
    ]);
  }

  if (scope === 'executive' && 'officerPerformance' in payload && payload.officerPerformance.length > 0) {
    lines.push('');
    pushRow([
      'Officer',
      'Department',
      'Level',
      'Assigned',
      'Completed',
      'Pending',
      'Overdue',
      'Avg Handling (h)',
      'Workload Share (%)',
    ]);
    for (const off of payload.officerPerformance) {
      pushRow([
        off.officerName,
        off.departmentName,
        off.authorityLevel,
        off.assignedCount,
        off.completedCount,
        off.pendingCount,
        off.overdueCount,
        off.avgHandlingHours,
        off.workloadPercent,
      ]);
    }
  }

  lines.push('');
  pushRow(['Area / Ward', 'Total Reports', 'Resolved', 'Pending', 'High/Critical', 'Overdue', 'Resolution Rate (%)', 'Top Category']);
  for (const area of payload.areaStats) {
    pushRow([
      area.areaWard,
      area.total,
      area.resolved,
      area.pending,
      area.criticalOrHigh,
      area.overdue,
      area.resolutionRatePercent,
      area.topCategory,
    ]);
  }

  lines.push('');
  pushRow(['Calculation Notes & Limitations']);
  for (const note of [...payload.methodology.calculationNotes, ...payload.methodology.limitations]) {
    pushRow([note]);
  }

  return lines.join('\r\n');
}
