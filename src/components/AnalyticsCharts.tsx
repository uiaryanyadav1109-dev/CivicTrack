import type { CivicAnalyticsSummary } from '../utils/civicLogic';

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
              <span className="font-medium text-[#111827]">{item.name}</span>
              <span className="font-mono text-[#64748B] tabular-nums">
                {item.resolvedCount}/{item.count} resolved ({resolvedPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="relative h-full rounded-full bg-slate-300 transition-all duration-500"
                style={{ width: `${totalPct}%` }}
              >
                <div
                  className="h-full rounded-full bg-[#10B981]"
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
              <span className="font-medium text-[#111827]">{row.area}</span>
              <span className="font-mono text-[#64748B] tabular-nums">
                {row.total} total · {row.resolved} resolved
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#14532D] transition-all duration-500"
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
      <p className="py-8 text-center text-sm text-[#64748B]">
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
              stroke="#E2E8F0"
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
                fill="#64748B"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex items-center gap-5 text-xs text-[#64748B]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#14532D]" />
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
