import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Loader2,
  Wrench,
} from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { StatCard } from '../components/StatCard';
import { DataSourceNotice, PriorityIndicator, StatusBadge } from '../components/StatusAndPriority';
import { CategoryBreakdownChart } from '../components/AnalyticsCharts';
import { TableSkeleton } from '../components/UiPrimitives';
import { useToast } from '../context/ToastContext';
import { aiGenerateAuthorityInsights } from '../services/apiClient';
import { fetchDepartments, fetchIssuesWithSource } from '../services/civicService';
import { computeCivicAnalytics, isIssueOverdue } from '../utils/civicLogic';
import type { AiInsightsReport, CivicIssue, Department } from '../types/civic';

export default function AuthorityDashboardPage() {
  const { pushToast } = useToast();
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [source, setSource] = useState<'firestore' | 'demonstration'>('demonstration');
  const [loading, setLoading] = useState(true);

  const [aiLoading, setAiLoading] = useState(false);
  const [insights, setInsights] = useState<AiInsightsReport | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([fetchIssuesWithSource(), fetchDepartments()]).then(([res, depts]) => {
      if (!active) return;
      setIssues(res.issues);
      setSource(res.source);
      setDepartments(depts);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const summary = computeCivicAnalytics(issues);
  const criticalIssues = issues.filter(
    (i) => i.priority === 'Critical' && i.status !== 'Resolved' && i.status !== 'Verified'
  );
  const overdueIssues = issues.filter((i) => isIssueOverdue(i));

  const handleGenerateBriefing = async () => {
    if (issues.length === 0) return;
    setAiLoading(true);
    try {
      const report = await aiGenerateAuthorityInsights({
        issues,
        roleContext: 'authority',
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

  return (
    <DashboardLayout
      title="Authority Operations Console"
      breadcrumb="CivicTrack / Authority / Overview"
      actions={
        <Link
          to="/authority/issues"
          className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap hover:bg-[#166534]"
        >
          Manage Complaint Queue
        </Link>
      }
    >
      <div className="space-y-6">
        <DataSourceNotice source={source} compact />

        {loading ? (
          <TableSkeleton rows={4} />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Pending Intake"
                value={summary.pending}
                icon={Clock}
                tone="amber"
                sublabel="Submitted, Review, Assigned"
              />
              <StatCard
                label="Critical Priority"
                value={criticalIssues.length}
                icon={AlertTriangle}
                tone="critical"
                sublabel="Active safety-critical tickets"
              />
              <StatCard
                label="Overdue SLA"
                value={overdueIssues.length}
                icon={Wrench}
                tone={overdueIssues.length > 0 ? 'critical' : 'neutral'}
                sublabel="Exceeded priority turnaround"
              />
              <StatCard
                label="Resolution Rate"
                value={`${summary.resolutionRatePercent}%`}
                icon={CheckCircle2}
                tone="emerald"
                sublabel={`${summary.resolved} resolved of ${summary.total}`}
              />
            </div>

            {/* Gemini AI Authority Briefing */}
            <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Cpu className="h-5 w-5 text-[#14532D]" />
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#111827]">
                      AI Operational Insights & Recurring Patterns
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      Synthesizes active complaints into actionable department dispatch recommendations.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleGenerateBriefing}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                >
                  {aiLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{aiLoading ? 'Generating Briefing...' : 'Generate AI Briefing'}</span>
                </button>
              </div>

              {insights && (
                <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
                  <p className="text-sm leading-relaxed text-[#111827]">
                    {insights.executiveSummary}
                  </p>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4">
                      <h3 className="text-xs font-semibold text-[#111827]">
                        Recurring Civic Hotspots
                      </h3>
                      <ul className="mt-2.5 space-y-2.5 text-xs">
                        {insights.recurringPatterns.map((p) => (
                          <li key={p.patternTitle}>
                            <p className="font-semibold text-[#14532D]">
                              {p.patternTitle} ({p.affectedArea})
                            </p>
                            <p className="text-[#64748B]">{p.evidenceNote}</p>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4">
                      <h3 className="text-xs font-semibold text-[#111827]">
                        Recommended Department Actions
                      </h3>
                      <ul className="mt-2.5 space-y-2.5 text-xs">
                        {insights.actionableRecommendations.map((r) => (
                          <li key={r.actionTitle}>
                            <p className="font-semibold text-[#111827]">
                              {r.actionTitle} · {r.targetDepartment}
                            </p>
                            <p className="text-[#64748B]">{r.rationale}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#64748B]">{insights.explainabilityNotice}</p>
                </div>
              )}
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
                <h2 className="font-display text-lg font-semibold text-[#111827]">
                  Department Workload Overview
                </h2>
                <div className="mt-4 divide-y divide-slate-100">
                  {departments.map((dept) => {
                    const deptIssues = issues.filter(
                      (i) => i.assignedDepartmentId === dept.id
                    );
                    const deptResolved = deptIssues.filter(
                      (i) => i.status === 'Resolved' || i.status === 'Verified'
                    ).length;
                    return (
                      <div
                        key={dept.id}
                        className="flex items-center justify-between py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium text-[#111827]">{dept.departmentName}</p>
                          <p className="text-xs text-[#64748B]">{dept.contactEmail}</p>
                        </div>
                        <span className="font-mono text-xs text-[#64748B] tabular-nums">
                          {deptResolved}/{deptIssues.length} resolved
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
                <h2 className="font-display text-lg font-semibold text-[#111827]">
                  Category Volume & Completion
                </h2>
                <div className="mt-4">
                  <CategoryBreakdownChart data={summary.byCategory} />
                </div>
              </section>
            </div>

            <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-[#111827]">
                  Overdue & Critical Queue
                </h2>
                <Link
                  to="/authority/issues"
                  className="text-xs font-semibold text-[#14532D] hover:underline"
                >
                  Open full management table →
                </Link>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-[#64748B]">
                      <th className="py-2.5 pr-4">Complaint ID</th>
                      <th className="py-2.5 pr-4">Issue</th>
                      <th className="py-2.5 pr-4">Ward</th>
                      <th className="py-2.5 pr-4">Priority</th>
                      <th className="py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(overdueIssues.length > 0 ? overdueIssues : criticalIssues)
                      .slice(0, 6)
                      .map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#111827]">
                            <Link to={`/issues/${item.id}`} className="hover:underline">
                              {item.complaintNumber}
                            </Link>
                          </td>
                          <td className="py-3 pr-4 font-medium text-[#111827]">{item.title}</td>
                          <td className="py-3 pr-4 text-xs text-[#64748B]">{item.areaWard}</td>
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
