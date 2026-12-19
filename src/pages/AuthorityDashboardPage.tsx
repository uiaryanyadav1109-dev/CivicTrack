import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  Cpu,
  ExternalLink,
  Flame,
  Inbox,
  Loader2,
  MapPin,
  ShieldCheck,
  Timer,
  Users,
  Wrench,
} from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { GettingStartedChecklist } from '../components/onboarding/GettingStartedChecklist';
import { CivicMap } from '../components/CivicMap';
import { StatCard } from '../components/StatCard';
import { DataSourceNotice, PriorityIndicator, StatusBadge } from '../components/StatusAndPriority';
import {
  CategoryBreakdownChart,
  ComplaintTrendChart,
} from '../components/AnalyticsCharts';
import { TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  aiGenerateAuthorityInsights,
  fetchDepartmentAnalytics,
  fetchFieldOfficerTasksApi,
} from '../services/apiClient';
import {
  fetchAppealsForContext,
  fetchDepartments,
  fetchDepartmentInspections,
  fetchEscalations,
  fetchIssuesWithSource,
  fetchPlatformSettings,
  reviewCitizenAppeal,
  updateEscalationStatus,
} from '../services/civicService';
import { computeCivicAnalytics } from '../utils/civicLogic';
import {
  computeAuthorityMetrics,
  DEFAULT_PLATFORM_SETTINGS,
  evaluateEscalationTriggers,
  isIssueOverdueWithSettings,
} from '../utils/authorityLogic';
import { buildExternalDirectionsUrl } from '../utils/geoLogic';
import { formatIstDate } from '../utils/indiaFormat';
import type {
  AdminAnalyticsPayload,
  AiInsightsReport,
  AppealRecord,
  CivicIssue,
  Department,
  EscalationRecord,
  FieldOfficerTasksResponse,
  InspectionRecord,
  PlatformSettings,
  TrendGranularity,
} from '../types/civic';

