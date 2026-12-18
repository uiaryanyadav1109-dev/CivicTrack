import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: LucideIcon;
  tone?: 'neutral' | 'emerald' | 'amber' | 'critical';
}

export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = 'neutral',
}: StatCardProps) {
  const accentText =
    tone === 'emerald'
      ? 'text-[#14532D] dark:text-emerald-400'
      : tone === 'amber'
      ? 'text-amber-700 dark:text-amber-400'
      : tone === 'critical'
      ? 'text-[#DC2626] dark:text-red-400'
      : 'text-[#0F172A] dark:text-slate-100';

  const topRule =
    tone === 'emerald'
      ? 'border-t-emerald-500/70'
      : tone === 'amber'
      ? 'border-t-amber-500/70'
      : tone === 'critical'
      ? 'border-t-red-500/70'
      : '';

  return (
    <div
      className={`ct-card-hover rounded-xl border border-[#E2E8F0] bg-white p-5 dark:border-[#1F2E2A] dark:bg-[#111917] ${
        topRule ? `border-t-2 ${topRule}` : ''
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium tracking-tight text-[#64748B] dark:text-slate-400">
          {label}
        </p>
        {Icon && (
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F8FAFC] text-[#64748B] dark:bg-[#16211E] dark:text-slate-400">
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        )}
      </div>
      <p className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums ${accentText}`}>
        {value}
      </p>
      {sublabel && (
        <p className="mt-1.5 text-xs leading-snug text-[#64748B] dark:text-slate-400">
          {sublabel}
        </p>
      )}
    </div>
  );
}
