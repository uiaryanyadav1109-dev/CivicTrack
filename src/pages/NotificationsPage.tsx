import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { EmptyState, TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  fetchUserNotifications,
  markNotificationRead,
} from '../services/civicService';
import type { NotificationItem } from '../types/civic';

export default function NotificationsPage() {
  const { firebaseUser } = useAuth();
  const { pushToast } = useToast();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);

  const loadNotifs = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const data = await fetchUserNotifications(firebaseUser.uid);
      setItems(data);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadNotifs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser?.uid]);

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

  const visible = filter === 'unread' ? items.filter((i) => !i.isRead) : items;

  return (
    <DashboardLayout
      title="Notifications"
      breadcrumb="CivicTrack / Account / Notifications"
    >
      <div className="space-y-5">
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 w-fit">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${
              filter === 'all' ? 'bg-[#14532D] text-white' : 'text-[#64748B]'
            }`}
          >
            All ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium ${
              filter === 'unread' ? 'bg-[#14532D] text-white' : 'text-[#64748B]'
            }`}
          >
            Unread ({items.filter((i) => !i.isRead).length})
          </button>
        </div>

        {loading ? (
          <TableSkeleton rows={4} />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No notifications to display"
            description="When authorities update status or upload resolution evidence for your reports, alerts appear here."
          />
        ) : (
          <div className="divide-y divide-slate-200 rounded-xl border border-[#E2E8F0] bg-white">
            {visible.map((item) => (
              <div
                key={item.id}
                className={`flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center ${
                  item.isRead ? 'bg-white' : 'bg-emerald-50/40'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-[#64748B]">
                    <span className="font-semibold text-[#111827]">{item.title}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm text-[#64748B]">{item.message}</p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {item.issueId && (
                    <Link
                      to={`/issues/${item.issueId}`}
                      className="text-xs font-semibold text-[#14532D] hover:underline"
                    >
                      Inspect Issue
                    </Link>
                  )}
                  {!item.isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-slate-50"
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