export default function AuthorityDashboardPage() {
  const { firebaseUser, profile, authorityMember } = useAuth();
  const { pushToast } = useToast();

  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [inspections, setInspections] = useState<InspectionRecord[]>([]);
  const [escalations, setEscalations] = useState<EscalationRecord[]>([]);
  const [appeals, setAppeals] = useState<AppealRecord[]>([]);
  const [appealReviewId, setAppealReviewId] = useState<string | null>(null);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [source, setSource] = useState<'firestore' | 'demonstration'>('demonstration');
  const [loading, setLoading] = useState(true);

  const [aiLoading, setAiLoading] = useState(false);
  const [insights, setInsights] = useState<AiInsightsReport | null>(null);
  const [ackId, setAckId] = useState<string | null>(null);
  const [deptAnalytics, setDeptAnalytics] = useState<AdminAnalyticsPayload | null>(null);
  const [fieldTasks, setFieldTasks] = useState<FieldOfficerTasksResponse | null>(null);
  const [selectedFieldStopId, setSelectedFieldStopId] = useState<string | null>(null);
  const [trendGranularity, setTrendGranularity] = useState<TrendGranularity>('monthly');

  const actorDeptId =
    profile?.role === 'authority' ? profile.departmentId || authorityMember?.departmentId : undefined;
  const isHeadOrAdmin =
    profile?.role === 'admin' || authorityMember?.authorityLevel === 'department_head';
  const isFieldOfficer =
    profile?.role === 'authority' && authorityMember?.authorityLevel === 'officer';

  const loadDashboard = async () => {
    setLoading(true);
    const role = profile?.role ?? 'authority';
    const [res, depts, insps, escs, apls, cfg] = await Promise.all([
      fetchIssuesWithSource(),
      fetchDepartments(),
      fetchDepartmentInspections({ actorRole: role, actorDepartmentId: actorDeptId }),
      fetchEscalations({ actorRole: role, actorDepartmentId: actorDeptId }),
      firebaseUser
        ? fetchAppealsForContext({
            actorRole: role,
            actorUid: firebaseUser.uid,
            actorDepartmentId: actorDeptId,
          })
        : Promise.resolve([]),
      fetchPlatformSettings(),
    ]);
    setIssues(res.issues);
    setSource(res.source);
    setDepartments(depts);
    setInspections(insps);
    setEscalations(escs);
    setAppeals(apls);
    setSettings(cfg);
    setLoading(false);
  };

  useEffect(() => {
    void loadDashboard();
  }, [actorDeptId, profile?.role, firebaseUser?.uid]);

  useEffect(() => {
    if (!firebaseUser) return;
    fetchDepartmentAnalytics({
      granularity: trendGranularity,
      departmentId: actorDeptId || 'all',
    })
      .then(setDeptAnalytics)
      .catch(() => {
        setDeptAnalytics(null);
      });
    fetchFieldOfficerTasksApi()
      .then(setFieldTasks)
      .catch(() => {
        setFieldTasks(null);
      });
  }, [firebaseUser, actorDeptId, trendGranularity]);

  const activeDepartment = departments.find((d) => d.id === actorDeptId);

  const scopedIssues = useMemo(() => {
    if (profile?.role === 'authority' && actorDeptId) {
      return issues.filter(
        (i) => !i.assignedDepartmentId || i.assignedDepartmentId === actorDeptId
      );
    }
    return issues;
  }, [issues, profile?.role, actorDeptId]);

  const metrics = useMemo(
    () =>
      computeAuthorityMetrics({
        issues: scopedIssues,
        inspections,
        escalations,
        settings,
        departmentId: actorDeptId,
      }),
    [scopedIssues, inspections, escalations, settings, actorDeptId]
  );

  const escalationAlerts = useMemo(
    () => evaluateEscalationTriggers(scopedIssues, settings),
    [scopedIssues, settings]
  );

  const summary = useMemo(() => computeCivicAnalytics(scopedIssues), [scopedIssues]);

  const criticalIssues = scopedIssues.filter(
    (i) => i.priority === 'Critical' && i.status !== 'Resolved' && i.status !== 'Verified'
  );
  const overdueIssues = scopedIssues.filter((i) => isIssueOverdueWithSettings(i, settings));

  const handleGenerateBriefing = async () => {
    if (scopedIssues.length === 0) return;
    setAiLoading(true);
    try {
      const report = await aiGenerateAuthorityInsights({
        issues: scopedIssues,
        roleContext: profile?.role === 'admin' ? 'admin' : 'authority',
      });
      setInsights(report);
    } catch (err) {
      pushToast({
        title: 'AI briefing unavailable',
        message: err instanceof Error ? err.message : 'Unable to generate insights.',
        variant: 'error',
      });
    } finally {
      setAiLoading(false);
    }
  };

  const handleAcknowledgeEscalation = async (esc: EscalationRecord) => {
    if (!firebaseUser || !profile) return;
    setAckId(esc.id);
    try {
      await updateEscalationStatus({
        escalation: esc,
        status: 'acknowledged',
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
      });
      pushToast({ title: `Acknowledged escalation on ${esc.complaintNumber}`, variant: 'success' });
      await loadDashboard();
    } catch (err) {
      pushToast({
        title: 'Acknowledgement failed',
        message: err instanceof Error ? err.message : 'Permission denied.',
        variant: 'error',
      });
    } finally {
      setAckId(null);
    }
  };

  const handleReviewAppeal = async (
    appeal: AppealRecord,
    nextStatus: 'under_review' | 'upheld_reopened' | 'rejected'
  ) => {
    if (!firebaseUser || !profile) return;
    setAppealReviewId(appeal.id);
    try {
      const linkedIssue = issues.find((i) => i.id === appeal.issueId) ?? null;
      const defaultNote =
        nextStatus === 'upheld_reopened'
          ? 'Citizen appeal upheld by authority supervisor; ticket reopened for corrective field work.'
          : nextStatus === 'rejected'
          ? 'Appeal reviewed against field evidence and photographic closure record; original decision stands.'
          : 'Appeal moved to active departmental supervisor review.';
      await reviewCitizenAppeal({
        appeal,
        issue: linkedIssue,
        status: nextStatus,
        reviewedBy: firebaseUser.uid,
        reviewerName: profile.fullName,
        reviewerRole: profile.role,
        reviewNote: defaultNote,
      });
      pushToast({ title: `Appeal ${appeal.complaintNumber} marked ${nextStatus}`, variant: 'success' });
      await loadDashboard();
    } catch (err) {
      pushToast({
        title: 'Appeal review failed',
        message: err instanceof Error ? err.message : 'Permission denied.',
        variant: 'error',
      });
    } finally {
      setAppealReviewId(null);
    }
  };

  const authorityLevelLabel =
    profile?.role === 'admin'
      ? 'Platform Administrator (City-Wide Oversight)'
      : authorityMember?.authorityLevel === 'officer'
      ? 'Field Officer (Department Execution)'
      : 'Department Head (Assignment & Supervision)';

  const fieldRouteUrl = useMemo(() => {
    if (!fieldTasks || fieldTasks.stops.length === 0) return null;
    return buildExternalDirectionsUrl(
      fieldTasks.stops.map((s) => ({ latitude: s.issue.latitude, longitude: s.issue.longitude }))
    );
  }, [fieldTasks]);

  return (
    <DashboardLayout
      title="Authority Operations Console"
      breadcrumb="CivicTrack / Authority / Overview"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/authority/ai-insights"
            className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap hover:bg-slate-50 dark:hover:bg-[var(--color-hover-background)]"
          >
            AI Insights &amp; Assistant
          </Link>
          <Link
            to="/map?mode=authority"
            className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap hover:bg-slate-50 dark:hover:bg-[var(--color-hover-background)]"
          >
            Authority Map
          </Link>
          <Link
            to="/authority/issues"
            className="rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap hover:bg-[var(--ct-brand-strong)]"
          >
            Manage Complaint Queue
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        <DataSourceNotice source={source} compact />
        <GettingStartedChecklist />

        {/* Officer Scope & Department Isolation Banner */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--color-selection-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-selection-background)] dark:bg-[var(--color-selection-background)] text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  {activeDepartment ? activeDepartment.departmentName : 'Municipal Operations'}
                </p>
                <span className="ct-soft-gradient rounded-md border border-[var(--ct-border)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ct-accent)]">
                  {authorityLevelLabel}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#475569] dark:text-slate-400">
                {authorityMember?.title ? `${authorityMember.title} · ` : ''}
                {profile?.role === 'authority' && actorDeptId
                  ? 'Department isolation is enforced: operational notes, inspections, and officer assignments are scoped strictly to your department.'
                  : 'Viewing cross-department operational queues across all municipal units.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <div className="text-right">
              <p className="text-[#475569] dark:text-slate-400">Unassigned Intake</p>
              <p className="font-mono text-base font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                {metrics.unassignedInQueue}
              </p>
            </div>
            <div className="h-8 w-px bg-slate-200 dark:bg-[#1F2E2A]" />
            <div className="text-right">
              <p className="text-[#475569] dark:text-slate-400">Open Escalations</p>
              <p className="font-mono text-base font-bold text-[#DC2626] dark:text-red-400 tabular-nums">
                {metrics.openEscalationsCount}
              </p>
            </div>
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={4} />
        ) : (
          <>
            {(() => {
              const dispatchSection =
                isFieldOfficer || (fieldTasks && fieldTasks.stops.length > 0) ? (
                  <section className="ct-paper rounded-2xl p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="ct-soft-gradient flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--ct-border)] text-[var(--ct-accent)]">
                          <Compass className="h-4.5 w-4.5" />
                        </div>
                        <div>
                          <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            {isFieldOfficer
                              ? "Today's Field Stops & Active Dispatch Route"
                              : 'Department Active Dispatch Route'}
                          </h2>
                          <p className="text-xs text-[#475569] dark:text-slate-400">
                            {fieldTasks ? (
                              <>
                                <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                                  {fieldTasks.openTasksCount}
                                </span>{' '}
                                open stop{fieldTasks.openTasksCount === 1 ? '' : 's'} sequenced · Estimated
                                nearest-neighbor circuit{' '}
                                <span className="font-mono font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)] tabular-nums">
                                  {fieldTasks.estimatedRouteDistanceKm} km
                                </span>
                              </>
                            ) : (
                              'Sequenced stops assigned to field crew execution.'
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {fieldRouteUrl && (
                          <a
                            href={fieldRouteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ct-brand)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)]"
                          >
                            <Compass className="h-3.5 w-3.5" />
                            <span>Launch Turn-by-Turn Route</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        <Link
                          to="/authority/issues"
                          className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface-subtle)] px-3 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-slate-50 dark:hover:bg-[var(--color-hover-background)]"
                        >
                          Check-In &amp; Inspections
                        </Link>
                      </div>
                    </div>

                    {!fieldTasks || fieldTasks.stops.length === 0 ? (
                      <p className="mt-4 text-xs text-[#475569] dark:text-slate-400">
                        No open field stops are currently assigned to your dispatch queue.
                      </p>
                    ) : (
                      <>
                        <div className="mt-4">
                          <CivicMap
                            issues={fieldTasks.stops.map((s) => s.issue)}
                            routeStops={fieldTasks.stops.map((s) => s.issue)}
                            selectedIssueId={selectedFieldStopId}
                            onSelectIssue={(issue) => setSelectedFieldStopId(issue.id)}
                            authorityMode
                            enableClustering={false}
                            allowEmptyClickReport={false}
                            heightClass="h-[380px] lg:h-[480px]"
                          />
                        </div>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {fieldTasks.stops.slice(0, 6).map((stop) => (
                            <div
                              key={stop.issue.id}
                              onClick={() => setSelectedFieldStopId(stop.issue.id)}
                              className={`flex flex-col justify-between rounded-lg border bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] p-3.5 text-xs transition-colors ${
                                selectedFieldStopId === stop.issue.id
                                  ? 'border-[var(--color-selection-border)] ring-2 ring-[#14532D]/20 dark:border-[var(--color-selection-border)] dark:ring-emerald-500/20'
                                  : 'border-slate-200 dark:border-[var(--ct-border)]'
                              }`}
                            >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1 font-mono font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                                  <MapPin className="h-3.5 w-3.5" />
                                  Stop #{stop.stopNumber} · {stop.issue.complaintNumber}
                                </span>
                                <PriorityIndicator priority={stop.issue.priority} />
                              </div>
                              <Link
                                to={`/issues/${stop.issue.id}`}
                                className="mt-1.5 block font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:underline line-clamp-1"
                              >
                                {stop.issue.title}
                              </Link>
                              <p className="mt-0.5 text-[#475569] dark:text-slate-400 line-clamp-1">
                                {stop.issue.areaWard}
                                {stop.distanceFromPrevKm !== null
                                  ? ` · +${stop.distanceFromPrevKm} km leg`
                                  : ''}
                              </p>
                            </div>
                            <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200 dark:border-[var(--ct-border)] pt-2">
                              <StatusBadge status={stop.issue.status} />
                              <Link
                                to={`/authority/issues?issueId=${encodeURIComponent(stop.issue.id)}`}
                                className="font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)] hover:underline"
                              >
                                Open Check-In →
                              </Link>
                            </div>
                          </div>
                        ))}
                        </div>
                      </>
                    )}
                  </section>
                ) : null;

              return (
                <>
                  {isFieldOfficer && dispatchSection}

                  {/* All 8 Required Operational KPIs (Clickable Queue Filters) */}
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Link
                      to="/authority/issues"
                      className="block rounded-xl transition-transform hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[var(--color-focus-ring)]"
                    >
                      <StatCard
                        label="Total Assigned"
                        value={metrics.totalAssigned}
                        icon={Inbox}
                        sublabel="Active & historical in scope"
                      />
                    </Link>
                    <Link
                      to="/authority/issues?status=Submitted"
                      className="block rounded-xl transition-transform hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[var(--color-focus-ring)]"
                    >
                      <StatCard
                        label="Newly Assigned"
                        value={metrics.newlyAssigned}
                        icon={Clock}
                        tone="amber"
                        sublabel="Awaiting field dispatch →"
                      />
                    </Link>
                    <Link
                      to="/authority/issues?status=Assigned"
                      className="block rounded-xl transition-transform hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[var(--color-focus-ring)]"
                    >
                      <StatCard
                        label="Pending Inspections"
                        value={metrics.pendingInspections}
                        icon={ClipboardCheck}
                        sublabel="Scheduled site visits →"
                      />
                    </Link>
                    <Link
                      to="/authority/issues?status=In%20Progress"
                      className="block rounded-xl transition-transform hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[var(--color-focus-ring)]"
                    >
                      <StatCard
                        label="In Progress"
                        value={metrics.inProgress}
                        icon={Wrench}
                        tone="emerald"
                        sublabel="Field crews actively repairing →"
                      />
                    </Link>
                    <Link
                      to="/authority/issues?priority=Critical"
                      className="block rounded-xl transition-transform hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[var(--color-focus-ring)]"
                    >
                      <StatCard
                        label="Critical Issues"
                        value={metrics.criticalCount}
                        icon={AlertTriangle}
                        tone={metrics.criticalCount > 0 ? 'critical' : 'neutral'}
                        sublabel={`Review SLA: ${settings.autoEscalateCriticalAfterHours}h →`}
                      />
                    </Link>
                    <Link
                      to="/authority/issues?overdue=true"
                      className="block rounded-xl transition-transform hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[var(--color-focus-ring)]"
                    >
                      <StatCard
                        label="Overdue SLA"
                        value={metrics.overdueCount}
                        icon={AlertOctagon}
                        tone={metrics.overdueCount > 0 ? 'critical' : 'neutral'}
                        sublabel={`Critical SLA: ${settings.criticalSlaHours}h →`}
                      />
                    </Link>
                    <Link
                      to="/authority/issues?status=Resolved"
                      className="block rounded-xl transition-transform hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[var(--color-focus-ring)]"
                    >
                      <StatCard
                        label="Resolved Issues"
                        value={metrics.resolvedCount}
                        icon={CheckCircle2}
                        tone="emerald"
                        sublabel={`${summary.resolutionRatePercent}% completion rate`}
                      />
                    </Link>
                    <Link
                      to="/authority/issues"
                      className="block rounded-xl transition-transform hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[var(--color-focus-ring)]"
                    >
                      <StatCard
                        label="Avg Resolution Time"
                        value={metrics.avgResolutionHours > 0 ? `${metrics.avgResolutionHours}h` : '—'}
                        icon={Timer}
                        sublabel="From report to resolution"
                      />
                    </Link>
                  </div>

                  {!isFieldOfficer && dispatchSection}
                </>
              );
            })()}

            {/* Escalation Monitor & Upcoming Deadlines */}
            <div className="grid gap-6 lg:grid-cols-12">
              <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6 lg:col-span-7">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      SLA &amp; Escalation Alerts (
                      {escalationAlerts.length +
                        escalations.filter((e) => e.status === 'open').length}
                      )
                    </h2>
                    <p className="text-xs text-[#475569] dark:text-slate-400">
                      Evaluated against active SLA deadlines ({settings.criticalSlaHours}h critical,{' '}
                      {settings.inactivityEscalationHours}h inactivity,{' '}
                      {settings.repeatedReopenThreshold} reopens).
                    </p>
                  </div>
                  <Link
                    to="/authority/issues?overdue=true"
                    className="text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)] hover:underline"
                  >
                    Triage Queue →
                  </Link>
                </div>

                {escalations.filter((e) => e.status !== 'resolved').length > 0 && (
                  <div className="mt-4 space-y-2">
                    {escalations
                      .filter((e) => e.status !== 'resolved')
                      .slice(0, 4)
                      .map((esc) => (
                        <div
                          key={esc.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/60 dark:bg-red-950/30 px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                              <span className="font-mono text-[#DC2626] dark:text-red-400">
                                {esc.complaintNumber}
                              </span>{' '}
                              · Level {esc.level} ({esc.triggerType.replace('_', ' ')})
                            </p>
                            <p className="mt-0.5 text-[#475569] dark:text-slate-400">{esc.reason}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            {esc.status === 'open' ? (
                              <button
                                type="button"
                                disabled={ackId === esc.id}
                                onClick={() => handleAcknowledgeEscalation(esc)}
                                className="rounded-md bg-white dark:bg-[var(--ct-surface-subtle)] px-2.5 py-1 font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)] border border-slate-200 dark:border-[var(--ct-border)] hover:bg-slate-50 dark:hover:bg-[var(--color-hover-background)]"
                              >
                                {ackId === esc.id ? 'Saving...' : 'Acknowledge'}
                              </button>
                            ) : (
                              <span className="font-semibold text-amber-700 dark:text-amber-400 capitalize">
                                {esc.status}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                )}

                <div className="mt-4 divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                  {escalationAlerts.length === 0 ? (
                    <p className="py-4 text-xs text-[#475569] dark:text-slate-400">
                      No SLA breaches or inactivity triggers detected for active complaints.
                    </p>
                  ) : (
                    escalationAlerts.slice(0, 5).map((alert) => (
                      <div key={alert.issueId} className="flex items-center justify-between gap-3 py-3 text-xs">
                        <div>
                          <div className="flex items-center gap-2">
                            <Link
                              to={`/issues/${alert.issueId}`}
                              className="font-mono font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)] hover:underline"
                            >
                              {alert.complaintNumber}
                            </Link>
                            <span className="rounded bg-red-50 dark:bg-red-950/40 px-1.5 py-0.5 font-semibold text-[#DC2626] dark:text-red-400">
                              Level {alert.recommendedLevel}
                            </span>
                            <PriorityIndicator priority={alert.priority} />
                          </div>
                          <p className="mt-1 font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                            {alert.title}
                          </p>
                          <p className="text-[#475569] dark:text-slate-400">{alert.reason}</p>
                        </div>
                        <Link
                          to={`/authority/issues?issueId=${encodeURIComponent(alert.issueId)}`}
                          className="shrink-0 rounded-lg border border-slate-200 dark:border-[var(--ct-border)] px-3 py-1.5 font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]"
                        >
                          Manage
                        </Link>
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6 lg:col-span-5">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                  <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Upcoming Inspection Deadlines
                  </h2>
                </div>
                <div className="mt-4 divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                  {metrics.upcomingDeadlines.length === 0 ? (
                    <p className="py-4 text-xs text-[#475569] dark:text-slate-400">
                      No inspection deadlines scheduled yet. Assign an officer and target deadline from
                      the Complaint Queue.
                    </p>
                  ) : (
                    metrics.upcomingDeadlines.map((dl) => (
                      <div key={dl.issueId} className="flex items-center justify-between gap-2 py-3 text-xs">
                        <div>
                          <p className="font-mono font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            {dl.complaintNumber}
                          </p>
                          <p className="line-clamp-1 text-[#475569] dark:text-slate-400">{dl.title}</p>
                        </div>
                        <div className="text-right">
                          <p
                            className={
                              dl.hoursRemaining < 0
                                ? 'font-semibold text-[#DC2626] dark:text-red-400'
                                : 'font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]'
                            }
                          >
                            {dl.hoursRemaining < 0
                              ? `${Math.abs(dl.hoursRemaining)}h past`
                              : `${dl.hoursRemaining}h left`}
                          </p>
                          <p className="text-[11px] text-[#475569] dark:text-slate-400">
                            {formatIstDate(dl.deadline)}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="mt-5 border-t border-slate-100 dark:border-[var(--ct-border)] pt-4">
                  <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Priority Distribution
                  </h3>
                  <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                    {metrics.priorityDistribution.map((p) => (
                      <div
                        key={p.priority}
                        className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] p-2"
                      >
                        <p className="text-[11px] text-[#475569] dark:text-slate-400">{p.priority}</p>
                        <p className="mt-0.5 font-mono text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                          {p.count}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </div>

            {/* Gemini AI Authority Briefing */}
            <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Cpu className="h-5 w-5 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      AI Operational Insights &amp; Recurring Patterns
                    </h2>
                    <p className="text-xs text-[#475569] dark:text-slate-400">
                      Advisory briefing synthesized from your scoped municipal queue. Human authority
                      review required.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleGenerateBriefing}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50"
                >
                  {aiLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{aiLoading ? 'Generating Briefing...' : 'Generate AI Briefing'}</span>
                </button>
              </div>

              {insights && (
                <div className="mt-5 space-y-4 border-t border-slate-100 dark:border-[var(--ct-border)] pt-4">
                  <p className="text-sm leading-relaxed text-[#0F172A] dark:text-[#F1F5F9]">
                    {insights.executiveSummary}
                  </p>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] p-4">
                      <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        Recurring Civic Hotspots
                      </h3>
                      <ul className="mt-2.5 space-y-2.5 text-xs">
                        {insights.recurringPatterns.map((p) => (
                          <li key={p.patternTitle}>
                            <p className="font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                              {p.patternTitle} ({p.affectedArea})
                            </p>
                            <p className="text-[#475569] dark:text-slate-400">{p.evidenceNote}</p>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] p-4">
                      <h3 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        Recommended Department Actions
                      </h3>
                      <ul className="mt-2.5 space-y-2.5 text-xs">
                        {insights.actionableRecommendations.map((r) => (
                          <li key={r.actionTitle}>
                            <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                              {r.actionTitle} · {r.targetDepartment}
                            </p>
                            <p className="text-[#475569] dark:text-slate-400">{r.rationale}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#475569] dark:text-slate-400">
                    {insights.explainabilityNotice}
                  </p>
                </div>
              )}
            </section>

            {/* Geographic & Category Distributions */}
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6">
                <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  Geographic Ward Distribution &amp; Department Workload
                </h2>
                <div className="mt-4 divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                  {metrics.geographicDistribution.slice(0, 6).map((ward) => (
                    <div key={ward.areaWard} className="flex items-center justify-between py-2.5 text-xs">
                      <div>
                        <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          {ward.areaWard}
                        </p>
                        <p className="text-[#475569] dark:text-slate-400">
                          {ward.criticalOrHigh} Critical/High
                        </p>
                      </div>
                      <span className="font-mono text-[var(--ct-accent)] dark:text-[var(--ct-accent)] tabular-nums">
                        {ward.resolved}/{ward.total} resolved
                      </span>
                    </div>
                  ))}
                  {metrics.geographicDistribution.length === 0 && (
                    <p className="py-4 text-xs text-[#475569] dark:text-slate-400">
                      No ward activity recorded yet.
                    </p>
                  )}
                </div>
              </section>

              <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6">
                <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  Category Volume &amp; Completion
                </h2>
                <div className="mt-4">
                  <CategoryBreakdownChart data={summary.byCategory} />
                </div>
              </section>
            </div>

            {/* Department Analytics Trends & Officer Performance (Department Head / Admin) */}
            {deptAnalytics && (
              <div className="space-y-6">
                <div className="grid gap-6 lg:grid-cols-12">
                  <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6 lg:col-span-7">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          Department Resolution Trend
                        </h2>
                        <p className="text-xs text-[#475569] dark:text-slate-400">
                          Submitted versus resolved volume scoped to your department.
                        </p>
                      </div>
                      <select
                        aria-label="Department trend granularity"
                        value={trendGranularity}
                        onChange={(e) => setTrendGranularity(e.target.value as TrendGranularity)}
                        className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] px-2.5 py-1.5 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9]"
                      >
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly</option>
                        <option value="monthly">Monthly</option>
                        <option value="yearly">Yearly</option>
                      </select>
                    </div>
                    <div className="mt-4">
                      <ComplaintTrendChart
                        data={deptAnalytics.trends}
                        granularity={trendGranularity}
                      />
                    </div>
                  </section>

                  <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6 lg:col-span-5">
                    <div className="flex items-center gap-2">
                      <Flame className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                      <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        Recurring Hotspots in Scope
                      </h2>
                    </div>
                    <div className="mt-4 space-y-2.5">
                      {deptAnalytics.recurringHotspots.length === 0 ? (
                        <p className="text-xs text-[#475569] dark:text-slate-400">
                          No recurring multi-incident clusters flagged within your department.
                        </p>
                      ) : (
                        deptAnalytics.recurringHotspots.slice(0, 4).map((spot) => (
                          <div
                            key={spot.id}
                            className="rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 p-3 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2 font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                              <span>{spot.areaWard}</span>
                              <span className="font-mono text-amber-900 dark:text-amber-300 tabular-nums">
                                {spot.incidentCount} cases ({spot.unresolvedCount} open)
                              </span>
                            </div>
                            <p className="mt-1 text-[#475569] dark:text-slate-400">
                              {spot.observation}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </section>
                </div>

                {isHeadOrAdmin && deptAnalytics.officerPerformance.length > 0 && (
                  <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                      <div>
                        <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          Department Officer Workload Breakdown
                        </h2>
                        <p className="text-xs text-[#475569] dark:text-slate-400">
                          {deptAnalytics.officerScopeNotice}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] text-[#475569] dark:text-slate-400">
                            <th className="px-3 py-2.5">Officer</th>
                            <th className="px-3 py-2.5 text-right">Assigned</th>
                            <th className="px-3 py-2.5 text-right">Completed</th>
                            <th className="px-3 py-2.5 text-right">Pending</th>
                            <th className="px-3 py-2.5 text-right">Overdue</th>
                            <th className="px-3 py-2.5 text-right">Avg Handling</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                          {deptAnalytics.officerPerformance.map((off) => (
                            <tr key={off.officerId}>
                              <td className="py-2.5 pr-4 font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                                {off.officerName}
                              </td>
                              <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-[#0F172A] dark:text-slate-200">
                                {off.assignedCount}
                              </td>
                              <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                                {off.completedCount}
                              </td>
                              <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-[#0F172A] dark:text-slate-200">
                                {off.pendingCount}
                              </td>
                              <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-[#DC2626] dark:text-red-400">
                                {off.overdueCount}
                              </td>
                              <td className="py-2.5 text-right font-mono tabular-nums text-[#0F172A] dark:text-slate-200">
                                {off.avgHandlingHours > 0 ? `${off.avgHandlingHours}h` : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* Citizen Appeals Queue */}
            <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Citizen Appeals in Scope (
                    {
                      appeals.filter(
                        (a) => a.status === 'submitted' || a.status === 'under_review'
                      ).length
                    }{' '}
                    open)
                  </h2>
                  <p className="text-xs text-[#475569] dark:text-slate-400">
                    Formal re-review requests filed by citizens after resolution closure or
                    unsatisfactory repair.
                  </p>
                </div>
              </div>
              {appeals.length === 0 ? (
                <p className="mt-3 text-xs text-[#475569] dark:text-slate-400">
                  No citizen appeals filed in your department scope.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                  {appeals.slice(0, 6).map((apl) => (
                    <div
                      key={apl.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/issues/${apl.issueId}`}
                            className="font-mono font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)] hover:underline"
                          >
                            {apl.complaintNumber}
                          </Link>
                          <span className="rounded-md bg-slate-100 dark:bg-[var(--ct-surface-subtle)] px-2 py-0.5 font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            {apl.status.replace('_', ' ')}
                          </span>
                          <span className="text-[#475569] dark:text-slate-400">
                            By {apl.citizenName} · {formatIstDate(apl.createdAt, true)}
                          </span>
                        </div>
                        <p className="mt-1 text-[#0F172A] dark:text-slate-200">{apl.reason}</p>
                        {apl.reviewNote && (
                          <p className="mt-0.5 text-[#475569] dark:text-slate-400">
                            Review note: {apl.reviewNote}
                          </p>
                        )}
                      </div>
                      {(apl.status === 'submitted' || apl.status === 'under_review') && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {apl.status === 'submitted' && (
                            <button
                              type="button"
                              disabled={appealReviewId === apl.id}
                              onClick={() => handleReviewAppeal(apl, 'under_review')}
                              className="rounded-lg border border-slate-200 dark:border-[var(--ct-border)] px-2.5 py-1.5 font-medium text-[#0F172A] dark:text-[#F1F5F9] hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]"
                            >
                              Mark Under Review
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={appealReviewId === apl.id}
                            onClick={() => handleReviewAppeal(apl, 'upheld_reopened')}
                            className="rounded-lg bg-[var(--ct-brand)] px-2.5 py-1.5 font-semibold text-white hover:bg-[var(--ct-brand-strong)]"
                          >
                            Uphold &amp; Reopen
                          </button>
                          <button
                            type="button"
                            disabled={appealReviewId === apl.id}
                            onClick={() => handleReviewAppeal(apl, 'rejected')}
                            className="rounded-lg border border-red-200 dark:border-red-900/60 px-2.5 py-1.5 font-semibold text-[#DC2626] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-[var(--ct-border)] dark:border-[var(--ct-border)] bg-white dark:bg-[var(--ct-surface)] p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  Overdue &amp; Critical Queue
                </h2>
                <Link
                  to="/authority/issues"
                  className="text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)] hover:underline"
                >
                  Open full management workspace →
                </Link>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)] text-xs font-medium text-[#475569] dark:text-slate-400">
                      <th className="px-3 py-2.5">Complaint ID</th>
                      <th className="px-3 py-2.5">Issue</th>
                      <th className="px-3 py-2.5">Assigned Officer</th>
                      <th className="px-3 py-2.5">Priority</th>
                      <th className="px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                    {(overdueIssues.length > 0 ? overdueIssues : criticalIssues)
                      .slice(0, 6)
                      .map((item) => (
                        <tr
                          key={item.id}
                          className="hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]/60"
                        >
                          <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                            <Link to={`/issues/${item.id}`} className="hover:underline">
                              {item.complaintNumber}
                            </Link>
                          </td>
                          <td className="py-3 pr-4">
                            <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                              {item.title}
                            </p>
                            <p className="text-xs text-[#475569] dark:text-slate-400">
                              {item.areaWard}
                            </p>
                          </td>
                          <td className="py-3 pr-4 text-xs text-[#475569] dark:text-slate-400">
                            {item.assignedOfficerName || 'Unassigned'}
                          </td>
                          <td className="py-3 pr-4">
                            <PriorityIndicator priority={item.priority} />
                          </td>
                          <td className="py-3">
                            <StatusBadge status={item.status} />
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
