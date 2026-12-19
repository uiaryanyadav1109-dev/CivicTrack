import { Cpu, Filter, RotateCcw } from 'lucide-react';
import type {
  AnalyticsDatePreset,
  AnalyticsFilterState,
  CategoryAnalyticsRow,
  CivicAiInsightsSummary,
  IssuePriority,
  IssueStatus,
  PriorityAnalyticsRow,
  TrendBucketPoint,
  TrendGranularity,
} from '../types/civic';
import { ISSUE_PRIORITIES, ISSUE_STATUS_PIPELINE } from '../utils/civicLogic';
import type { CivicAnalyticsSummary } from '../utils/civicLogic';
import { DEFAULT_ANALYTICS_FILTERS } from '../utils/analyticsLogic';
import { INDIA_STATES_AND_UTS } from '../utils/indiaGeo';

export function CategoryBreakdownChart({
  data,
}: {
  data: CivicAnalyticsSummary['byCategory'];
}) {
  const maxCount = Math.max(1, ...data.map((d) => d.count));
  return (
    <div className="space-y-3">
      {data.map((item) => {
        const totalPct = Math.round((item.count / maxCount) * 100);
        const resolvedPct = item.count > 0 ? Math.round((item.resolvedCount / item.count) * 100) : 0;
        return (
          <div key={item.name} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#0F172A] dark:text-slate-100">{item.name}</span>
              <span className="font-mono text-[#475569] tabular-nums dark:text-slate-400">
                {item.resolvedCount}/{item.count} resolved ({resolvedPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#1F2E2A]">
              <div
                className="relative h-full rounded-full bg-slate-300 transition-all duration-500 dark:bg-[#2F463F]"
                style={{ width: `${totalPct}%` }}
              >
                <div
                  className="ct-brand-gradient h-full rounded-full transition-all duration-500"
                  style={{ width: `${resolvedPct}%` }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function AreaPerformanceChart({
  data,
}: {
  data: CivicAnalyticsSummary['byArea'];
}) {
  const maxTotal = Math.max(1, ...data.map((d) => d.total));
  return (
    <div className="space-y-3">
      {data.map((row) => {
        const widthPct = Math.round((row.total / maxTotal) * 100);
        const resolvedWidth = row.total > 0 ? Math.round((row.resolved / row.total) * 100) : 0;
        return (
          <div key={row.area} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#0F172A] dark:text-slate-100">{row.area}</span>
              <span className="font-mono text-[#475569] tabular-nums dark:text-slate-400">
                {row.total} total · {row.resolved} resolved
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#1F2E2A]">
              <div
                className="h-full rounded-full bg-[var(--ct-brand)] transition-all duration-500 dark:bg-emerald-800"
                style={{ width: `${widthPct}%` }}
              >
                <div
                  className="h-full rounded-full bg-[#10B981]"
                  style={{ width: `${resolvedWidth}%` }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ResolutionTrendChart({
  data,
}: {
  data: CivicAnalyticsSummary['monthlyTrend'];
}) {
  if (data.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-[#64748B] dark:text-slate-400">
        No trend intervals available yet.
      </p>
    );
  }

  const maxVal = Math.max(1, ...data.flatMap((d) => [d.reported, d.resolved]));
  const barWidth = 28;
  const groupWidth = 84;
  const chartHeight = 170;
  const svgWidth = Math.max(320, data.length * groupWidth + 40);

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${svgWidth} ${chartHeight + 36}`}
        className="h-52 w-full min-w-[260px]"
        role="img"
        aria-label="Reported versus resolved complaints trend chart"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
          const y = chartHeight - tick * (chartHeight - 20);
          return (
            <line
              key={tick}
              x1="20"
              y1={y}
              x2={svgWidth - 10}
              y2={y}
              stroke="#94A3B8"
              strokeOpacity="0.35"
              strokeDasharray="3 3"
            />
          );
        })}

        {data.map((d, idx) => {
          const xBase = 32 + idx * groupWidth;
          const reportedH = Math.max(4, (d.reported / maxVal) * (chartHeight - 28));
          const resolvedH = Math.max(4, (d.resolved / maxVal) * (chartHeight - 28));
          return (
            <g key={d.label}>
              <rect
                x={xBase}
                y={chartHeight - reportedH}
                width={barWidth}
                height={reportedH}
                rx="4"
                fill="#14532D"
              />
              <rect
                x={xBase + barWidth + 6}
                y={chartHeight - resolvedH}
                width={barWidth}
                height={resolvedH}
                rx="4"
                fill="#10B981"
              />
              <text
                x={xBase + barWidth}
                y={chartHeight + 20}
                textAnchor="middle"
                fontSize="11"
                fill="#94A3B8"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex items-center gap-5 text-xs text-[#64748B] dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--ct-brand)]" />
          Reported Issues
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#10B981]" />
          Resolved / Verified
        </span>
      </div>
    </div>
  );
}

// --- Interactive Analytics Components ---

const filterSelectCls =
  'h-9 rounded-lg border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100 dark:focus:border-[var(--ct-accent)]';

export function CivicAnalyticsFilterBar({
  filters,
  onChange,
  onReset,
  categories,
  departments,
  areas,
  officers,
  hideDepartmentFilter = false,
}: {
  filters: AnalyticsFilterState;
  onChange: (next: AnalyticsFilterState) => void;
  onReset?: () => void;
  categories: Array<{ id: string; name: string }>;
  departments: Array<{ id: string; name: string }>;
  areas: string[];
  officers?: Array<{ officerId: string; officerName: string }>;
  hideDepartmentFilter?: boolean;
}) {
  const update = <K extends keyof AnalyticsFilterState>(key: K, value: AnalyticsFilterState[K]) => {
    onChange({ ...filters, [key]: value });
  };

  const resetAll = () => {
    if (onReset) {
      onReset();
    } else {
      onChange({ ...DEFAULT_ANALYTICS_FILTERS });
    }
  };

  return (
    <section
      aria-label="Analytics filters"
      className="print:hidden rounded-xl border border-[var(--ct-border)] bg-white p-4 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-[var(--ct-border)]">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
          <span className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
            Interactive Analytical Filters
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap gap-0.5 rounded-lg border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-0.5 text-[11px] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]">
            {(
              [
                { id: '7d', label: '7D' },
                { id: '30d', label: '30D' },
                { id: '90d', label: '90D' },
                { id: '365d', label: '1Y' },
                { id: 'all', label: 'All' },
                { id: 'custom', label: 'Custom' },
              ] as Array<{ id: AnalyticsDatePreset; label: string }>
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => update('datePreset', preset.id)}
                className={`rounded-md px-2.5 py-1 font-semibold transition-colors whitespace-nowrap ${
                  filters.datePreset === preset.id
                    ? 'bg-[var(--ct-brand)] text-white dark:bg-[var(--ct-brand)]'
                    : 'text-[#475569] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Trend time granularity"
            value={filters.granularity}
            onChange={(e) => update('granularity', e.target.value as TrendGranularity)}
            className="h-9 rounded-lg border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100"
          >
            <option value="daily">Daily Trend</option>
            <option value="weekly">Weekly Trend</option>
            <option value="monthly">Monthly Trend</option>
            <option value="yearly">Yearly Trend</option>
          </select>

          <button
            type="button"
            onClick={resetAll}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--ct-border)] px-2.5 py-1.5 text-xs font-medium text-[#475569] transition-colors hover:bg-slate-50 hover:text-[#0F172A] dark:border-[var(--ct-border)] dark:text-slate-300 dark:hover:bg-[var(--ct-surface-subtle)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      <div
        className={`mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 ${
          hideDepartmentFilter && !(officers && officers.length > 0)
            ? 'lg:grid-cols-5'
            : 'lg:grid-cols-6'
        }`}
      >
        {filters.datePreset === 'custom' && (
          <>
            <input
              type="date"
              aria-label="From date"
              value={filters.fromDate}
              onChange={(e) => update('fromDate', e.target.value)}
              className={filterSelectCls}
            />
            <input
              type="date"
              aria-label="To date"
              value={filters.toDate}
              onChange={(e) => update('toDate', e.target.value)}
              className={filterSelectCls}
            />
          </>
        )}

        {!hideDepartmentFilter && (
          <select
            aria-label="Filter by department"
            value={filters.departmentId}
            onChange={(e) => update('departmentId', e.target.value)}
            className={filterSelectCls}
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        )}

        <select
          aria-label="Filter by category"
          value={filters.categoryId}
          onChange={(e) => update('categoryId', e.target.value)}
          className={filterSelectCls}
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={filters.status}
          onChange={(e) => update('status', e.target.value)}
          className={filterSelectCls}
        >
          <option value="all">All Statuses</option>
          {ISSUE_STATUS_PIPELINE.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by priority"
          value={filters.priority}
          onChange={(e) => update('priority', e.target.value)}
          className={filterSelectCls}
        >
          <option value="all">All Priorities</option>
          {ISSUE_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by Indian State or UT"
          value={filters.stateUt}
          onChange={(e) => update('stateUt', e.target.value)}
          className={filterSelectCls}
        >
          <option value="all">All States &amp; UTs (India)</option>
          {INDIA_STATES_AND_UTS.map((st) => (
            <option key={st.code} value={st.name}>
              {st.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by area or ward"
          value={filters.areaWard}
          onChange={(e) => update('areaWard', e.target.value)}
          className={filterSelectCls}
        >
          <option value="all">All Wards / Areas</option>
          {areas.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        {officers && officers.length > 0 && (
          <select
            aria-label="Filter by assigned officer"
            value={filters.officerId}
            onChange={(e) => update('officerId', e.target.value)}
            className={filterSelectCls}
          >
            <option value="all">All Officers</option>
            {officers.map((off) => (
              <option key={off.officerId} value={off.officerId}>
                {off.officerName}
              </option>
            ))}
          </select>
        )}
      </div>
    </section>
  );
}

export function ComplaintTrendChart({
  data,
  granularity,
}: {
  data: TrendBucketPoint[];
  granularity: TrendGranularity;
}) {
  if (data.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-[#64748B] dark:text-slate-400">
        No complaint trend intervals match the active filters.
      </p>
    );
  }

  const maxVal = Math.max(1, ...data.flatMap((d) => [d.reported, d.resolved, d.reopened]));
  const barWidth = 20;
  const groupWidth = 86;
  const chartHeight = 185;
  const svgWidth = Math.max(360, data.length * groupWidth + 44);

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${svgWidth} ${chartHeight + 42}`}
        className="h-56 w-full min-w-[300px]"
        role="img"
        aria-label={`Complaint volume and resolution trend (${granularity})`}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
          const y = chartHeight - tick * (chartHeight - 24);
          return (
            <g key={tick}>
              <line
                x1="28"
                y1={y}
                x2={svgWidth - 10}
                y2={y}
                stroke="#94A3B8"
                strokeOpacity="0.35"
                strokeDasharray="3 3"
              />
              <text x="6" y={y + 4} fontSize="10" fill="#94A3B8">
                {Math.round(maxVal * tick)}
              </text>
            </g>
          );
        })}

        {data.map((d, idx) => {
          const xBase = 40 + idx * groupWidth;
          const repH = d.reported > 0 ? Math.max(4, (d.reported / maxVal) * (chartHeight - 28)) : 0;
          const resH = d.resolved > 0 ? Math.max(4, (d.resolved / maxVal) * (chartHeight - 28)) : 0;
          const reoH = d.reopened > 0 ? Math.max(4, (d.reopened / maxVal) * (chartHeight - 28)) : 0;
          return (
            <g key={d.key}>
              <rect
                x={xBase}
                y={chartHeight - repH}
                width={barWidth}
                height={repH}
                rx="3"
                fill="#14532D"
              >
                <title>{`${d.label}: ${d.reported} reported`}</title>
              </rect>
              <rect
                x={xBase + barWidth + 4}
                y={chartHeight - resH}
                width={barWidth}
                height={resH}
                rx="3"
                fill="#10B981"
              >
                <title>{`${d.label}: ${d.resolved} resolved`}</title>
              </rect>
              {d.reopened > 0 && (
                <rect
                  x={xBase + (barWidth + 4) * 2}
                  y={chartHeight - reoH}
                  width={10}
                  height={reoH}
                  rx="2"
                  fill="#DC2626"
                >
                  <title>{`${d.label}: ${d.reopened} reopened`}</title>
                </rect>
              )}
              <text
                x={xBase + barWidth + 4}
                y={chartHeight + 22}
                textAnchor="middle"
                fontSize="10.5"
                fill="#94A3B8"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center gap-5 text-xs text-[#64748B] dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[var(--ct-brand)]" />
          Submitted ({granularity})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#10B981]" />
          Resolved / Verified
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#DC2626]" />
          Reopened
        </span>
      </div>
    </div>
  );
}

export function StatusDistributionChart({
  data,
}: {
  data: Array<{ status: IssueStatus; count: number }>;
}) {
  const total = Math.max(
    1,
    data.reduce((sum, item) => sum + item.count, 0)
  );
  const colorByStatus: Record<IssueStatus, string> = {
    Submitted: 'bg-slate-500',
    'Awaiting Authority Routing': 'bg-orange-500',
    'Under Review': 'bg-amber-500',
    Accepted: 'bg-teal-600',
    Assigned: 'bg-sky-600',
    'In Progress': 'bg-blue-600',
    'Awaiting Citizen Information': 'bg-yellow-500',
    'Unable to Resolve': 'bg-rose-600',
    Duplicate: 'bg-zinc-500',
    Rejected: 'bg-red-700',
    Resolved: 'bg-[#10B981]',
    'Awaiting Citizen Confirmation': 'bg-[var(--color-selection-background)]0',
    Verified: 'bg-[var(--ct-brand)]',
    Closed: 'bg-emerald-900',
    Reopened: 'bg-[#DC2626]',
  };

  return (
    <div className="space-y-2.5">
      {data.map((row) => {
        const pct = Math.round((row.count / total) * 100);
        return (
          <div key={row.status} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#0F172A] dark:text-slate-100">{row.status}</span>
              <span className="font-mono text-[#475569] tabular-nums dark:text-slate-400">
                {row.count} ({pct}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#1F2E2A]">
              <div
                className={`h-full rounded-full ${colorByStatus[row.status]} transition-all`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function PriorityDistributionChart({
  data,
}: {
  data: PriorityAnalyticsRow[];
}) {
  const maxCount = Math.max(1, ...data.map((d) => d.count));
  const colorByPriority: Record<IssuePriority, string> = {
    Critical: 'bg-[#DC2626]',
    High: 'bg-[#F59E0B]',
    Medium: 'bg-[#0284C7]',
    Low: 'bg-slate-500',
  };

  return (
    <div className="space-y-2.5">
      {data.map((row) => {
        const pct = Math.round((row.count / maxCount) * 100);
        return (
          <div key={row.priority} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#0F172A] dark:text-slate-100">{row.priority}</span>
              <span className="font-mono text-[#475569] tabular-nums dark:text-slate-400">
                {row.count} total · {row.resolvedCount} resolved
                {row.overdueCount > 0 ? ` · ${row.overdueCount} overdue` : ''}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#1F2E2A]">
              <div
                className={`h-full rounded-full ${colorByPriority[row.priority]} transition-all`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ResolutionPerformanceChart({
  data,
}: {
  data: CategoryAnalyticsRow[];
}) {
  if (data.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-[#475569] dark:text-slate-400">
        No category analytics records in current filter window.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {data.map((row) => (
        <div key={row.categoryId} className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#0F172A] dark:text-slate-100">
              {row.categoryName}
            </span>
            <span className="font-mono text-[#475569] tabular-nums dark:text-slate-400">
              {row.resolved}/{row.total} ({row.resolutionRatePercent}%) ·{' '}
              {row.avgResolutionHours > 0 ? `${row.avgResolutionHours}h avg` : 'Pending resolution'}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#1F2E2A]">
            <div
              className="h-full rounded-full bg-[#10B981] transition-all"
              style={{ width: `${row.resolutionRatePercent}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DepartmentComparisonChart({
  data,
}: {
  data: Array<{
    departmentId: string;
    departmentName: string;
    totalAssigned: number;
    resolvedCount: number;
    avgResolutionHours: number;
    resolutionRatePercent: number;
    severityWeightedLoad: number;
    contextNote: string;
  }>;
}) {
  if (data.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-[#475569] dark:text-slate-400">
        No departmental activity in current filter window.
      </p>
    );
  }

  return (
    <div className="space-y-3.5">
      {data.map((dept) => (
        <div
          key={dept.departmentId}
          className="rounded-lg border border-slate-100 bg-[var(--ct-canvas)] p-3 text-xs dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[#0F172A] dark:text-slate-100">
              {dept.departmentName}
            </span>
            <span className="font-mono text-[var(--ct-accent)] tabular-nums dark:text-[var(--ct-accent)]">
              {dept.resolvedCount}/{dept.totalAssigned} resolved ({dept.resolutionRatePercent}%) ·
              Weighted load {dept.severityWeightedLoad}
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#1F2E2A]">
            <div
              className="h-full rounded-full bg-[var(--ct-brand)] dark:bg-[var(--color-selection-background)]0"
              style={{ width: `${dept.resolutionRatePercent}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-[#475569] dark:text-slate-400">
            {dept.contextNote}
          </p>
        </div>
      ))}
    </div>
  );
}

export function AiCivicBriefingPanel({
  briefing,
}: {
  briefing: CivicAiInsightsSummary;
}) {
  return (
    <div className="mt-4 space-y-4 rounded-xl border border-[var(--color-selection-border)] bg-[var(--ct-canvas)] p-5 dark:border-[var(--color-selection-border)] dark:bg-[var(--ct-surface-subtle)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-[var(--ct-border)]">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
          <span className="text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
            Period Analyzed: {briefing.periodAnalyzed}
          </span>
        </div>
        <span className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-[#475569] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-300">
          {briefing.modelName}
        </span>
      </div>

      <p className="text-sm leading-relaxed text-[#0F172A] dark:text-slate-200">
        {briefing.executiveSummary}
      </p>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-[var(--ct-border)] bg-white p-4 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
          <h4 className="text-xs font-semibold tracking-wide text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
            Grounded Observations (Facts)
          </h4>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-[#0F172A] dark:text-slate-200">
            {briefing.observations.map((obs) => (
              <li key={obs}>{obs}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-lg border border-[var(--ct-border)] bg-white p-4 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
          <h4 className="text-xs font-semibold tracking-wide text-amber-800 dark:text-amber-400">
            Advisory Recommendations (Requires Review)
          </h4>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs text-[#0F172A] dark:text-slate-200">
            {briefing.recommendations.map((rec) => (
              <li key={rec}>{rec}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="space-y-1 border-t border-slate-200 pt-3 text-[11px] text-[#475569] dark:border-[var(--ct-border)] dark:text-slate-400">
        <p>
          <strong>Data Limitations:</strong> {briefing.dataLimitationsNote}
        </p>
        <p>{briefing.humanReviewNotice}</p>
      </div>
    </div>
  );
}
