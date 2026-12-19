import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  CheckCircle2,
  ClipboardList,
  Clock,
  Compass,
  FilePlus2,
  HelpCircle,
  MapPin,
  Star,
  Trash2,
  UserCircle,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { GettingStartedChecklist } from '../components/onboarding/GettingStartedChecklist';
import { StatCard } from '../components/StatCard';
import { IssueCard } from '../components/IssueCard';
import { EmptyState, TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import {
  fetchIssuesWithSource,
  fetchUserFollowedIssueIds,
  subscribeCitizenIssues,
  subscribeUserNotifications,
} from '../services/civicService';
import {
  deleteUserOfflineDraft,
  listUserOfflineDrafts,
  type OfflineComplaintDraft,
} from '../utils/offlineDrafts';
import { formatIndianNumber, formatIstDate } from '../utils/indiaFormat';
import type { CivicIssue, NotificationItem } from '../types/civic';

export default function CitizenDashboardPage() {
  const { firebaseUser, profile } = useAuth();
  const { language, t } = useLanguage();
  const { pushToast } = useToast();

  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [followedIssues, setFollowedIssues] = useState<CivicIssue[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [offlineDrafts, setOfflineDrafts] = useState<OfflineComplaintDraft[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser) return;
    setLoading(true);
    setOfflineDrafts(listUserOfflineDrafts(firebaseUser.uid));

    const unsubIssues = subscribeCitizenIssues(
      firebaseUser.uid,
      (list) => {
        setIssues(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    const unsubNotifs = subscribeUserNotifications(firebaseUser.uid, setNotifications);

    fetchIssuesWithSource()
      .then(async (res) => {
        const ids = await fetchUserFollowedIssueIds(
          firebaseUser.uid,
          res.issues.map((i) => i.id)
        );
        const set = new Set(ids);
        setFollowedIssues(res.issues.filter((i) => set.has(i.id)));
      })
      .catch(() => setFollowedIssues([]));

    return () => {
      unsubIssues();
      unsubNotifs();
    };
  }, [firebaseUser]);

  const handleDeleteDraft = async (draftId: string) => {
    if (!firebaseUser) return;
    const next = await deleteUserOfflineDraft(firebaseUser.uid, draftId);
    setOfflineDrafts(next);
    pushToast({ title: 'Draft deleted from browser storage', variant: 'info' });
  };

  const totalCount = issues.length;
  const pendingCount = issues.filter((i) =>
    ['Submitted', 'Under Review', 'Assigned', 'Reopened'].includes(i.status)
  ).length;
  const inProgressCount = issues.filter((i) => i.status === 'In Progress').length;
  const resolvedCount = issues.filter(
    (i) => i.status === 'Resolved' || i.status === 'Verified'
  ).length;

  const ratedFeedback = useMemo(
    () => issues.filter((i) => typeof i.resolutionRating === 'number' && i.resolutionRating > 0),
    [issues]
  );

  const activityFeed = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      detail: string;
      timestamp: string;
      issueId?: string;
      kind: 'report' | 'alert';
    }> = [];

    for (const iss of issues.slice(0, 8)) {
      items.push({
        id: `issue-${iss.id}`,
        title: `${iss.complaintNumber} · ${iss.status}`,
        detail: iss.officialRemarks
          ? `${iss.title} — ${iss.officialRemarks}`
          : `${iss.title} (${iss.areaWard})`,
        timestamp: iss.updatedAt || iss.createdAt,
        issueId: iss.id,
        kind: 'report',
      });
    }

    for (const n of notifications.slice(0, 6)) {
      items.push({
        id: `notif-${n.id}`,
        title: n.title,
        detail: n.message,
        timestamp: n.createdAt,
        issueId: n.issueId,
        kind: 'alert',
      });
    }

    return items
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 6);
  }, [issues, notifications]);

  return (
    <DashboardLayout
      title={
        language === 'hi'
          ? `नमस्ते, ${profile?.fullName?.split(' ')[0] || 'नागरिक'}`
          : `Welcome back, ${profile?.fullName?.split(' ')[0] || 'Citizen'}`
      }
      breadcrumb={`CivicTrack ${t.brandCountry} / ${t.dashboardTitleCitizen}`}
      actions={
        <Link
          to="/report"
          className="ct-brand-gradient ct-btn-press inline-flex h-[38px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shadow-sm hover:brightness-110"
        >
          <FilePlus2 className="h-4 w-4" />
          {t.navReportIssue}
        </Link>
      }
    >
      <div className="space-y-6">
        {/* Personalized Welcome Bento Banner */}
        <section className="ct-paper ct-soft-gradient flex flex-col justify-between gap-4 rounded-2xl p-6 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ct-accent)]">
              Citizen Civic Workspace
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-[var(--ct-ink)] sm:text-2xl">
              {language === 'hi'
                ? `नमस्ते, ${profile?.fullName || 'नागरिक'}`
                : `Welcome back, ${profile?.fullName || 'Citizen'}`}
            </h2>
            <p className="mt-1 text-sm text-[var(--ct-muted)]">
              {language === 'hi'
                ? 'अपनी शिकायतों की स्थिति देखें, नई समस्या दर्ज करें, या अपने वार्ड का मानचित्र देखें।'
                : 'Track active municipal repairs, review before-and-after evidence, or explore reports in your ward.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/map"
              className="ct-neu ct-btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[var(--ct-ink)] hover:bg-[var(--ct-surface-subtle)]"
            >
              <MapPin className="h-3.5 w-3.5 text-[var(--ct-accent)]" />
              <span>Explore Map</span>
            </Link>
            <Link
              to="/nearby"
              className="ct-neu ct-btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[var(--ct-ink)] hover:bg-[var(--ct-surface-subtle)]"
            >
              <Compass className="h-3.5 w-3.5 text-[var(--ct-accent)]" />
              <span>Nearby Issues</span>
            </Link>
          </div>
        </section>

        <GettingStartedChecklist hasSubmittedIssue={issues.length > 0} />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label={t.kpiTotalSubmitted}
            value={formatIndianNumber(totalCount)}
            icon={ClipboardList}
            sublabel={language === 'hi' ? 'आपकी दर्ज शिकायतें' : 'Your filed civic reports'}
          />
          <StatCard
            label={language === 'hi' ? 'समीक्षा / असाइन लंबित' : 'Pending Review'}
            value={formatIndianNumber(pendingCount)}
            icon={Clock}
            tone="amber"
            sublabel="Awaiting dispatch or action"
          />
          <StatCard
            label={t.kpiActive}
            value={formatIndianNumber(inProgressCount)}
            icon={Wrench}
            tone="emerald"
            sublabel="Active municipal field work"
          />
          <StatCard
            label={t.kpiResolved}
            value={formatIndianNumber(resolvedCount)}
            icon={CheckCircle2}
            tone="emerald"
            sublabel="Completed & verified repairs"
          />
        </div>

        {/* Saved Offline Drafts & Pending Upload Queue */}
        {offlineDrafts.filter((d) => d.status !== 'submitted').length > 0 && (
          <section className="rounded-xl border border-amber-200 bg-white p-5 dark:border-amber-900/60 dark:bg-[var(--ct-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <WifiOff className="h-4 w-4 text-amber-700 dark:text-amber-400" />
                <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-slate-100">
                  Saved Browser Drafts &amp; Offline Queue (
                  {offlineDrafts.filter((d) => d.status !== 'submitted').length})
                </h2>
              </div>
              <span className="text-[11px] text-[#475569] dark:text-slate-400">
                Stored locally in this browser (no background Service Worker sync). Open a draft while online to submit.
              </span>
            </div>

            <div className="mt-3 divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
              {offlineDrafts
                .filter((d) => d.status !== 'submitted')
                .map((draft) => (
                  <div
                    key={draft.draftId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-amber-800 dark:text-amber-300">
                          {draft.status === 'pending_upload'
                            ? 'Pending Upload'
                            : draft.status === 'failed'
                            ? 'Upload Retry Needed'
                            : 'Local Draft'}
                        </span>
                        <span aria-hidden="true" className="text-slate-400">·</span>
                        <span className="font-mono text-[#475569] tabular-nums dark:text-slate-400">
                          Saved {formatIstDate(draft.updatedAt, true)}
                        </span>
                      </div>
                      <p className="mt-1 truncate font-semibold text-[#0F172A] dark:text-slate-100">
                        {draft.title || 'Untitled Draft Complaint'}
                      </p>
                      <p className="text-[#475569] dark:text-slate-400">
                        {[draft.areaWard, draft.cityTown, draft.pinCode ? `PIN ${draft.pinCode}` : '']
                          .filter(Boolean)
                          .join(' · ') || 'Location incomplete'}{' '}
                        · {draft.photos.length} photo(s) cached
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Link
                        to={`/report?draftId=${encodeURIComponent(draft.draftId)}`}
                        className="rounded-lg bg-[var(--ct-brand)] px-3 py-1.5 font-semibold text-white transition-colors hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
                      >
                        Resume &amp; Submit
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteDraft(draft.draftId)}
                        aria-label={`Delete draft ${draft.title || draft.draftId}`}
                        className="rounded-lg border border-[var(--ct-border)] p-1.5 text-[#475569] transition-colors hover:text-[#DC2626] dark:border-[var(--ct-border)] dark:text-slate-400 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </section>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-slate-100">
                  {language === 'hi' ? 'मेरी हाल की शिकायतें' : 'Recent Complaints'}
                </h2>
                <Link
                  to="/my-reports"
                  className="text-xs font-semibold text-[var(--ct-accent)] hover:underline dark:text-[var(--ct-accent)]"
                >
                  {language === 'hi' ? 'सभी रिपोर्ट देखें →' : 'View all reports →'}
                </Link>
              </div>

              {loading ? (
                <TableSkeleton rows={3} />
              ) : issues.length === 0 ? (
                <EmptyState
                  icon={FilePlus2}
                  title="You haven't filed any reports yet"
                  description="Spot a pothole, broken streetlight, garbage overflow, or waterlogging? Submit your first geotagged India report."
                  action={
                    <Link
                      to="/report"
                      className="inline-flex items-center gap-2 rounded-lg bg-[var(--ct-brand)] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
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

            {/* Followed Civic Issues */}
            <section className="rounded-xl border border-[var(--ct-border)] bg-white p-5 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bookmark className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                  <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-slate-100">
                    Followed Civic Issues ({followedIssues.length})
                  </h2>
                </div>
                <Link
                  to="/nearby"
                  className="text-xs font-semibold text-[var(--ct-accent)] hover:underline dark:text-[var(--ct-accent)]"
                >
                  Discover nearby →
                </Link>
              </div>
              {followedIssues.length === 0 ? (
                <p className="mt-3 text-xs text-[#475569] dark:text-slate-400">
                  Follow any neighborhood report from Nearby Issues or the India Map to monitor resolution updates.
                </p>
              ) : (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {followedIssues.slice(0, 4).map((fi) => (
                    <Link
                      key={fi.id}
                      to={`/issues/${fi.id}`}
                      className="rounded-lg border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-3 text-xs transition-colors hover:border-[var(--color-selection-border)] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:hover:border-[var(--color-selection-border)]"
                    >
                      <p className="font-mono text-[11px] text-[#475569] dark:text-slate-400">
                        {fi.complaintNumber} · {fi.status}
                      </p>
                      <p className="mt-1 line-clamp-1 font-semibold text-[#0F172A] dark:text-slate-100">
                        {fi.title}
                      </p>
                      <p className="mt-0.5 text-[#475569] dark:text-slate-400">
                        {fi.areaWard}
                        {fi.cityTown ? `, ${fi.cityTown}` : ''}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {/* Recent Activity Feed */}
            <section className="rounded-xl border border-[var(--ct-border)] bg-white p-5 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                  <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-slate-100">
                    {language === 'hi' ? 'हाल की गतिविधि फ़ीड' : 'Recent Activity Feed'}
                  </h2>
                </div>
                <Link
                  to="/notifications"
                  className="text-xs font-semibold text-[var(--ct-accent)] hover:underline dark:text-[var(--ct-accent)]"
                >
                  All updates →
                </Link>
              </div>
              {activityFeed.length === 0 ? (
                <p className="mt-3 text-xs text-[#475569] dark:text-slate-400">
                  Report status changes, department assignments, and resolution alerts will appear here chronologically.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
                  {activityFeed.map((act) => (
                    <li key={act.id} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                      <div className="min-w-0 flex-1">
                        {act.issueId ? (
                          <Link
                            to={`/issues/${act.issueId}`}
                            className="font-semibold text-[var(--ct-accent)] hover:underline dark:text-[var(--ct-accent)]"
                          >
                            {act.title}
                          </Link>
                        ) : (
                          <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                            {act.title}
                          </p>
                        )}
                        <p className="mt-0.5 line-clamp-2 text-[#475569] dark:text-slate-400">
                          {act.detail}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-[#64748B] tabular-nums dark:text-slate-400">
                        {formatIstDate(act.timestamp, true)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="space-y-6 lg:col-span-4">
            <section className="rounded-xl border border-[var(--ct-border)] bg-white p-5 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-slate-100">
                  {t.navNotifications}
                </h2>
                <Link
                  to="/notifications"
                  className="text-xs font-medium text-[var(--ct-accent)] hover:underline dark:text-[var(--ct-accent)]"
                >
                  Open inbox
                </Link>
              </div>
              {notifications.length === 0 ? (
                <div className="mt-4 flex items-center gap-2.5 text-xs text-[#475569] dark:text-slate-400">
                  <Bell className="h-4 w-4 text-slate-400" />
                  <span>Live status updates on your reports will appear here.</span>
                </div>
              ) : (
                <ul className="mt-4 space-y-3">
                  {notifications.slice(0, 4).map((n) => (
                    <li
                      key={n.id}
                      className={`rounded-lg border p-3 text-xs ${
                        n.isRead
                          ? 'border-slate-100 bg-[var(--ct-canvas)] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]'
                          : 'border-[var(--color-selection-border)] bg-[var(--color-selection-background)]/40 dark:border-[var(--color-selection-border)] dark:bg-emerald-950/25'
                      }`}
                    >
                      <p className="font-semibold text-[#0F172A] dark:text-slate-100">{n.title}</p>
                      <p className="mt-0.5 text-[#475569] dark:text-slate-400">{n.message}</p>
                      <p className="mt-1 font-mono text-[10px] text-[#475569] tabular-nums dark:text-slate-400">
                        {formatIstDate(n.createdAt, true)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Feedback & Rating History */}
            <section className="rounded-xl border border-[var(--ct-border)] bg-white p-5 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
              <div className="flex items-center gap-2">
                <Star className="h-4 w-4 text-amber-500" />
                <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-slate-100">
                  Your Verification Feedback ({ratedFeedback.length})
                </h2>
              </div>
              {ratedFeedback.length === 0 ? (
                <p className="mt-2.5 text-xs text-[#475569] dark:text-slate-400">
                  When authorities resolve one of your complaints, verify the before/after repair and leave a 1–5 star rating.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {ratedFeedback.slice(0, 3).map((rf) => (
                    <li
                      key={rf.id}
                      className="rounded-lg border border-slate-100 bg-[var(--ct-canvas)] p-2.5 text-xs dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]"
                    >
                      <div className="flex items-center justify-between font-semibold text-[#0F172A] dark:text-slate-100">
                        <Link
                          to={`/issues/${rf.id}`}
                          className="font-mono text-[var(--ct-accent)] hover:underline dark:text-[var(--ct-accent)]"
                        >
                          {rf.complaintNumber}
                        </Link>
                        <span className="font-mono tabular-nums text-amber-600 dark:text-amber-400">
                          {rf.resolutionRating}/5
                        </span>
                      </div>
                      {rf.resolutionFeedback && (
                        <p className="mt-1 line-clamp-2 text-[#475569] dark:text-slate-400">
                          {rf.resolutionFeedback}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-xl border border-[var(--ct-border)] bg-white p-5 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
              <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-slate-100">
                Quick Actions
              </h2>
              <div className="mt-3 space-y-2">
                <Link
                  to="/report"
                  className="flex items-center gap-2.5 rounded-lg border border-[var(--ct-border)] px-3.5 py-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[var(--ct-border)] dark:text-slate-200 dark:hover:bg-[var(--ct-surface-subtle)]"
                >
                  <FilePlus2 className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                  <span>{t.navReportIssue}</span>
                </Link>
                <Link
                  to="/nearby"
                  className="flex items-center gap-2.5 rounded-lg border border-[var(--ct-border)] px-3.5 py-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[var(--ct-border)] dark:text-slate-200 dark:hover:bg-[var(--ct-surface-subtle)]"
                >
                  <Compass className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                  <span>{t.navNearbyIssues}</span>
                </Link>
                <Link
                  to="/map"
                  className="flex items-center gap-2.5 rounded-lg border border-[var(--ct-border)] px-3.5 py-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[var(--ct-border)] dark:text-slate-200 dark:hover:bg-[var(--ct-surface-subtle)]"
                >
                  <MapPin className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                  <span>{t.navExploreIssues}</span>
                </Link>
                <Link
                  to="/help"
                  className="flex items-center gap-2.5 rounded-lg border border-[var(--ct-border)] px-3.5 py-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[var(--ct-border)] dark:text-slate-200 dark:hover:bg-[var(--ct-surface-subtle)]"
                >
                  <HelpCircle className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                  <span>{t.navHelpCenter}</span>
                </Link>
                <Link
                  to="/profile"
                  className="flex items-center gap-2.5 rounded-lg border border-[var(--ct-border)] px-3.5 py-2.5 text-sm font-medium text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[var(--ct-border)] dark:text-slate-200 dark:hover:bg-[var(--ct-surface-subtle)]"
                >
                  <UserCircle className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                  <span>{t.navProfile}</span>
                </Link>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </DashboardLayout>
  );
}
