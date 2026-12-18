import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  FilePlus2,
  MapPin,
  UserCircle,
  Wrench,
} from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { StatCard } from '../components/StatCard';
import { IssueCard } from '../components/IssueCard';
import { EmptyState, TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import {
  fetchCitizenIssues,
  fetchUserNotifications,
} from '../services/civicService';
import type { CivicIssue, NotificationItem } from '../types/civic';

export default function CitizenDashboardPage() {
  const { firebaseUser, profile } = useAuth();
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    Promise.all([
      fetchCitizenIssues(firebaseUser.uid).catch(() => [] as CivicIssue[]),
      fetchUserNotifications(firebaseUser.uid).catch(() => [] as NotificationItem[]),
    ]).then(([myIssues, notifs]) => {
      if (!active) return;
      setIssues(myIssues);
      setNotifications(notifs);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [firebaseUser]);

  const totalCount = issues.length;
  const pendingCount = issues.filter((i) =>
    ['Submitted', 'Under Review', 'Assigned', 'Reopened'].includes(i.status)
  ).length;
  const inProgressCount = issues.filter((i) => i.status === 'In Progress').length;
  const resolvedCount = issues.filter(
    (i) => i.status === 'Resolved' || i.status === 'Verified'
  ).length;

  return (
    <DashboardLayout
      title={`Welcome back, ${profile?.fullName?.split(' ')[0] || 'Citizen'}`}
      breadcrumb="CivicTrack / Citizen Workspace"
      actions={
        <Link
          to="/report"
          className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap hover:bg-[#166534]"
        >
          <FilePlus2 className="h-4 w-4" />
          Report an Issue
        </Link>
      }
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Submitted"
            value={totalCount}
            icon={ClipboardList}
            sublabel="Your filed civic reports"
          />
          <StatCard
            label="Pending Review"
            value={pendingCount}
            icon={Clock}
            tone="amber"
            sublabel="Awaiting dispatch or action"
          />
          <StatCard
            label="Issues In Progress"
            value={inProgressCount}
            icon={Wrench}
            tone="emerald"
            sublabel="Active municipal crew work"
          />
          <StatCard
            label="Resolved & Verified"
            value={resolvedCount}
            icon={CheckCircle2}
            tone="emerald"
            sublabel="Completed repairs"
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <section className="space-y-4 lg:col-span-8">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#111827]">
                Recent Complaints
              </h2>
              <Link
                to="/my-reports"
                className="text-xs font-semibold text-[#14532D] hover:underline"
              >
                View all reports →
              </Link>
            </div>

            {loading ? (
              <TableSkeleton rows={3} />
            ) : issues.length === 0 ? (
              <EmptyState
                icon={FilePlus2}
                title="You haven't filed any reports yet"
                description="Spot a pothole, broken streetlight, or blocked storm drain? Submit your first geotagged report to start tracking municipal resolution."
                action={
                  <Link
                    to="/report"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#166534]"
                  >
                    <FilePlus2 className="h-4 w-4" />
                    Submit First Report
                  </Link>
                }
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {issues.slice(0, 4).map((issue) => (
                  <IssueCard key={issue.id} issue={issue} />
                ))}
              </div>
            )}
          </section>

          <aside className="space-y-6 lg:col-span-4">
            <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#111827]">
                  Notifications
                </h2>
                <Link
                  to="/notifications"
                  className="text-xs font-medium text-[#14532D] hover:underline"
                >
                  Open inbox
                </Link>
              </div>
              {notifications.length === 0 ? (
                <div className="mt-4 flex items-center gap-2.5 text-xs text-[#64748B]">
                  <Bell className="h-4 w-4 text-slate-400" />
                  <span>Status updates on your reports will appear here.</span>
                </div>
              ) : (
                <ul className="mt-4 space-y-3">
                  {notifications.slice(0, 4).map((n) => (
                    <li
                      key={n.id}
                      className="rounded-lg border border-slate-100 bg-[#F8FAFC] p-3 text-xs"
                    >
                      <p className="font-semibold text-[#111827]">{n.title}</p>
                      <p className="mt-0.5 text-[#64748B]">{n.message}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <h2 className="font-display text-base font-semibold text-[#111827]">Quick Actions</h2>
              <div className="mt-3 space-y-2">
                <Link
                  to="/report"
                  className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-[#111827] hover:bg-slate-50"
                >
                  <FilePlus2 className="h-4 w-4 text-[#14532D]" />
                  <span>File New Infrastructure Report</span>
                </Link>
                <Link
                  to="/map"
                  className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-[#111827] hover:bg-slate-50"
                >
                  <MapPin className="h-4 w-4 text-[#14532D]" />
                  <span>Explore Nearby City Issues</span>
                </Link>
                <Link
                  to="/profile"
                  className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-[#111827] hover:bg-slate-50"
                >
                  <UserCircle className="h-4 w-4 text-[#14532D]" />
                  <span>Update Contact Profile</span>
                </Link>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </DashboardLayout>
  );
}
