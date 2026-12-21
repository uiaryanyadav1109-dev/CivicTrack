import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  PauseCircle,
  PlayCircle,
  ShieldAlert,
  Timer,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  fetchIssueSlaApi,
  pauseIssueSlaApi,
  resumeIssueSlaApi,
} from '../services/apiClient';
import {
  evaluateIssueSlaLifecycle,
  formatIstDateTime,
  formatSlaDuration,
  SLA_PAUSE_TYPE_LABELS,
} from '../utils/slaLogic';
import type {
  CivicIssue,
  EscalationRecord,
  SlaComputedStatus,
  SlaPauseType,
} from '../types/civic';
import { Modal } from './UiPrimitives';

const STATUS_META: Record<
  SlaComputedStatus,
  { label: string; icon: typeof Clock; cls: string }
> = {
  on_track: {
    label: 'On Track',
    icon: Clock,
    cls: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
  approaching: {
    label: 'Approaching Deadline',
    icon: AlertTriangle,
    cls: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300',
  },
  breached: {
    label: 'SLA Breached',
    icon: ShieldAlert,
    cls: 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300',
  },
  paused: {
    label: 'SLA Paused',
    icon: PauseCircle,
    cls: 'border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300',
  },
  completed: {
    label: 'SLA Completed',
    icon: CheckCircle2,
    cls: 'border-slate-200 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200',
  },
};

export function IssueSlaPanel({ issue }: { issue: CivicIssue }) {
  const { profile, authorityMember } = useAuth();
  const { pushToast } = useToast();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [escalations, setEscalations] = useState<EscalationRecord[]>([]);
  const [pauseModalOpen, setPauseModalOpen] = useState(false);
  const [pauseType, setPauseType] = useState<SlaPauseType>('awaiting_citizen_info');
  const [pauseReason, setPauseReason] = useState('');
  const [submittingPause, setSubmittingPause] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (issue.isDemoSeed) return;
    let active = true;
    fetchIssueSlaApi(issue.id)
      .then((res) => {
        if (active) setEscalations(res.escalations || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [issue.id, issue.isDemoSeed, issue.updatedAt]);

  const sla = evaluateIssueSlaLifecycle(issue, undefined, nowMs);
  const meta = STATUS_META[sla.breachStatus];
  const StatusIcon = meta.icon;

  const canManageSlaPause = Boolean(
    !issue.isDemoSeed &&
      sla.breachStatus !== 'completed' &&
      profile &&
      (profile.role === 'admin' ||
        (profile.role === 'authority' &&
          authorityMember?.authorityLevel !== 'field_officer' &&
          authorityMember?.authorityLevel !== 'officer'))
  );

  const handlePauseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingPause(true);
    try {
      await pauseIssueSlaApi(issue.id, { pauseType, reason: pauseReason });
      setPauseModalOpen(false);
      setPauseReason('');
      pushToast({ title: 'SLA clock paused with audit log', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not pause SLA',
        message: err instanceof Error ? err.message : 'Unable to pause SLA.',
        variant: 'error',
      });
    } finally {
      setSubmittingPause(false);
    }
  };

  const handleResume = async () => {
    setSubmittingPause(true);
    try {
      await resumeIssueSlaApi(issue.id, 'Resumed by authorized officer');
      pushToast({ title: 'SLA clock resumed', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not resume SLA',
        message: err instanceof Error ? err.message : 'Unable to resume SLA.',
        variant: 'error',
      });
    } finally {
      setSubmittingPause(false);
    }
  };

  return (
    <section className="ct-paper rounded-2xl p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-[var(--ct-accent)]" />
            <h2 className="font-display text-lg font-semibold text-[var(--ct-ink)]">
              Service Level Agreement (SLA) &amp; Escalation
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[var(--ct-muted)]">
            {issue.slaSnapshot?.policyName || `Configurable Default (${issue.priority})`} · v
            {issue.slaSnapshot?.version || 1}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${meta.cls}`}
        >
          <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{meta.label}</span>
        </span>
      </div>

      {/* Progress Bar */}
      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-medium text-[var(--ct-muted)]">
            {sla.breachStatus === 'completed'
              ? 'Resolution Window Consumed'
              : sla.remainingMs >= 0
                ? 'Time Remaining'
                : 'Overdue By'}
          </span>
          <span className="font-mono font-semibold text-[var(--ct-ink)] tabular-nums">
            {sla.breachStatus === 'completed'
              ? `${sla.percentConsumed}%`
              : sla.remainingMs >= 0
                ? `${formatSlaDuration(sla.remainingMs)} (${sla.percentConsumed}% used)`
                : `${formatSlaDuration(sla.remainingMs)} overdue`}
          </span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--ct-surface-subtle)]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              sla.breachStatus === 'breached'
                ? 'bg-red-600'
                : sla.breachStatus === 'approaching'
                  ? 'bg-amber-500'
                  : sla.breachStatus === 'paused'
                    ? 'bg-indigo-500'
                    : 'bg-[var(--ct-secondary)]'
            }`}
            style={{ width: `${Math.min(100, sla.percentConsumed)}%` }}
          />
        </div>
      </div>

      <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-3">
          <dt className="text-[var(--ct-muted)]">Resolution Deadline (IST)</dt>
          <dd className="mt-1 font-mono font-semibold text-[var(--ct-ink)]">
            {formatIstDateTime(sla.resolutionDeadlineAt)}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-3">
          <dt className="text-[var(--ct-muted)]">Responsible Department</dt>
          <dd className="mt-1 font-semibold text-[var(--ct-ink)]">
            {issue.assignedDepartmentName || 'Awaiting Routing'}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-3">
          <dt className="text-[var(--ct-muted)]">Assigned Officer</dt>
          <dd className="mt-1 font-semibold text-[var(--ct-ink)]">
            {issue.assignedOfficerName || 'Unassigned'}
          </dd>
        </div>
        <div className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-3">
          <dt className="text-[var(--ct-muted)]">Escalation Level</dt>
          <dd className="mt-1 font-semibold text-[var(--ct-ink)]">
            {sla.escalationLevel > 0 ? `Level ${sla.escalationLevel}` : 'None (Normal)'}
          </dd>
        </div>
      </dl>

      {sla.isPaused && (
        <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs dark:border-indigo-900 dark:bg-indigo-950/30">
          <p className="font-semibold text-indigo-900 dark:text-indigo-200">
            SLA Paused — {sla.pauseType ? SLA_PAUSE_TYPE_LABELS[sla.pauseType] : 'Exception'}
          </p>
          {sla.pauseReason && (
            <p className="mt-1 text-indigo-800 dark:text-indigo-300">{sla.pauseReason}</p>
          )}
        </div>
      )}

      {escalations.length > 0 && (
        <div className="mt-4 space-y-2 border-t border-[var(--ct-border)] pt-3">
          <p className="text-xs font-semibold text-[var(--ct-ink)]">
            Escalation History ({escalations.length})
          </p>
          {escalations.map((esc) => (
            <div
              key={esc.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-xs"
            >
              <div>
                <span className="font-semibold text-red-700 dark:text-red-300">
                  Level {esc.level}
                </span>{' '}
                <span className="text-[var(--ct-ink)]">· {esc.reason}</span>
              </div>
              <span className="font-mono text-[11px] text-[var(--ct-muted)]">
                {esc.status.toUpperCase()} · {formatIstDateTime(esc.createdAt)}
              </span>
            </div>
          ))}
        </div>
      )}

      {canManageSlaPause && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--ct-border)] pt-3">
          {!sla.isPaused ? (
            <button
              type="button"
              onClick={() => setPauseModalOpen(true)}
              className="ct-btn-press ct-btn-outline inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
            >
              <PauseCircle className="h-3.5 w-3.5" />
              <span>Pause SLA (Documented Exception)</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={submittingPause}
              onClick={handleResume}
              className="ct-btn-press ct-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
            >
              <PlayCircle className="h-3.5 w-3.5" />
              <span>{submittingPause ? 'Resuming...' : 'Resume SLA Clock'}</span>
            </button>
          )}
        </div>
      )}

      <Modal
        open={pauseModalOpen}
        onClose={() => setPauseModalOpen(false)}
        title="Pause SLA Clock (Authorized Exception)"
      >
        <form onSubmit={handlePauseSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--ct-ink)]">
              Exception Category
            </label>
            <select
              value={pauseType}
              onChange={(e) => setPauseType(e.target.value as SlaPauseType)}
              className="mt-1 h-10 w-full rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-sm text-[var(--ct-ink)]"
            >
              {Object.entries(SLA_PAUSE_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--ct-ink)]">
              Documented Reason (Required, min 10 characters)
            </label>
            <textarea
              rows={3}
              required
              minLength={10}
              maxLength={500}
              value={pauseReason}
              onChange={(e) => setPauseReason(e.target.value)}
              placeholder="Explain the external dependency or pending citizen clarification..."
              className="mt-1 w-full rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] p-2.5 text-sm text-[var(--ct-ink)]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPauseModalOpen(false)}
              className="ct-btn-outline rounded-lg px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingPause || pauseReason.trim().length < 10}
              className="ct-btn-primary rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              {submittingPause ? 'Saving...' : 'Confirm SLA Pause'}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
