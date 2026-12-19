import { useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { useOnboarding } from '../../context/OnboardingContext';

export function ContextualHelpTip({
  label,
  explanation,
}: {
  label: string;
  explanation: string;
}) {
  const { progress } = useOnboarding();
  const [open, setOpen] = useState(false);

  if (!progress.contextualTipsEnabled) return null;

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        aria-label={`Help: ${label}`}
        aria-expanded={open}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[var(--ct-muted)] hover:bg-[var(--ct-surface-subtle)] hover:text-[var(--ct-ink)]"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 z-40 mb-2 w-60 -translate-x-1/2 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] p-3 text-left text-[11px] leading-relaxed text-[var(--ct-ink)] shadow-lg"
        >
          <strong className="block font-semibold">{label}</strong>
          <span className="mt-0.5 block text-[var(--ct-muted)]">{explanation}</span>
        </span>
      )}
    </span>
  );
}
