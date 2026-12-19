import { Compass, Info, UserPlus, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useOnboarding } from '../../context/OnboardingContext';

export function FirstVisitIntro() {
  const { firebaseUser } = useAuth();
  const { progress, startTour, dismissIntro } = useOnboarding();

  if (
    firebaseUser ||
    progress.introDismissed ||
    !progress.guidedToursEnabled ||
    progress.activeTourId !== null
  ) {
    return null;
  }

  return (
    <section
      aria-label="Welcome to CivicTrack India"
      className="mx-auto mt-6 max-w-7xl px-4 sm:px-6 lg:px-8"
    >
      <div className="relative overflow-hidden rounded-2xl border border-[var(--color-selection-border)] bg-[var(--ct-surface)] p-5 shadow-sm sm:p-6">
        <button
          type="button"
          onClick={dismissIntro}
          aria-label="Dismiss welcome guide"
          className="absolute right-3 top-3 rounded-lg p-1.5 text-[var(--ct-muted)] hover:bg-[var(--ct-surface-subtle)] hover:text-[var(--ct-ink)]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-selection-border)] bg-[var(--color-selection-background)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-selection-text)]">
              <Info className="h-3 w-3" />
              First-Time Visitor Guide · Report. Track. Resolve.
            </span>
            <h2 className="mt-2 font-display text-lg font-bold text-[var(--ct-ink)]">
              New to CivicTrack India?
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ct-muted)]">
              CivicTrack India is a civic issue reporting and tracking platform that connects citizens with participating municipal authorities. Automated routing applies where verified authority and jurisdiction data are configured.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:justify-end">
            <button
              type="button"
              onClick={() => startTour('visitor', 0)}
              className="ct-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <Compass className="h-3.5 w-3.5" />
              Start 1-Min Tour
            </button>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-4 py-2 text-xs font-semibold text-[var(--ct-ink)] hover:border-[var(--color-selection-border)]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Create Account
            </Link>
            <button
              type="button"
              onClick={dismissIntro}
              className="px-2 py-1.5 text-xs font-medium text-[var(--ct-muted)] hover:text-[var(--ct-ink)]"
            >
              Explore on my own
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
