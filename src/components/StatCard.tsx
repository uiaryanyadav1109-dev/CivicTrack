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
      ? 'text-[var(--ct-accent)] dark:text-[var(--ct-accent)]'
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
      className={`ct-paper ct-card-hover rounded-2xl p-5 ${
        topRule ? `border-t-2 ${topRule}` : ''
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium tracking-tight text-[var(--ct-muted)]">{label}</p>
        {Icon && (
          <span className="ct-soft-gradient inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--ct-border)] text-[var(--ct-accent)]">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
      </div>
      <p className={`mt-2.5 font-mono text-2xl font-semibold tracking-tight tabular-nums ${accentText}`}>
        {value}
      </p>
      {sublabel && (
        <p className="mt-1.5 text-xs leading-snug text-[var(--ct-muted)]">{sublabel}</p>
      )}
    </div>
  );
}
