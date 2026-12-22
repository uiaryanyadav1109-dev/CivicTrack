import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { deleteDoc, doc } from 'firebase/firestore';
import { DashboardLayout } from '../components/DashboardLayout';
import { EmptyState, TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { db } from '../lib/firebase';
import {
  deleteNotificationApi,
  requestNotificationStreamTicket,
} from '../services/apiClient';
import {
  markAllNotificationsRead,
  markNotificationRead,
  subscribeUserNotifications,
} from '../services/civicService';
import { formatIstDate } from '../utils/indiaFormat';
import type { NotificationItem } from '../types/civic';

type ReadStateTab = 'all' | 'unread' | 'read';
type CategoryFilter =
  | 'all'
  | 'issues'
  | 'assignments'
  | 'escalations'
  | 'system'
  | 'security';

const PAGE_SIZE = 15;

function resolveNotificationCategory(
  item: NotificationItem
): Exclude<CategoryFilter, 'all'> {
  if (item.category === 'escalations') return 'escalations';
  if (item.category === 'security') return 'security';
  if (item.category === 'assignments') return 'assignments';
  if (item.category === 'system') return 'system';
  if (item.notificationType === 'escalation') return 'escalations';
  if (item.notificationType === 'assignment') return 'assignments';
  if (item.notificationType === 'system' || item.notificationType === 'department_alert') {
    return 'system';
  }
  return 'issues';
}

export default function NotificationsPage() {
  const { firebaseUser } = useAuth();
  const { t } = useLanguage();
  const { pushToast } = useToast();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [readTab, setReadTab] = useState<ReadStateTab>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [search, setSearch] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  useEffect(() => {
    if (!firebaseUser) return;
    setLoading(true);
    const unsub = subscribeUserNotifications(firebaseUser.uid, (data) => {
      setItems(data);
      setLoading(false);
    });
    return unsub;
  }, [firebaseUser]);

  // Connect optional server-sent notification event stream via single-use ticket
  useEffect(() => {
    if (!firebaseUser) return;
    let closed = false;
    let source: EventSource | null = null;

    requestNotificationStreamTicket()
      .then(({ ticket }) => {
        if (closed || !ticket) return;
        source = new EventSource(`/api/notifications/stream?ticket=${encodeURIComponent(ticket)}`);
        source.addEventListener('notification', (ev) => {
          try {
            const payload = JSON.parse((ev as MessageEvent).data) as {
              title?: string;
              message?: string;
            };
            if (payload.title) {
              pushToast({
                title: payload.title,
                message: payload.message,
                variant: 'info',
              });
            }
          } catch {
            // Ignore malformed heartbeat payload
          }
        });
      })
      .catch(() => {
        // Silent fallback: Firestore onSnapshot continues uninterrupted
      });

    return () => {
      closed = true;
      source?.close();
    };
  }, [firebaseUser?.uid, pushToast]);

  const handleMarkRead = async (id: string) => {
    try {
      await markNotificationRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch (err) {
      pushToast({
        title: 'Unable to mark read',
        message: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    }
  };

  const handleDeleteNotification = async (id: string) => {
    try {
      await deleteNotificationApi(id).catch(async () => {
        await deleteDoc(doc(db, 'notifications', id));
      });
      setItems((prev) => prev.filter((n) => n.id !== id));
      pushToast({ title: 'Notification removed', variant: 'info' });
    } catch (err) {
      pushToast({
        title: 'Unable to delete notification',
        message: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    }
  };

  const unreadIds = useMemo(() => items.filter((i) => !i.isRead).map((i) => i.id), [items]);
  const readCount = items.length - unreadIds.length;

  const handleMarkAllRead = async () => {
    if (unreadIds.length === 0) return;
    setMarkingAll(true);
    try {
      await markAllNotificationsRead(unreadIds);
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      pushToast({ title: 'All notifications marked read', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Unable to clear unread alerts',
        message: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setMarkingAll(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (readTab === 'unread' && item.isRead) return false;
      if (readTab === 'read' && !item.isRead) return false;
      if (categoryFilter !== 'all' && resolveNotificationCategory(item) !== categoryFilter) {
        return false;
      }
      if (q) {
        return (
          item.title.toLowerCase().includes(q) ||
          item.message.toLowerCase().includes(q) ||
          (item.complaintNumber || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, readTab, categoryFilter, search]);

  const visible = filtered.slice(0, visibleLimit);

  const categoryButtons: Array<{ id: CategoryFilter; label: string }> = [
    { id: 'all', label: 'All Categories' },
    { id: 'issues', label: 'Complaint Updates' },
    { id: 'assignments', label: 'Assignments' },
    { id: 'escalations', label: 'Escalations' },
    { id: 'system', label: 'System' },
    { id: 'security', label: 'Security' },
  ];

  return (
    <DashboardLayout
      title={t.navNotifications}
      breadcrumb={`CivicTrack ${t.brandCountry} / Account / Notifications`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/settings/notifications"
            className="ct-btn-outline inline-flex h-[38px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--ct-accent)]" />
            <span>Preferences</span>
          </Link>
          {unreadIds.length > 0 && (
            <button
              type="button"
              disabled={markingAll}
              onClick={handleMarkAllRead}
              className="ct-btn-primary inline-flex h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-50"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>{markingAll ? 'Updating...' : 'Mark All Read'}</span>
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-4">
        {/* Read-State Tabs + Search */}
        <div className="ct-paper flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `All (${items.length})` },
                { id: 'unread', label: `Unread (${unreadIds.length})` },
                { id: 'read', label: `Read (${readCount})` },
              ] as Array<{ id: ReadStateTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setReadTab(tab.id);
                  setVisibleLimit(PAGE_SIZE);
                }}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  readTab === tab.id
                    ? 'ct-selected'
                    : 'border-transparent text-[var(--ct-muted)] hover:bg-[var(--ct-surface-subtle)] hover:text-[var(--ct-ink)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ct-muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleLimit(PAGE_SIZE);
              }}
              placeholder="Search title, CT-ID, message..."
              aria-label="Search notifications"
              className="h-9 w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] pl-8 pr-3 text-xs text-[var(--ct-ink)] focus:border-[var(--ct-accent)] focus:outline-none"
            />
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          {categoryButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => {
                setCategoryFilter(btn.id);
                setVisibleLimit(PAGE_SIZE);
              }}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                categoryFilter === btn.id
                  ? 'ct-selected'
                  : 'border-[var(--ct-border)] bg-[var(--ct-surface)] text-[var(--ct-muted)] hover:text-[var(--ct-ink)]'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        {loading ? (
          <TableSkeleton rows={4} />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No notifications to display"
            description="When complaints, assignments, SLA escalations, or account alerts occur, real-time updates appear here."
          />
        ) : (
          <>
            <div className="ct-paper divide-y divide-[var(--ct-border)] overflow-hidden rounded-2xl">
              {visible.map((item) => {
                const cat = resolveNotificationCategory(item);
                const isHigh =
                  item.priority === 'Critical' ||
                  item.priority === 'High' ||
                  cat === 'escalations' ||
                  cat === 'security';
                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:p-5 ${
                      item.isRead
                        ? 'bg-[var(--ct-surface)]'
                        : 'bg-[var(--color-selection-background)]/45'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {!item.isRead && (
                          <span
                            className="h-2 w-2 rounded-full bg-[var(--ct-accent)]"
                            aria-label="Unread"
                          />
                        )}
                        <span className="font-semibold text-[var(--ct-ink)]">{item.title}</span>
                        <span className="rounded-full border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--ct-muted)]">
                          {cat}
                        </span>
                        {isHigh && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                            {cat === 'security' ? (
                              <ShieldAlert className="h-3 w-3" />
                            ) : (
                              <AlertTriangle className="h-3 w-3" />
                            )}
                            <span>{item.priority || 'High'}</span>
                          </span>
                        )}
                        {item.complaintNumber && (
                          <span className="font-mono text-[11px] font-semibold text-[var(--ct-accent)]">
                            {item.complaintNumber}
                          </span>
                        )}
                        <span className="font-mono text-[11px] text-[var(--ct-muted)] tabular-nums">
                          {formatIstDate(item.createdAt, true)}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--ct-muted)]">{item.message}</p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {(item.destinationRoute || item.issueId) && (
                        <Link
                          to={item.destinationRoute || `/issues/${item.issueId}`}
                          className="ct-btn-tertiary rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                        >
                          View Details
                        </Link>
                      )}
                      {!item.isRead && (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(item.id)}
                          className="ct-btn-outline inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                        >
                          <CheckCheck className="h-3.5 w-3.5 text-[var(--ct-secondary)]" />
                          <span>Mark Read</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeleteNotification(item.id)}
                        aria-label={`Delete notification ${item.title}`}
                        className="ct-btn-outline inline-flex items-center justify-center rounded-lg p-1.5 text-[var(--ct-muted)] hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {filtered.length > visibleLimit && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((v) => v + PAGE_SIZE)}
                  className="ct-btn-outline rounded-xl px-5 py-2 text-xs font-semibold"
                >
                  Load More ({filtered.length - visibleLimit} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
