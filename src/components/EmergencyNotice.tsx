import { PhoneCall } from 'lucide-react';

export function EmergencyNotice({ compact = false }: { compact?: boolean }) {
  return (
    <div
      role="region"
      aria-label="India Emergency Helplines Notice"
      className="rounded-xl border border-amber-200 bg-amber-50/90 p-3.5 text-xs text-amber-950"
    >
      <div className="flex items-start gap-2.5">
        <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <div className="space-y-1">
          <p className="font-semibold text-amber-950">
            Not for Life-Threatening Emergencies — CivicTrack India is not an emergency dispatch
          </p>
          <p className="text-amber-900">
            For immediate danger, live fires, medical crises, active downed high-voltage wires, or crime in progress, dial official Indian helplines directly:{' '}
            <span className="font-mono font-semibold">112</span> (National Emergency) ·{' '}
            <span className="font-mono font-semibold">100</span> (Police) ·{' '}
            <span className="font-mono font-semibold">101</span> (Fire) ·{' '}
            <span className="font-mono font-semibold">102 / 108</span> (Ambulance)
            {!compact && (
              <>
                {' '}
                · <span className="font-mono font-semibold">1916</span> (Water Supply Helpline)
              </>
            )}
            .
          </p>
        </div>
      </div>
    </div>
  );
}
