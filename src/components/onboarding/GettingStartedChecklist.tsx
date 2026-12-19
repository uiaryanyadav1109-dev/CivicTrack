import { CheckCircle2, Circle, Compass, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useOnboarding } from '../../context/OnboardingContext';

export interface ChecklistStepItem {
  id: string;
  label: string;
  completed: boolean;
  to: string;
  optional?: boolean;
}

export function GettingStartedChecklist({
  hasSubmittedIssue = false,
  hasConfiguredNotifications = false,
}: {
  hasSubmittedIssue?: boolean;
  hasConfiguredNotifications?: boolean;
}) {
  const { firebaseUser, profile, privateInfo } = useAuth();
  const { progress, recommendedTourId, startTour, dismissChecklistItem } = useOnboarding();

  if (!firebaseUser || !progress.guidedToursEnabled) return null;

  const role = profile?.role || 'citizen';
  const profileComplete = Boolean(
    profile?.fullName && (privateInfo?.stateUt || privateInfo?.cityTown)
  );
  const emailVerified = Boolean(firebaseUser.emailVerified);
  const tourDone = progress.completedTours.includes(recommendedTourId);

  const rawItems: ChecklistStepItem[] =
    role === 'admin'
      ? [
          {
            id: 'admin-profile',
            label: 'Complete administrator profile',
            completed: profileComplete,
            to: '/settings/profile',
          },
          {
            id: 'admin-tour',
            label: 'Complete Platform Admin guided tour',
            completed: tourDone,
            to: '/admin',
            optional: true,
          },
          {
            id: 'admin-services',
            label: 'Review Connected Services & security status',
            completed: false,
            to: '/settings/connected',
            optional: true,
          },
        ]
      : role === 'authority'
        ? [
            {
              id: 'auth-profile',
              label: 'Verify official profile & contact info',
              completed: profileComplete,
              to: '/settings/profile',
            },
            {
              id: 'auth-tour',
              label: 'Complete role-specific guided tour',
              completed: tourDone,
              to: '/authority',
              optional: true,
            },
            {
              id: 'auth-inbox',
              label: 'Review assigned & incoming department issues',
              completed: false,
              to: '/authority/issues',
              optional: true,
            },
          ]
        : [
            {
              id: 'cit-verify',
              label: 'Verify your email address',
              completed: emailVerified,
              to: '/account/status',
            },
            {
              id: 'cit-profile',
              label: 'Complete your profile & city/state',
              completed: profileComplete,
              to: '/settings/profile',
            },
            {
              id: 'cit-report',
              label: 'Submit your first civic complaint',
              completed: hasSubmittedIssue,
              to: '/report',
            },
            {
              id: 'cit-notif',
              label: 'Review notification preferences',
              completed: hasConfiguredNotifications,
              to: '/settings/notifications',
              optional: true,
            },
          ];

  const visibleItems = rawItems.filter(
    (item) => !progress.dismissedChecklistItems.includes(item.id)
  );

  if (visibleItems.length === 0) return null;

  const doneCount = visibleItems.filter((i) => i.completed).length;
  const allDone = doneCount === visibleItems.length;
  if (allDone && tourDone) return null;

  return (
    <section
      aria-label="Getting started checklist"
      className="rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-surface)] p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-selection-text)]">
            Getting Started · {doneCount} of {visibleItems.length} completed
          </p>
          <h2 className="mt-0.5 font-display text-base font-bold text-[var(--ct-ink)]">
            Onboarding Checklist
          </h2>
        </div>

        <button
          type="button"
          onClick={() => startTour(recommendedTourId, 0)}
          className="ct-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
        >
          <Compass className="h-3.5 w-3.5" />
          Start Interactive Tour
        </button>
      </div>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        {visibleItems.map((item) => (
          <div
            key={item.id}
            className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
              item.completed
                ? 'border-emerald-300/60 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/15'
                : 'border-[var(--ct-border)] bg-[var(--ct-canvas)]'
            }`}
          >
            <Link to={item.to} className="flex min-w-0 flex-1 items-center gap-2.5">
              {item.completed ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Circle className="h-4 w-4 shrink-0 text-[var(--ct-muted)]" />
              )}
              <span
                className={`truncate font-medium ${
                  item.completed ? 'line-through text-[var(--ct-muted)]' : 'text-[var(--ct-ink)]'
                }`}
              >
                {item.label}
              </span>
            </Link>
            {item.optional && !item.completed && (
              <button
                type="button"
                onClick={() => dismissChecklistItem(item.id)}
                aria-label={`Dismiss ${item.label}`}
                className="rounded p-1 text-[var(--ct-muted)] hover:text-[var(--ct-ink)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
