import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Compass, SkipForward, X } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useOnboarding } from '../../context/OnboardingContext';
import { useThemePreferences } from '../../context/ThemePreferencesContext';
import { ONBOARDING_TOURS } from '../../data/onboardingTours';

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function WalkthroughOverlay() {
  const { progress, nextStep, prevStep, skipTour, closeTour } = useOnboarding();
  const { reducedMotion } = useThemePreferences();
  const location = useLocation();
  const navigate = useNavigate();

  const [rect, setRect] = useState<SpotlightRect | null>(null);

  const activeTour = progress.activeTourId ? ONBOARDING_TOURS[progress.activeTourId] : null;
  const step = activeTour?.steps[progress.activeStepIndex] ?? null;

  // Navigate to step route if needed
  useEffect(() => {
    if (!step?.route) return;
    if (location.pathname !== step.route) {
      navigate(step.route);
    }
  }, [step?.id, step?.route, location.pathname, navigate]);

  // Measure target element if present on current route; fall back safely when missing
  useEffect(() => {
    if (!step?.targetSelector) {
      setRect(null);
      return;
    }

    const measure = () => {
      const el = document.querySelector(step.targetSelector!) as HTMLElement | null;
      if (!el) {
        setRect(null);
        return;
      }
      el.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) {
        setRect(null);
        return;
      }
      setRect({
        top: Math.max(8, r.top - 6),
        left: Math.max(8, r.left - 6),
        width: r.width + 12,
        height: r.height + 12,
      });
    };

    const timer = window.setTimeout(measure, 180);
    window.addEventListener('resize', measure);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
    };
  }, [step?.id, step?.targetSelector, location.pathname, reducedMotion]);

  // Keyboard navigation
  useEffect(() => {
    if (!activeTour) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeTour();
      } else if (e.key === 'ArrowRight') {
        nextStep();
      } else if (e.key === 'ArrowLeft') {
        prevStep();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTour, closeTour, nextStep, prevStep]);

  if (!activeTour || !step || !progress.guidedToursEnabled) return null;

  const totalSteps = activeTour.steps.length;
  const currentNum = progress.activeStepIndex + 1;
  const percent = Math.round((currentNum / totalSteps) * 100);
  const isLast = currentNum >= totalSteps;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="walkthrough-step-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px]"
        onClick={closeTour}
        aria-hidden="true"
      />

      {/* Spotlight Ring (only shown when target element is actually present) */}
      {rect && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-50 rounded-2xl border-2 border-[var(--color-selection-border)] shadow-[0_0_0_9999px_rgba(2,6,23,0.45)] transition-all duration-200"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          }}
        />
      )}

      {/* Guided Popover Card */}
      <div className="relative z-50 w-full max-w-md rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-surface)] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--color-selection-border)] bg-[var(--color-selection-background)] text-[var(--color-selection-icon)]">
              <Compass className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-selection-text)]">
                {activeTour.roleLabel} · Step {currentNum} of {totalSteps}
              </p>
              <h2
                id="walkthrough-step-title"
                className="font-display text-base font-bold text-[var(--ct-ink)]"
              >
                {step.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={closeTour}
            aria-label="Close guided tour"
            className="rounded-lg p-1 text-[var(--ct-muted)] hover:bg-[var(--ct-surface-subtle)] hover:text-[var(--ct-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--ct-surface-subtle)]">
          <div
            className="h-full rounded-full bg-[var(--color-selection-border)] transition-all duration-200"
            style={{ width: `${percent}%` }}
          />
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[var(--ct-muted)]">
          {step.description}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ct-border)] pt-3.5">
          <button
            type="button"
            onClick={skipTour}
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ct-muted)] hover:text-[var(--ct-ink)]"
          >
            <SkipForward className="h-3.5 w-3.5" />
            Skip Tour
          </button>

          <div className="flex items-center gap-2">
            {progress.activeStepIndex > 0 && (
              <button
                type="button"
                onClick={prevStep}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--ct-border)] px-3 py-1.5 text-xs font-semibold text-[var(--ct-ink)] hover:bg-[var(--ct-surface-subtle)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Previous
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast && step.ctaLabel && activeTour.id === 'visitor') {
                  nextStep();
                  navigate('/register');
                  return;
                }
                if (isLast && step.ctaLabel && activeTour.id === 'citizen') {
                  nextStep();
                  navigate('/report');
                  return;
                }
                nextStep();
              }}
              className="ct-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-semibold"
            >
              <span>{isLast ? step.ctaLabel || 'Finish' : 'Next'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
