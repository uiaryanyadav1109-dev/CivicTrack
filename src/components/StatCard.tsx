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
      ? 'text-[#14532D]'
      : tone === 'amber'
      ? 'text-amber-700'
      : tone === 'critical'
      ? 'text-[#DC2626]'
      : 'text-[#111827]';

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-slate-300">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-[#64748B]">{label}</p>
        {Icon && <Icon className="h-4 w-4 shrink-0 text-[#64748B]" />}
      </div>
      <p className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums ${accentText}`}>
        {value}
      </p>
      {sublabel && <p className="mt-1 text-xs text-[#64748B]">{sublabel}</p>}
    </div>
  );
}
