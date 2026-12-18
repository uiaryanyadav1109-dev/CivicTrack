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
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="print:hidden">
        <Navbar />
      </div>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="print:hidden flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#14532D]">
              CivicTrack {t.brandCountry} · Open Accountability
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#111827] sm:text-3xl">
              {t.analyticsPageTitle}
            </h1>
            <p className="mt-1 text-sm text-[#64748B]">{t.analyticsPageSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={buildPublicAnalyticsCsvUrl(filters)}
              download="civictrack-india-public-analytics.csv"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-[#14532D]" />
              <span>Export Public CSV</span>
            </a>
            <CivicPrintReportButton />
          </div>
        </div>

        <div className="print:hidden mt-5 space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs leading-relaxed text-amber-950">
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
            className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-[#DC2626]"
          >
            {error}
          </div>
        )}

        {loading && !payload ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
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
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-xs text-[#64748B]">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                  <span>
                    <strong className="text-[#14532D]">Privacy Safeguard:</strong> Personal reporter
                    details, internal authority notes, officer identifiers, and exact residential house
                    coordinates are excluded from public analytics.
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[#64748B]">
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
                <section className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-8">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-semibold text-[#111827]">
                        Complaint Volume &amp; Resolution Trend
                      </h2>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        Submitted, resolved, and reopened counts grouped by {filters.granularity} intervals.
                      </p>
                    </div>
                    <span className="rounded bg-slate-100 px-2.5 py-1 font-mono text-[11px] text-[#64748B]">
                      {payload.trends.length} interval{payload.trends.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="mt-5">
                    <ComplaintTrendChart data={payload.trends} granularity={filters.granularity} />
                  </div>
                </section>

                <section className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-4 space-y-6">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#111827]">
                      Workflow Status Split
                    </h2>
                    <div className="mt-3">
                      <StatusDistributionChart data={payload.byStatus} />
                    </div>
                  </div>
                  <div className="border-t border-slate-100 pt-4">
                    <h3 className="font-display text-sm font-semibold text-[#111827]">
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
                <section className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-6">
                  <h2 className="font-display text-lg font-semibold text-[#111827]">
                    Category Resolution &amp; Turnaround Speed
                  </h2>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Completion rate and average resolution hours per civic infrastructure category.
                  </p>
                  <div className="mt-5">
                    <ResolutionPerformanceChart data={payload.byCategory} />
                  </div>
                </section>

                <section className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-6">
                  <h2 className="font-display text-lg font-semibold text-[#111827]">
                    Departmental Performance (Severity-Weighted)
                  </h2>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Evaluated alongside case severity mix so complex critical dispatches are interpreted fairly.
                  </p>
                  <div className="mt-5">
                    <DepartmentComparisonChart data={payload.departmentAggregates} />
                  </div>
                </section>
              </div>

              {/* Area Stats & Recurring Civic Hotspots */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <section className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5">
                  <h2 className="font-display text-lg font-semibold text-[#111827]">
                    Ward &amp; District Resolution
                  </h2>
                  <p className="mt-1 text-xs text-[#64748B]">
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

                <section className="min-w-0 rounded-xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <Flame className="h-4 w-4 text-amber-600" />
                        <h2 className="font-display text-lg font-semibold text-[#111827]">
                          Recurring Civic Hotspots
                        </h2>
                      </div>
                      <p className="mt-1 text-xs text-[#64748B]">
                        Identifies repeat problem areas and infrastructure failure clusters (distinct
                        from individual duplicate tickets).
                      </p>
                    </div>
                    <Link
                      to="/map"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D] hover:underline"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      <span>Inspect Map Hotspots</span>
                    </Link>
                  </div>

                  {payload.recurringHotspots.length === 0 ? (
                    <p className="mt-5 rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 text-xs text-[#64748B]">
                      No recurring multi-incident hotspots detected within the current filter selection.
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {payload.recurringHotspots.map((spot) => (
                        <div
                          key={spot.id}
                          className="rounded-lg border border-amber-200 bg-amber-50/40 p-4 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-semibold text-[#111827]">
                              {spot.areaWard} · {spot.categoryName}
                            </p>
                            <span className="font-mono font-semibold text-amber-900 tabular-nums">
                              {spot.incidentCount} incidents · {spot.unresolvedCount} open
                              {spot.reopenTotal > 0 ? ` · ${spot.reopenTotal} reopened` : ''}
                            </span>
                          </div>
                          <p className="mt-1 text-[#64748B]">{spot.observation}</p>
                          <p className="mt-1 text-[11px] text-[#14532D]">
                            {spot.distinctionNote} · Approx grid ({spot.centerLatitude}, {spot.centerLongitude})
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Sanitized Recently Resolved Highlights */}
              <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                    <h2 className="font-display text-lg font-semibold text-[#111827]">
                      Recently Resolved &amp; Citizen-Verified Works
                    </h2>
                  </div>
                  <span className="text-xs text-[#64748B]">
                    Public complaint identifiers only · private reporter data omitted
                  </span>
                </div>

                {payload.recentlyResolved.length === 0 ? (
                  <p className="mt-4 text-xs text-[#64748B]">
                    No completed resolutions match the active filter criteria.
                  </p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-medium text-[#64748B]">
                          <th className="py-2.5 pr-4">Complaint ID</th>
                          <th className="py-2.5 pr-4">Issue Summary</th>
                          <th className="py-2.5 pr-4">Ward &amp; Category</th>
                          <th className="py-2.5 pr-4">Priority</th>
                          <th className="py-2.5 pr-4">Status</th>
                          <th className="py-2.5 text-right">Turnaround</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {payload.recentlyResolved.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50">
                            <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#14532D]">
                              <Link to={`/issues/${item.id}`} className="hover:underline">
                                {item.complaintNumber}
                              </Link>
                            </td>
                            <td className="py-3 pr-4 font-medium text-[#111827]">{item.title}</td>
                            <td className="py-3 pr-4 text-xs text-[#64748B]">
                              {item.areaWard} · {item.categoryName}
                            </td>
                            <td className="py-3 pr-4">
                              <PriorityIndicator priority={item.priority} />
                            </td>
                            <td className="py-3 pr-4">
                              <StatusBadge status={item.status} />
                            </td>
                            <td className="py-3 text-right font-mono text-xs text-[#64748B] tabular-nums">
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
              <section className="rounded-xl border border-slate-200 bg-white p-5 text-xs text-[#64748B]">
                <div className="flex items-center gap-2 font-semibold text-[#111827]">
                  <Info className="h-4 w-4 text-[#14532D]" />
                  <span>Analytics Methodology &amp; Data Limitations</span>
                </div>
                <div className="mt-3 grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="font-semibold text-[#111827]">Calculation Rules</p>
                    <ul className="mt-1.5 list-disc pl-4 space-y-1">
                      {payload.methodology.calculationNotes.map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-[#111827]">Known Limitations</p>
                    <ul className="mt-1.5 list-disc pl-4 space-y-1">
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
    </div>
  );
}
