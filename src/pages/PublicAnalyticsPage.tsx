import { useEffect, useState } from 'react';
import { Navbar } from '../components/Navbar';
import { StatCard } from '../components/StatCard';
import { DataSourceNotice } from '../components/StatusAndPriority';
import {
  AreaPerformanceChart,
  CategoryBreakdownChart,
  ResolutionTrendChart,
} from '../components/AnalyticsCharts';
import { fetchIssuesWithSource } from '../services/civicService';
import { computeCivicAnalytics } from '../utils/civicLogic';
import type { CivicIssue } from '../types/civic';

export default function PublicAnalyticsPage() {
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [source, setSource] = useState<'firestore' | 'demonstration'>('demonstration');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchIssuesWithSource().then((res) => {
      if (!active) return;
      setIssues(res.issues);
      setSource(res.source);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const summary = computeCivicAnalytics(issues);

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#111827] sm:text-3xl">
            Public Transparency Analytics
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Open civic performance metrics across categories, municipal wards, and resolution trends.
          </p>
        </div>

        <div className="mt-5">
          <DataSourceNotice source={source} />
        </div>

        {loading ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
            ))}
          </div>
        ) : (
          <>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard label="Total Reports" value={summary.total} sublabel="All civic submissions" />
              <StatCard
                label="Resolved & Verified"
                value={summary.resolved}
                sublabel={`${summary.verified} citizen-verified`}
                tone="emerald"
              />
              <StatCard
                label="Pending & In Progress"
                value={summary.pending + summary.inProgress}
                sublabel={`${summary.overdue} exceeding SLA`}
                tone="amber"
              />
              <StatCard
                label="Resolution Rate"
                value={`${summary.resolutionRatePercent}%`}
                sublabel={
                  summary.avgResolutionHours > 0
                    ? `Avg ${summary.avgResolutionHours} hrs to resolve`
                    : 'Awaiting completed resolutions'
                }
              />
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-6">
                <h2 className="font-display text-lg font-semibold text-[#111827]">
                  Category-Wise Resolution
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Share of reported issues completed per municipal category.
                </p>
                <div className="mt-5">
                  <CategoryBreakdownChart data={summary.byCategory} />
                </div>
              </section>

              <section className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-6">
                <h2 className="font-display text-lg font-semibold text-[#111827]">
                  Area & Ward Statistics
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Total volume versus resolved issues across city districts.
                </p>
                <div className="mt-5">
                  <AreaPerformanceChart data={summary.byArea} />
                </div>
              </section>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <section className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
                <h2 className="font-display text-lg font-semibold text-[#111827]">
                  Resolution Trends
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Reported versus resolved complaint volume by submission period.
                </p>
                <div className="mt-5">
                  <ResolutionTrendChart data={summary.monthlyTrend} />
                </div>
              </section>

              <section className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5">
                <h2 className="font-display text-lg font-semibold text-[#111827]">
                  Pipeline Breakdown
                </h2>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-medium text-[#64748B]">
                        <th className="py-2.5">Workflow Status</th>
                        <th className="py-2.5 text-right">Count</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {summary.byStatus.map((row) => (
                        <tr key={row.status}>
                          <td className="py-2.5 font-medium text-[#111827]">{row.status}</td>
                          <td className="py-2.5 text-right font-mono tabular-nums text-[#64748B]">
                            {row.count}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
