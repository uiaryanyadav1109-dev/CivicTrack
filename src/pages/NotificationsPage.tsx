import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, SlidersHorizontal } from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { EmptyState, TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { requestNotificationStreamTicket } from '../services/apiClient';
import {
  markAllNotificationsRead,
  markNotificationRead,
  subscribeUserNotifications,
} from '../services/civicService';
import { formatIstDate } from '../utils/indiaFormat';
import type { NotificationItem } from '../types/civic';

type NotifFilter = 'all' | 'unread' | 'issues' | 'assignments' | 'updates' | 'system';

function resolveNotificationCategory(item: NotificationItem): Exclude<NotifFilter, 'all' | 'unread'> {
  if (item.category) return item.category;
  switch (item.notificationType) {
    case 'assignment':
      return 'assignments';
    case 'status_update':
    case 'comment':
    case 'inspection':
    case 'resolution':
    case 'verification':
      return 'updates';
    case 'system':
    case 'department_alert':
      return 'system';
    default:
      return 'issues';
  }
}

export default function NotificationsPage() {
  const { firebaseUser } = useAuth();
  const { t } = useLanguage();
  const { pushToast } = useToast();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<NotifFilter>('all');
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

  const unreadIds = useMemo(() => items.filter((i) => !i.isRead).map((i) => i.id), [items]);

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

  const visible = useMemo(() => {
    if (filter === 'all') return items;
    if (filter === 'unread') return items.filter((i) => !i.isRead);
    return items.filter((i) => resolveNotificationCategory(i) === filter);
  }, [items, filter]);

  const filterButtons: Array<{ id: NotifFilter; label: string }> = [
    { id: 'all', label: `All (${items.length})` },
    { id: 'unread', label: `Unread (${unreadIds.length})` },
    { id: 'issues', label: 'Issues' },
    { id: 'assignments', label: 'Assignments' },
    { id: 'updates', label: 'Updates' },
    { id: 'system', label: 'System' },
  ];

  return (
    <DashboardLayout
      title={t.navNotifications}
      breadcrumb={`CivicTrack ${t.brandCountry} / Account / Notifications`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/profile"
            className="inline-flex h-[38px] items-center gap-1.5 rounded-lg border border-[var(--ct-border)] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-[#F1F5F9] dark:hover:bg-[#1D2D28]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
            <span>Notification Preferences</span>
          </Link>
          {unreadIds.length > 0 && (
            <button
              type="button"
              disabled={markingAll}
              onClick={handleMarkAllRead}
              className="inline-flex h-[38px] items-center gap-1.5 rounded-lg bg-[var(--ct-brand)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--ct-brand-strong)] disabled:opacity-50 dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>{markingAll ? 'Updating...' : 'Mark All Read'}</span>
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex w-fit flex-wrap items-center gap-1 rounded-lg border border-[var(--ct-border)] bg-white p-1 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
          {filterButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                filter === btn.id
                  ? 'bg-[var(--ct-brand)] text-white dark:bg-[var(--ct-brand)]'
                  : 'text-[#475569] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-[#F1F5F9]'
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
            description="When authorities update status or upload resolution evidence for your reports, in-app alerts appear here in real time."
          />
        ) : (
          <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-[var(--ct-border)] bg-white dark:divide-[var(--ct-border)] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
            {visible.map((item) => (
              <div
                key={item.id}
                className={`flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center ${
                  item.isRead
                    ? 'bg-white dark:bg-[var(--ct-surface)]'
                    : 'bg-[var(--color-selection-background)]/40 dark:bg-emerald-950/25'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] dark:text-slate-400">
                    <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      {item.title}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{resolveNotificationCategory(item)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatIstDate(item.createdAt, true)}
                    </span>
                  </div>
                  <p className="text-sm text-[#475569] dark:text-slate-300">{item.message}</p>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  {(item.destinationRoute || item.issueId) && (
                    <Link
                      to={item.destinationRoute || `/issues/${item.issueId}`}
                      className="text-xs font-semibold text-[var(--ct-accent)] hover:underline dark:text-[var(--ct-accent)]"
                    >
                      Inspect Issue
                    </Link>
                  )}
                  {!item.isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--ct-border)] bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-[#F1F5F9] dark:hover:bg-[#1D2D28]"
                    >
                      <CheckCheck className="h-3.5 w-3.5 text-[#10B981]" />
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
