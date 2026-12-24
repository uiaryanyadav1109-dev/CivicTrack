import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Clock,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchComplaintTimelineApi } from '../services/apiClient';
import type { CivicIssue, IssueStatusHistoryEntry, UserRole } from '../types/civic';
import { formatIstDate } from '../utils/indiaFormat';
import {
  computeLifecycleProgress,
  filterTimelineEvents,
  historyEntryToTimelineEvent,
  type SmartTimelineEvent,
  type TimelineEventCategory,
} from '../utils/timelineLogic';
import { CivicImage } from './CivicImage';

const FILTER_TABS: Array<{ id: TimelineEventCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'status', label: 'Status' },
  { id: 'assignment', label: 'Assignments' },
  { id: 'inspection', label: 'Inspections' },
  { id: 'evidence', label: 'Evidence' },
  { id: 'resolution', label: 'Resolution' },
];

export function ComplaintTimeline({
  issue,
  fallbackHistory,
  actorRole = 'citizen',
}: {
  issue: CivicIssue;
  fallbackHistory: IssueStatusHistoryEntry[];
  actorRole?: UserRole;
}) {
  const { firebaseUser } = useAuth();
  const [category, setCategory] = useState<TimelineEventCategory>('all');
  const [events, setEvents] = useState<SmartTimelineEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [usingApi, setUsingApi] = useState(false);

  const includeInternal = actorRole === 'authority' || actorRole === 'admin';

  useEffect(() => {
    let active = true;
    if (!firebaseUser || issue.isDemoSeed) {
      setUsingApi(false);
      return;
    }
    setLoading(true);
    fetchComplaintTimelineApi({
      issueId: issue.id,
      category,
      limit: 25,
      offset: 0,
    })
      .then((res) => {
        if (!active) return;
        setEvents(res.events);
        setHasMore(res.hasMore);
        setUsingApi(true);
      })
      .catch(() => {
        if (!active) return;
        setUsingApi(false);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [firebaseUser, issue.id, issue.isDemoSeed, issue.updatedAt, category]);

  const fallbackEvents = useMemo(() => {
    const mapped = fallbackHistory.map(historyEntryToTimelineEvent);
    return filterTimelineEvents(mapped, category, includeInternal);
  }, [fallbackHistory, category, includeInternal]);

  const visibleEvents = usingApi ? events : fallbackEvents;
  const progress = useMemo(
    () => computeLifecycleProgress(issue.status, visibleEvents),
    [issue.status, visibleEvents]
  );

  const handleLoadMore = async () => {
    if (!usingApi || loading) return;
    setLoading(true);
    try {
      const res = await fetchComplaintTimelineApi({
        issueId: issue.id,
        category,
        limit: 25,
        offset: events.length,
      });
      setEvents((prev) => [...prev, ...res.events]);
      setHasMore(res.hasMore);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="min-w-0 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-semibold text-[var(--ct-ink)]">
            Complaint Tracking Timeline (IST)
          </h2>
          <p className="text-xs text-[var(--ct-muted)]">
            Verified chronological record of status, routing, inspection, and resolution events.
          </p>
        </div>
        {progress.isExceptional && (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            <ShieldAlert className="h-3.5 w-3.5" />
            {issue.status}
          </span>
        )}
      </div>

      {/* Milestone Progress Stepper */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {progress.stages.map((st) => (
          <div
            key={st.key}
            className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs ${
              st.state === 'completed'
                ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                : st.state === 'current'
                ? 'border-[var(--color-selection-border)] bg-[var(--color-selection-background)] font-semibold text-[var(--ct-ink)]'
                : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] text-[var(--ct-muted)]'
            }`}
          >
            {st.state === 'completed' ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : st.state === 'current' ? (
              <CircleDot className="h-3.5 w-3.5 shrink-0 text-[var(--ct-accent)]" />
            ) : (
              <Clock className="h-3.5 w-3.5 shrink-0 opacity-60" />
            )}
            <span className="truncate">{st.label}</span>
          </div>
        ))}
      </div>

      {/* Filter Pills */}
      <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Timeline filters">
        {FILTER_TABS.map((tab) => {
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(tab.id)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                active
                  ? 'border-[var(--color-selection-border)] bg-[var(--color-selection-background)] font-semibold text-[var(--ct-ink)]'
                  : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] text-[var(--ct-muted)] hover:text-[var(--ct-ink)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Chronological Vertical Timeline */}
      {loading && visibleEvents.length === 0 ? (
        <div className="mt-5 space-y-3" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="ct-skeleton-shimmer h-16 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface-subtle)]"
            />
          ))}
        </div>
      ) : visibleEvents.length === 0 ? (
        <p className="mt-5 rounded-xl border border-dashed border-[var(--ct-border)] bg-[var(--ct-canvas)] px-4 py-6 text-center text-xs text-[var(--ct-muted)]">
          No timeline events match the selected filter.
        </p>
      ) : (
        <ol className="relative mt-5 space-y-4 border-l border-[var(--ct-border)] pl-5">
          {visibleEvents.map((ev) => {
            const expanded = Boolean(expandedIds[ev.id]);
            return (
              <li key={ev.id} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-[25px] top-1.5 flex h-2.5 w-2.5 rounded-full border-2 border-[var(--ct-surface)] bg-[var(--ct-accent)]"
                />
                <div className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-3.5 transition-colors hover:border-[var(--color-selection-border)]">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[var(--ct-accent)]">{ev.newStatus}</span>
                      <span className="rounded border border-[var(--ct-border)] bg-[var(--ct-surface)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[var(--ct-muted)]">
                        {ev.category}
                      </span>
                      {ev.visibility === 'internal_authority' && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                          Internal
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[11px] tabular-nums text-[var(--ct-muted)]">
                      {formatIstDate(ev.createdAt, true)}
                    </span>
                  </div>

                  <p className="mt-1.5 text-sm text-[var(--ct-ink)]">{ev.description}</p>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ct-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="h-3.5 w-3.5 opacity-75" />
                      <span>
                        {ev.actorName} ({ev.actorRole})
                      </span>
                    </span>
                    {(ev.departmentName || ev.assignedOfficerName || (ev.evidenceUrls?.length ?? 0) > 0) && (
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={() =>
                          setExpandedIds((prev) => ({ ...prev, [ev.id]: !prev[ev.id] }))
                        }
                        className="inline-flex items-center gap-1 font-medium text-[var(--ct-accent)] hover:underline"
                      >
                        <span>{expanded ? 'Hide details' : 'Details'}</span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition-transform ${
                            expanded ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    )}
                  </div>

                  {expanded && (
                    <div className="mt-3 space-y-2 border-t border-[var(--ct-border)] pt-2.5 text-xs text-[var(--ct-muted)]">
                      {ev.departmentName && <p>Department: {ev.departmentName}</p>}
                      {ev.assignedOfficerName && <p>Assigned Officer: {ev.assignedOfficerName}</p>}
                      {ev.evidenceUrls && ev.evidenceUrls.length > 0 && (
                        <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-3">
                          {ev.evidenceUrls.map((url, idx) => (
                            <CivicImage
                              key={url + idx}
                              src={url}
                              alt={`Timeline evidence ${idx + 1}`}
                              wrapperClassName="h-24 overflow-hidden rounded-lg border border-[var(--ct-border)]"
                              className="h-24 w-full object-cover"
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {hasMore && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            disabled={loading}
            onClick={handleLoadMore}
            className="ct-btn-outline rounded-lg px-4 py-1.5 text-xs font-semibold disabled:opacity-50"
          >
            {loading ? 'Loading...' : 'Load older events'}
          </button>
        </div>
      )}
    </section>
  );
}
