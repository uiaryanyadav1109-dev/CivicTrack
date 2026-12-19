import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  Flame,
  Info,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { PublicFooter } from '../components/PublicFooter';
import { StatCard } from '../components/StatCard';
import { DataSourceNotice, PriorityIndicator, StatusBadge } from '../components/StatusAndPriority';
import {
  AreaPerformanceChart,
  CivicAnalyticsFilterBar,
  ComplaintTrendChart,
  DepartmentComparisonChart,
  PriorityDistributionChart,
  ResolutionPerformanceChart,
  StatusDistributionChart,
} from '../components/AnalyticsCharts';
import {
  CivicPrintReportButton,
  CivicReportPrintView,
} from '../components/CivicReportPrintView';
import {
  buildPublicAnalyticsCsvUrl,
  fetchPublicAnalytics,
} from '../services/apiClient';
import { useLanguage } from '../context/LanguageContext';
import { DEFAULT_ANALYTICS_FILTERS } from '../utils/analyticsLogic';
import { formatIndianNumber } from '../utils/indiaFormat';
import type {
  AnalyticsFilterState,
  PublicTransparencyPayload,
} from '../types/civic';

export default function PublicAnalyticsPage() {
  const { t } = useLanguage();
  const [filters, setFilters] = useState<AnalyticsFilterState>(DEFAULT_ANALYTICS_FILTERS);
  const [payload, setPayload] = useState<PublicTransparencyPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const timer = setTimeout(() => {
      fetchPublicAnalytics(filters)
        .then((res) => {
          if (!active) return;
          setPayload(res);
          setLoading(false);
        })
        .catch((err) => {
          if (!active) return;
          setError(err instanceof Error ? err.message : 'Unable to load public transparency metrics.');
          setLoading(false);
        });
    }, 120);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [filters]);

  const kpis = payload?.kpis;

  return (
    <div className="ct-aurora-bg min-h-screen text-[var(--ct-ink)]">
      <div className="print:hidden">
        <Navbar />
      </div>

      <main className="ct-animate-fade-in mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="print:hidden flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[var(--ct-accent)]">
              CivicTrack {t.brandCountry} · Open Accountability
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[var(--ct-ink)] sm:text-3xl">
              {t.analyticsPageTitle}
            </h1>
            <p className="mt-1 text-sm text-[var(--ct-muted)]">{t.analyticsPageSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={buildPublicAnalyticsCsvUrl(filters)}
              download="civictrack-india-public-analytics.csv"
              className="ct-neu ct-btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[var(--ct-ink)] hover:bg-[var(--ct-surface-subtle)]"
            >
              <Download className="h-3.5 w-3.5 text-[var(--ct-accent)]" />
              <span>Export Public CSV</span>
            </a>
            <CivicPrintReportButton />
          </div>
        </div>

        <div className="print:hidden mt-5 space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50/75 px-4 py-3 text-xs leading-relaxed text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/25 dark:text-amber-200">
            {t.analyticsHonestDisclaimer}
          </div>
          <DataSourceNotice source={payload?.source ?? 'demonstration'} />

          <CivicAnalyticsFilterBar
            filters={filters}
            onChange={setFilters}
            onReset={() => setFilters({ ...DEFAULT_ANALYTICS_FILTERS })}
            categories={payload?.filterOptions.categories ?? []}
            departments={payload?.filterOptions.departments ?? []}
            areas={payload?.filterOptions.areas ?? []}
          />
        </div>

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-[#DC2626] dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
          >
            {error}
          </div>
        )}

        {loading && !payload ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]"
              />
            ))}
          </div>
        ) : payload && kpis ? (
          <>
            {/* Printable Report View (visible on print / Save as PDF) */}
            <CivicReportPrintView
              title="Public Municipal Transparency Report"
              scopeLabel="City-Wide Public Aggregate (PII Stripped)"
              payload={payload}
            />

            <div className="print:hidden space-y-6 mt-6">
              {/* Privacy & Source Metadata Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-selection-border)]/80 bg-white px-4 py-3 text-xs text-[#475569] dark:border-[var(--color-selection-border)] dark:bg-[var(--ct-surface)] dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#10B981]" />
                  <span>
                    <strong className="text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">Privacy Safeguard:</strong> Personal reporter
                    details, internal authority notes, officer identifiers, and exact residential house
                    coordinates are excluded from public analytics.
                  </span>
                </div>
                <span className="font-mono text-[11px] tabular-nums text-[#64748B] dark:text-slate-400">
                  Window: {payload.methodology.periodWindow}
                </span>
              </div>

              {/* KPI Strip */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Filtered Civic Reports"
                  value={formatIndianNumber(kpis.totalComplaints)}
                  sublabel={
                    kpis.periodReceivedDeltaPercent !== null
                      ? `${kpis.periodReceivedDeltaPercent >= 0 ? '+' : ''}${kpis.periodReceivedDeltaPercent}% vs prior period`
                      : 'No prior baseline for comparison'
                  }
                />
                <StatCard
                  label="Resolved & Verified"
                  value={formatIndianNumber(kpis.resolvedComplaints)}
                  sublabel={
                    kpis.citizenSatisfactionRatePercent !== null
                      ? `${kpis.citizenSatisfactionRatePercent}% citizen-verified closure`
                      : 'Awaiting citizen verification data'
                  }
                  tone="emerald"
                />
                <StatCard
                  label="Active Backlog"
                  value={formatIndianNumber(kpis.openComplaints)}
                  sublabel={`${formatIndianNumber(kpis.overdueComplaints)} exceeding active SLA targets`}
                  tone={kpis.overdueComplaints > 0 ? 'amber' : 'neutral'}
                />
                <StatCard
                  label="Resolution Success & Speed"
                  value={`${kpis.resolutionSuccessRatePercent}%`}
                  sublabel={
                    kpis.avgResolutionHours > 0
                      ? `Avg ${kpis.avgResolutionHours} hrs to repair`
                      : 'Pending resolved timelines'
                  }
                />
              </div>

              {/* Complaint Volume & Resolution Trend */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <section className="min-w-0 rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] lg:col-span-8">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        Complaint Volume &amp; Resolution Trend
                      </h2>
                      <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                        Submitted, resolved, and reopened counts grouped by {filters.granularity} intervals.
                      </p>
                    </div>
                    <span className="rounded-md border border-slate-200 bg-[var(--ct-canvas)] px-2.5 py-1 font-mono text-[11px] text-[#475569] tabular-nums dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-300">
                      {payload.trends.length} interval{payload.trends.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="mt-5">
                    <ComplaintTrendChart data={payload.trends} granularity={filters.granularity} />
                  </div>
                </section>

                <section className="min-w-0 space-y-6 rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] lg:col-span-4">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      Workflow Status Split
                    </h2>
                    <div className="mt-3">
                      <StatusDistributionChart data={payload.byStatus} />
                    </div>
                  </div>
                  <div className="border-t border-slate-100 pt-4 dark:border-[var(--ct-border)]">
                    <h3 className="font-display text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      Severity Breakdown
                    </h3>
                    <div className="mt-3">
                      <PriorityDistributionChart data={payload.byPriority} />
                    </div>
                  </div>
                </section>
              </div>

              {/* Category Performance & Departmental Comparison */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section className="min-w-0 rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
                  <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Category Resolution &amp; Turnaround Speed
                  </h2>
                  <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                    Completion rate and average resolution hours per civic infrastructure category.
                  </p>
                  <div className="mt-5">
                    <ResolutionPerformanceChart data={payload.byCategory} />
                  </div>
                </section>

                <section className="min-w-0 rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
                  <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Departmental Performance (Severity-Weighted)
                  </h2>
                  <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                    Evaluated alongside case severity mix so complex critical dispatches are interpreted fairly.
                  </p>
                  <div className="mt-5">
                    <DepartmentComparisonChart data={payload.departmentAggregates} />
                  </div>
                </section>
              </div>

              {/* Area Stats & Recurring Civic Hotspots */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <section className="min-w-0 rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] lg:col-span-5">
                  <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Ward &amp; District Resolution
                  </h2>
                  <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                    Submitted density versus verified completion across municipal wards.
                  </p>
                  <div className="mt-5">
                    <AreaPerformanceChart
                      data={payload.areaStats.map((a) => ({
                        area: a.areaWard,
                        total: a.total,
                        resolved: a.resolved,
                      }))}
                    />
                  </div>
                </section>

                <section className="min-w-0 rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] lg:col-span-7">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Flame className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                        <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                          Recurring Civic Hotspots
                        </h2>
                      </div>
                      <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                        Identifies repeat problem areas and infrastructure failure clusters (distinct
                        from individual duplicate tickets).
                      </p>
                    </div>
                    <Link
                      to="/map"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ct-accent)] hover:underline dark:text-[var(--ct-accent)]"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      <span>Inspect Map Hotspots</span>
                    </Link>
                  </div>

                  {payload.recurringHotspots.length === 0 ? (
                    <p className="mt-5 rounded-lg border border-slate-200 bg-[var(--ct-canvas)] p-4 text-xs text-[#64748B] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-400">
                      No recurring multi-incident hotspots detected within the current filter selection.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {payload.recurringHotspots.map((spot) => (
                        <div
                          key={spot.id}
                          className="rounded-lg border border-amber-200 bg-amber-50/40 p-4 text-xs dark:border-amber-800/60 dark:bg-amber-950/25"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                              {spot.areaWard} · {spot.categoryName}
                            </p>
                            <span className="font-mono font-semibold text-amber-900 tabular-nums dark:text-amber-300">
                              {spot.incidentCount} incidents · {spot.unresolvedCount} open
                              {spot.reopenTotal > 0 ? ` · ${spot.reopenTotal} reopened` : ''}
                            </span>
                          </div>
                          <p className="mt-1 text-[#475569] dark:text-slate-300">{spot.observation}</p>
                          <p className="mt-1 text-[11px] text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                            {spot.distinctionNote} · Approx grid ({spot.centerLatitude}, {spot.centerLongitude})
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Sanitized Recently Resolved Highlights */}
              <section className="rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                    <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      Recently Resolved &amp; Citizen-Verified Works
                    </h2>
                  </div>
                  <span className="text-xs text-[#64748B] dark:text-slate-400">
                    Public complaint identifiers only · private reporter data omitted
                  </span>
                </div>

                {payload.recentlyResolved.length === 0 ? (
                  <p className="mt-4 text-xs text-[#64748B] dark:text-slate-400">
                    No completed resolutions match the active filter criteria.
                  </p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-[var(--ct-canvas)] text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-400">
                          <th className="px-3 py-2.5">Complaint ID</th>
                          <th className="px-3 py-2.5">Issue Summary</th>
                          <th className="px-3 py-2.5">Ward &amp; Category</th>
                          <th className="px-3 py-2.5">Priority</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-3 py-2.5 text-right">Turnaround</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                        {payload.recentlyResolved.map((item) => (
                          <tr key={item.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]">
                            <td className="px-3 py-3 font-mono text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                              <Link to={`/issues/${item.id}`} className="hover:underline">
                                {item.complaintNumber}
                              </Link>
                            </td>
                            <td className="px-3 py-3 font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                              {item.title}
                            </td>
                            <td className="px-3 py-3 text-xs text-[#475569] dark:text-slate-400">
                              {item.areaWard} · {item.categoryName}
                            </td>
                            <td className="px-3 py-3">
                              <PriorityIndicator priority={item.priority} />
                            </td>
                            <td className="px-3 py-3">
                              <StatusBadge status={item.status} />
                            </td>
                            <td className="px-3 py-3 text-right font-mono text-xs text-[#475569] tabular-nums dark:text-slate-400">
                              {item.resolutionHours !== undefined ? `${item.resolutionHours} hrs` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Transparent Methodology & Limitations */}
              <section className="rounded-xl border border-slate-200 bg-white p-5 text-xs text-[#475569] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-400">
                <div className="flex items-center gap-2 font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  <Info className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                  <span>Analytics Methodology &amp; Data Limitations</span>
                </div>
                <div className="mt-3 grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Calculation Rules</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4">
                      {payload.methodology.calculationNotes.map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Known Limitations</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4">
                      {payload.methodology.limitations.map((l) => (
                        <li key={l}>{l}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            </div>
          </>
        ) : null}
      </main>
      <PublicFooter />
    </div>
  );
}
