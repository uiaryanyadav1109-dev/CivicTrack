import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  X,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useOnboarding } from '../../context/OnboardingContext';
import { useThemePreferences } from '../../context/ThemePreferencesContext';
import { ONBOARDING_TOURS, WALKTHROUGH_UI_LABELS } from '../../data/onboardingTours';

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function WalkthroughOverlay() {
  const {
    progress,
    paused,
    justCompletedTourId,
    startTour,
    nextStep,
    prevStep,
    skipTour,
    closeTour,
    pauseTour,
    resumeTour,
    clearCompletedCelebration,
  } = useOnboarding();
  const { language } = useLanguage();
  const { reducedMotion } = useThemePreferences();
  const location = useLocation();
  const navigate = useNavigate();

  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const labels = WALKTHROUGH_UI_LABELS[language] ?? WALKTHROUGH_UI_LABELS.en;
  const activeTour = progress.activeTourId ? ONBOARDING_TOURS[progress.activeTourId] : null;
  const step = activeTour?.steps[progress.activeStepIndex] ?? null;

  useEffect(() => {
    setSelectedChoice(null);
  }, [step?.id]);

  // Capture & restore focus cleanly
  useEffect(() => {
    if (activeTour && !paused) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
    } else if (!activeTour && previousFocusRef.current) {
      previousFocusRef.current.focus?.();
      previousFocusRef.current = null;
    }
  }, [Boolean(activeTour), paused]);

  // Navigate to step route if needed
  useEffect(() => {
    if (!step?.route || paused) return;
    if (location.pathname !== step.route) {
      navigate(step.route);
    }
  }, [step?.id, step?.route, paused, location.pathname, navigate]);

  // Measure target element if present on current route; fall back safely when missing
  useEffect(() => {
    if (!step?.targetSelector || paused) {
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
  }, [step?.id, step?.targetSelector, paused, location.pathname, reducedMotion]);

  // Keyboard navigation
  useEffect(() => {
    if (!activeTour || paused) return;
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
  }, [activeTour, paused, closeTour, nextStep, prevStep]);

  // Completion celebration modal
  if (!activeTour && justCompletedTourId) {
    const completedTour = ONBOARDING_TOURS[justCompletedTourId];
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="walkthrough-complete-title"
      >
        <div className="ct-animate-fade-in max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--color-selection-border)] bg-[var(--ct-surface)] p-6 text-center ct-safe-pb shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-300/60 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <Sparkles className="h-6 w-6" />
          </div>
          <h2
            id="walkthrough-complete-title"
            className="mt-3 font-display text-lg font-bold text-[var(--ct-ink)]"
          >
            {labels.completedTitle}
          </h2>
          <p className="mt-1 text-xs font-semibold text-[var(--color-selection-text)]">
            {completedTour?.title}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-[var(--ct-muted)]">
            {labels.completedSubtitle}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => startTour(justCompletedTourId, 0)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ct-border)] px-4 py-2 text-xs font-semibold text-[var(--ct-ink)] hover:bg-[var(--ct-surface-subtle)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {labels.replay}
            </button>
            <button
              type="button"
              onClick={clearCompletedCelebration}
              className="ct-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {labels.done}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!activeTour || !step || !progress.guidedToursEnabled) return null;

  // Floating resume pill when paused
  if (paused) {
    return (
      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-2xl border border-[var(--color-selection-border)] bg-[var(--ct-surface)] px-4 py-2.5 shadow-xl">
        <Compass className="h-4 w-4 text-[var(--color-selection-icon)]" />
        <span className="text-xs font-semibold text-[var(--ct-ink)]">{labels.pausedBanner}</span>
        <button
          type="button"
          onClick={resumeTour}
          className="ct-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1 text-xs font-semibold"
        >
          <Play className="h-3 w-3" />
          {labels.resume}
        </button>
        <button
          type="button"
          onClick={closeTour}
          aria-label={labels.close}
          className="rounded-lg p-1 text-[var(--ct-muted)] hover:text-[var(--ct-ink)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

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
      <div className="ct-animate-fade-in relative z-50 max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-surface)] p-5 ct-safe-pb shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--color-selection-border)] bg-[var(--color-selection-background)] text-[var(--color-selection-icon)]">
              <Compass className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-selection-text)]">
                {activeTour.roleLabel} · {labels.step} {currentNum} {labels.of} {totalSteps}
              </p>
              <h2
                id="walkthrough-step-title"
                className="font-display text-base font-bold text-[var(--ct-ink)]"
              >
                {step.title}
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={pauseTour}
              aria-label={labels.pause}
              title={labels.pause}
              className="rounded-lg p-1 text-[var(--ct-muted)] hover:bg-[var(--ct-surface-subtle)] hover:text-[var(--ct-ink)]"
            >
              <Pause className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={closeTour}
              aria-label={labels.close}
              className="rounded-lg p-1 text-[var(--ct-muted)] hover:bg-[var(--ct-surface-subtle)] hover:text-[var(--ct-ink)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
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

        {/* Optional Knowledge Checkpoint */}
        {step.checkpoint && (
          <div className="mt-4 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-3.5 text-xs">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-selection-text)]">
              {labels.checkpointTitle}
            </p>
            <p className="mt-1 font-semibold text-[var(--ct-ink)]">{step.checkpoint.question}</p>
            <div className="mt-2 space-y-1.5">
              {step.checkpoint.options.map((opt, idx) => {
                const isSelected = selectedChoice === idx;
                const isCorrect = idx === step.checkpoint!.correctIndex;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSelectedChoice(idx)}
                    className={`w-full rounded-lg border px-3 py-1.5 text-left text-[11px] transition ${
                      isSelected
                        ? isCorrect
                          ? 'border-emerald-400 bg-emerald-500/15 font-semibold text-emerald-700 dark:text-emerald-300'
                          : 'border-amber-400 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                        : 'border-[var(--ct-border)] bg-[var(--ct-surface)] text-[var(--ct-ink)] hover:border-[var(--color-selection-border)]'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {selectedChoice !== null && (
              <p className="mt-2 text-[11px] text-[var(--ct-muted)]">
                <strong className="text-[var(--ct-ink)]">
                  {selectedChoice === step.checkpoint.correctIndex ? labels.correct : labels.reviewHint}
                </strong>{' '}
                {step.checkpoint.explanation}
              </p>
            )}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ct-border)] pt-3.5">
          <button
            type="button"
            onClick={skipTour}
            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ct-muted)] hover:text-[var(--ct-ink)]"
          >
            <SkipForward className="h-3.5 w-3.5" />
            {labels.skip}
          </button>

          <div className="flex items-center gap-2">
            {progress.activeStepIndex > 0 && (
              <button
                type="button"
                onClick={prevStep}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--ct-border)] px-3 py-1.5 text-xs font-semibold text-[var(--ct-ink)] hover:bg-[var(--ct-surface-subtle)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {labels.previous}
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
              <span>{isLast ? step.ctaLabel || labels.finish : labels.next}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
