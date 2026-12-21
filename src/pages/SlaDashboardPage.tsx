import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  History,
  PauseCircle,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  Timer,
} from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { StatCard } from '../components/StatCard';
import { Modal, TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  createSlaPolicyApi,
  fetchSlaDashboardApi,
  fetchSlaPoliciesApi,
  fetchSlaPolicyVersionsApi,
  triggerSlaEvaluationApi,
  updateSlaPolicyApi,
} from '../services/apiClient';
import { fetchCategories, fetchDepartments } from '../services/civicService';
import { DEFAULT_CATEGORIES, DEFAULT_DEPARTMENTS, ISSUE_PRIORITIES } from '../utils/civicLogic';
import { INDIA_STATES_AND_UTS } from '../utils/indiaGeo';
import { formatIstDateTime, formatSlaDuration, type SlaDashboardSummary } from '../utils/slaLogic';
import type {
  Department,
  IssueCategory,
  IssuePriority,
  SlaPolicy,
  SlaPolicyVersion,
} from '../types/civic';

export default function SlaDashboardPage() {
  const { profile } = useAuth();
  const { pushToast } = useToast();
  const isAdmin = profile?.role === 'admin';

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<SlaDashboardSummary | null>(null);
  const [policies, setPolicies] = useState<SlaPolicy[]>([]);
  const [departments, setDepartments] = useState<Department[]>(DEFAULT_DEPARTMENTS);
  const [categories, setCategories] = useState<IssueCategory[]>(DEFAULT_CATEGORIES);

  // Filters
  const [departmentId, setDepartmentId] = useState('all');
  const [categoryId, setCategoryId] = useState('all');
  const [priority, setPriority] = useState('all');
  const [stateUt, setStateUt] = useState('all');
  const [escalationLevel, setEscalationLevel] = useState<number>(0);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Policy Modal & Version History
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<SlaPolicy | null>(null);
  const [policyName, setPolicyName] = useState('');
  const [policyCat, setPolicyCat] = useState('');
  const [policyPrio, setPolicyPrio] = useState<string>('');
  const [policyDept, setPolicyDept] = useState('');
  const [policyState, setPolicyState] = useState('');
  const [ackHours, setAckHours] = useState(12);
  const [assignHours, setAssignHours] = useState(24);
  const [resolveHours, setResolveHours] = useState(120);
  const [l1Pct, setL1Pct] = useState(75);
  const [l3Hours, setL3Hours] = useState(24);
  const [workingMode, setWorkingMode] = useState<'24x7_calendar' | 'working_hours_ist'>('24x7_calendar');
  const [holidaysText, setHolidaysText] = useState('');
  const [pauseStopsClock, setPauseStopsClock] = useState(true);
  const [policyEnabled, setPolicyEnabled] = useState(true);
  const [changeSummary, setChangeSummary] = useState('');
  const [savingPolicy, setSavingPolicy] = useState(false);

  const [versionsOpen, setVersionsOpen] = useState(false);
  const [versions, setVersions] = useState<SlaPolicyVersion[]>([]);
  const [evaluating, setEvaluating] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [dashRes, polRes, depts, cats] = await Promise.all([
        fetchSlaDashboardApi({
          departmentId,
          categoryId,
          priority,
          stateUt,
          escalationLevel: escalationLevel || undefined,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
        }),
        fetchSlaPoliciesApi().catch(() => ({ policies: [] })),
        fetchDepartments().catch(() => DEFAULT_DEPARTMENTS),
        fetchCategories().catch(() => DEFAULT_CATEGORIES),
      ]);
      setSummary(dashRes.summary);
      setPolicies(polRes.policies);
      setDepartments(depts);
      setCategories(cats);
    } catch (err) {
      pushToast({
        title: 'Unable to load SLA dashboard',
        message: err instanceof Error ? err.message : 'Ensure backend Admin SDK is configured.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [departmentId, categoryId, priority, stateUt, escalationLevel, dateFrom, dateTo]);

  const openCreatePolicy = () => {
    setEditingPolicy(null);
    setPolicyName('');
    setPolicyCat('');
    setPolicyPrio('');
    setPolicyDept('');
    setPolicyState('');
    setAckHours(12);
    setAssignHours(24);
    setResolveHours(120);
    setL1Pct(75);
    setL3Hours(24);
    setWorkingMode('24x7_calendar');
    setHolidaysText('');
    setPauseStopsClock(true);
    setPolicyEnabled(true);
    setChangeSummary('');
    setPolicyModalOpen(true);
  };

  const openEditPolicy = (p: SlaPolicy) => {
    setEditingPolicy(p);
    setPolicyName(p.name);
    setPolicyCat(p.categoryId || '');
    setPolicyPrio(p.priority || '');
    setPolicyDept(p.departmentId || '');
    setPolicyState(p.stateUt || '');
    setAckHours(p.acknowledgementDeadlineHours);
    setAssignHours(p.assignmentDeadlineHours);
    setResolveHours(p.resolutionDeadlineHours);
    setL1Pct(p.level1ThresholdPercent);
    setL3Hours(p.level3AfterBreachHours);
    setWorkingMode(p.workingHoursPolicy);
    setHolidaysText((p.holidays || []).join(', '));
    setPauseStopsClock(p.pauseStopsClock);
    setPolicyEnabled(p.enabled);
    setChangeSummary('');
    setPolicyModalOpen(true);
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPolicy(true);
    try {
      const payload = {
        name: policyName,
        categoryId: policyCat || undefined,
        priority: (policyPrio || undefined) as IssuePriority | undefined,
        departmentId: policyDept || undefined,
        stateUt: policyState || undefined,
        acknowledgementDeadlineHours: Number(ackHours),
        assignmentDeadlineHours: Number(assignHours),
        resolutionDeadlineHours: Number(resolveHours),
        level1ThresholdPercent: Number(l1Pct),
        level3AfterBreachHours: Number(l3Hours),
        workingHoursPolicy: workingMode,
        holidays: holidaysText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        pauseStopsClock,
        enabled: policyEnabled,
        changeSummary: changeSummary || undefined,
      };
      if (editingPolicy) {
        await updateSlaPolicyApi(editingPolicy.id, payload);
        pushToast({ title: 'SLA policy updated (new version saved)', variant: 'success' });
      } else {
        await createSlaPolicyApi(payload);
        pushToast({ title: 'SLA policy created', variant: 'success' });
      }
      setPolicyModalOpen(false);
      void loadData();
    } catch (err) {
      pushToast({
        title: 'Failed to save SLA policy',
        message: err instanceof Error ? err.message : 'Check policy inputs.',
        variant: 'error',
      });
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleViewVersions = async (policyId: string) => {
    try {
      const res = await fetchSlaPolicyVersionsApi(policyId);
      setVersions(res.versions);
      setVersionsOpen(true);
    } catch (err) {
      pushToast({
        title: 'Could not load version history',
        message: err instanceof Error ? err.message : 'Error loading versions.',
        variant: 'error',
      });
    }
  };

  const handleRunEvaluation = async () => {
    setEvaluating(true);
    try {
      const res = await triggerSlaEvaluationApi();
      pushToast({
        title: 'SLA Evaluation Complete',
        message: `Evaluated ${res.evaluatedCount} active issues · ${res.escalationsCreated} new escalations · ${res.notificationsCreated} notifications.`,
        variant: 'success',
      });
      void loadData();
    } catch (err) {
      pushToast({
        title: 'SLA Evaluation failed',
        message: err instanceof Error ? err.message : 'Unable to run evaluation.',
        variant: 'error',
      });
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <DashboardLayout
      title="SLA & Automatic Escalations"
      breadcrumb="Operations / SLA Management"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            className="ct-btn-outline inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>
          {isAdmin && (
            <button
              type="button"
              disabled={evaluating}
              onClick={handleRunEvaluation}
              className="ct-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{evaluating ? 'Evaluating...' : 'Run SLA Evaluation'}</span>
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        {/* KPI Row */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <StatCard label="Active SLAs" value={summary?.totalActiveSlas ?? 0} icon={Timer} />
          <StatCard label="Approaching" value={summary?.approachingDeadlines ?? 0} icon={AlertTriangle} />
          <StatCard label="Overdue" value={summary?.overdueComplaints ?? 0} icon={ShieldAlert} />
          <StatCard label="Escalated" value={summary?.escalatedComplaints ?? 0} icon={Clock} />
          <StatCard label="Paused" value={summary?.pausedComplaints ?? 0} icon={PauseCircle} />
          <StatCard
            label="Compliance"
            value={`${summary?.compliancePercent ?? 100}% (${summary?.avgResolutionHours ?? 0}h)`}
            icon={CheckCircle2}
          />
        </div>

        {/* Filters */}
        <div className="ct-paper grid gap-3 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-7">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            aria-label="From date"
            className="h-10 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-xs text-[var(--ct-ink)]"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label="To date"
            className="h-10 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-xs text-[var(--ct-ink)]"
          />
          <select
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            className="h-10 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-xs text-[var(--ct-ink)]"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.departmentName}
              </option>
            ))}
          </select>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="h-10 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-xs text-[var(--ct-ink)]"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            className="h-10 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-xs text-[var(--ct-ink)]"
          >
            <option value="all">All Priorities</option>
            {ISSUE_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            value={stateUt}
            onChange={(e) => setStateUt(e.target.value)}
            className="h-10 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-xs text-[var(--ct-ink)]"
          >
            <option value="all">All States / UTs</option>
            {INDIA_STATES_AND_UTS.map((s) => (
              <option key={s.code} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={escalationLevel}
            onChange={(e) => setEscalationLevel(Number(e.target.value))}
            className="h-10 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-xs text-[var(--ct-ink)]"
          >
            <option value={0}>All Escalation Levels</option>
            <option value={1}>Level 1 (Approaching)</option>
            <option value={2}>Level 2 (Dept Head)</option>
            <option value={3}>Level 3 (Admin)</option>
          </select>
        </div>

        {/* Charts Row */}
        {summary && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="ct-paper rounded-2xl p-5">
              <h2 className="font-display text-base font-semibold text-[var(--ct-ink)]">
                Active Escalation Levels
              </h2>
              <div className="mt-4 space-y-3">
                {summary.byEscalationLevel.map((row) => {
                  const max = Math.max(1, ...summary.byEscalationLevel.map((r) => r.count));
                  return (
                    <div key={row.level} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[var(--ct-ink)]">{row.level}</span>
                        <span className="font-mono text-[var(--ct-muted)]">{row.count}</span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-[var(--ct-surface-subtle)]">
                        <div
                          className="ct-brand-gradient h-full rounded-full"
                          style={{ width: `${Math.round((row.count / max) * 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="ct-paper rounded-2xl p-5">
              <h2 className="font-display text-base font-semibold text-[var(--ct-ink)]">
                SLA Breaches by Category
              </h2>
              <div className="mt-4 space-y-3">
                {summary.byCategory.slice(0, 6).map((row) => (
                  <div key={row.category} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[var(--ct-ink)]">{row.category}</span>
                      <span className="font-mono text-[var(--ct-muted)]">
                        {row.breached} breached / {row.active} active
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-[var(--ct-surface-subtle)]">
                      <div
                        className="h-full rounded-full bg-red-600"
                        style={{
                          width: `${row.active > 0 ? Math.round((row.breached / row.active) * 100) : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Drill-down Table */}
        <div className="ct-paper overflow-hidden rounded-2xl">
          <div className="border-b border-[var(--ct-border)] px-5 py-4">
            <h2 className="font-display text-base font-semibold text-[var(--ct-ink)]">
              Complaint SLA Drill-Down ({summary?.items.length ?? 0})
            </h2>
          </div>
          {loading ? (
            <div className="p-4">
              <TableSkeleton rows={5} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] text-[var(--ct-muted)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Complaint</th>
                    <th className="px-4 py-3 font-semibold">Department</th>
                    <th className="px-4 py-3 font-semibold">Priority</th>
                    <th className="px-4 py-3 font-semibold">SLA State</th>
                    <th className="px-4 py-3 font-semibold">Deadline (IST)</th>
                    <th className="px-4 py-3 font-semibold">Level</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ct-border)]">
                  {(summary?.items ?? []).slice(0, 50).map(({ issue, sla }) => (
                    <tr key={issue.id} className="hover:bg-[var(--color-hover-background)]">
                      <td className="px-4 py-3">
                        <Link
                          to={`/issues/${issue.id}`}
                          className="font-semibold text-[var(--ct-accent)] hover:underline"
                        >
                          {issue.complaintNumber}
                        </Link>
                        <p className="line-clamp-1 text-[var(--ct-muted)]">{issue.title}</p>
                      </td>
                      <td className="px-4 py-3 text-[var(--ct-ink)]">
                        {issue.assignedDepartmentName || 'Unassigned'}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[var(--ct-ink)]">{issue.priority}</td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-[var(--ct-ink)]">
                          {sla.breachStatus.replace('_', ' ').toUpperCase()}
                        </span>
                        <p className="font-mono text-[11px] text-[var(--ct-muted)]">
                          {sla.remainingMs >= 0
                            ? `${formatSlaDuration(sla.remainingMs)} left`
                            : `${formatSlaDuration(sla.remainingMs)} overdue`}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-[var(--ct-muted)]">
                        {formatIstDateTime(sla.resolutionDeadlineAt)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[var(--ct-ink)]">
                        {sla.escalationLevel > 0 ? `L${sla.escalationLevel}` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Admin SLA Policy Management */}
        {isAdmin && (
          <div className="ct-paper rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--ct-ink)]">
                  Configurable SLA Policies (Versioned)
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ct-muted)]">
                  Operational SLA rules configured by administrators. New complaints snapshot the active policy so existing deadlines are never silently rewritten.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreatePolicy}
                className="ct-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New SLA Policy</span>
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {policies.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-4 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[var(--ct-ink)]">{p.name}</p>
                      <p className="text-[11px] text-[var(--ct-muted)]">
                        v{p.version} · {p.enabled ? 'Enabled' : 'Disabled'} ·{' '}
                        {p.workingHoursPolicy}
                      </p>
                    </div>
                  </div>
                  <p className="mt-2 text-[var(--ct-muted)]">
                    Ack: {p.acknowledgementDeadlineHours}h · Assign: {p.assignmentDeadlineHours}h ·
                    Resolve: {p.resolutionDeadlineHours}h
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => openEditPolicy(p)}
                      className="ct-btn-outline rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleViewVersions(p.id)}
                      className="ct-btn-tertiary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                    >
                      <History className="h-3 w-3" />
                      <span>Versions</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <Modal
        open={policyModalOpen}
        onClose={() => setPolicyModalOpen(false)}
        title={editingPolicy ? `Edit SLA Policy (v${editingPolicy.version + 1})` : 'Create SLA Policy'}
      >
        <form onSubmit={handleSavePolicy} className="space-y-3 text-xs">
          <input
            type="text"
            required
            minLength={3}
            value={policyName}
            onChange={(e) => setPolicyName(e.target.value)}
            placeholder="Policy Name (e.g., Critical Water Supply SLA)"
            className="h-10 w-full rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-sm text-[var(--ct-ink)]"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={policyCat}
              onChange={(e) => setPolicyCat(e.target.value)}
              className="h-9 rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] px-2 text-[var(--ct-ink)]"
            >
              <option value="">Any Category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={policyPrio}
              onChange={(e) => setPolicyPrio(e.target.value)}
              className="h-9 rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] px-2 text-[var(--ct-ink)]"
            >
              <option value="">Any Priority</option>
              {ISSUE_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={policyDept}
              onChange={(e) => setPolicyDept(e.target.value)}
              className="h-9 rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] px-2 text-[var(--ct-ink)]"
            >
              <option value="">Any Department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.departmentName}
                </option>
              ))}
            </select>
            <select
              value={policyState}
              onChange={(e) => setPolicyState(e.target.value)}
              className="h-9 rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] px-2 text-[var(--ct-ink)]"
            >
              <option value="">Any State/UT</option>
              {INDIA_STATES_AND_UTS.map((s) => (
                <option key={s.code} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span>Ack (hrs)</span>
              <input
                type="number"
                min={1}
                value={ackHours}
                onChange={(e) => setAckHours(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] px-2"
              />
            </label>
            <label className="space-y-1">
              <span>Assign (hrs)</span>
              <input
                type="number"
                min={1}
                value={assignHours}
                onChange={(e) => setAssignHours(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] px-2"
              />
            </label>
            <label className="space-y-1">
              <span>Resolve (hrs)</span>
              <input
                type="number"
                min={1}
                value={resolveHours}
                onChange={(e) => setResolveHours(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] px-2"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span>L1 Alert (% used)</span>
              <input
                type="number"
                min={50}
                max={99}
                value={l1Pct}
                onChange={(e) => setL1Pct(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] px-2"
              />
            </label>
            <label className="space-y-1">
              <span>L3 After Breach (hrs)</span>
              <input
                type="number"
                min={1}
                value={l3Hours}
                onChange={(e) => setL3Hours(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] px-2"
              />
            </label>
          </div>
          <select
            value={workingMode}
            onChange={(e) =>
              setWorkingMode(e.target.value as '24x7_calendar' | 'working_hours_ist')
            }
            className="h-9 w-full rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] px-2"
          >
            <option value="24x7_calendar">24x7 Calendar</option>
            <option value="working_hours_ist">Working Hours IST (Mon–Sat, excl. Holidays)</option>
          </select>
          <input
            type="text"
            value={holidaysText}
            onChange={(e) => setHolidaysText(e.target.value)}
            placeholder="Holidays YYYY-MM-DD (comma-separated)"
            className="h-9 w-full rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] px-2"
          />
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={pauseStopsClock}
                onChange={(e) => setPauseStopsClock(e.target.checked)}
              />
              <span>Pause stops SLA clock</span>
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={policyEnabled}
                onChange={(e) => setPolicyEnabled(e.target.checked)}
              />
              <span>Policy enabled</span>
            </label>
          </div>
          <input
            type="text"
            value={changeSummary}
            onChange={(e) => setChangeSummary(e.target.value)}
            placeholder="Change note for version history"
            className="h-9 w-full rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] px-2"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPolicyModalOpen(false)}
              className="ct-btn-outline rounded-lg px-4 py-2 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingPolicy}
              className="ct-btn-primary rounded-lg px-4 py-2 font-semibold disabled:opacity-50"
            >
              {savingPolicy ? 'Saving...' : 'Save Policy'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={versionsOpen}
        onClose={() => setVersionsOpen(false)}
        title="SLA Policy Version History"
      >
        <div className="space-y-2 text-xs">
          {versions.length === 0 ? (
            <p className="text-[var(--ct-muted)]">No version history found.</p>
          ) : (
            versions.map((v) => (
              <div
                key={v.id}
                className="rounded-lg border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-3"
              >
                <div className="flex justify-between font-semibold">
                  <span>Version {v.version}</span>
                  <span className="font-mono text-[11px] text-[var(--ct-muted)]">
                    {formatIstDateTime(v.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-[var(--ct-ink)]">{v.changeSummary}</p>
                <p className="mt-0.5 text-[var(--ct-muted)]">By {v.changedByName}</p>
              </div>
            ))
          )}
        </div>
      </Modal>
    </DashboardLayout>
  );
}
