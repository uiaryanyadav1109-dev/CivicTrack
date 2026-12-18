import { PhoneCall } from 'lucide-react';

export function EmergencyNotice({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <div
        role="region"
        aria-label="India Emergency Helplines Notice"
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-lg border border-amber-200/90 bg-amber-50/75 px-3.5 py-2 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/25 dark:text-amber-100"
      >
        <div className="flex items-center gap-2 font-medium">
          <PhoneCall className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
          <span>Not an emergency dispatch — dial official helplines for active hazards:</span>
        </div>
        <p className="font-mono text-[11px] font-semibold tracking-tight text-amber-900 tabular-nums dark:text-amber-200">
          112 Emergency · 100 Police · 101 Fire · 102 / 108 Ambulance
        </p>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="India Emergency Helplines Notice"
      className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/25 dark:text-amber-100"
    >
      <div className="flex items-start gap-2.5">
        <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
        <div className="space-y-1">
          <p className="font-semibold text-amber-950 dark:text-amber-100">
            Not for Life-Threatening Emergencies — CivicTrack India is not an emergency dispatch
          </p>
          <p className="leading-relaxed text-amber-900 dark:text-amber-200/90">
            For immediate danger, live fires, medical crises, active downed high-voltage wires, or crime in progress, dial official Indian helplines directly:{' '}
            <span className="font-mono font-semibold tabular-nums">112</span> (National Emergency) ·{' '}
            <span className="font-mono font-semibold tabular-nums">100</span> (Police) ·{' '}
            <span className="font-mono font-semibold tabular-nums">101</span> (Fire) ·{' '}
            <span className="font-mono font-semibold tabular-nums">102 / 108</span> (Ambulance) ·{' '}
            <span className="font-mono font-semibold tabular-nums">1916</span> (Water Supply Helpline).
          </p>
        </div>
      </div>
    </div>
  );
}
