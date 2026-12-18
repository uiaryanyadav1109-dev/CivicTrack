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
          className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap hover:bg-[#166534]"
        >
          <FilePlus2 className="h-4 w-4" />
          {t.navReportIssue}
        </Link>
      }
    >
      <div className="space-y-6">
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
          <section className="rounded-xl border border-amber-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <WifiOff className="h-4 w-4 text-amber-700" />
                <h2 className="font-display text-base font-semibold text-[#111827]">
                  Saved Browser Drafts &amp; Offline Queue (
                  {offlineDrafts.filter((d) => d.status !== 'submitted').length})
                </h2>
              </div>
              <span className="text-[11px] text-[#64748B]">
                Stored locally in this browser (no background Service Worker sync). Open a draft while online to submit.
              </span>
            </div>

            <div className="mt-3 divide-y divide-slate-100">
              {offlineDrafts
                .filter((d) => d.status !== 'submitted')
                .map((draft) => (
                  <div
                    key={draft.draftId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-900">
                          {draft.status === 'pending_upload'
                            ? 'Pending Upload'
                            : draft.status === 'failed'
                            ? 'Upload Retry Needed'
                            : 'Local Draft'}
                        </span>
                        <span className="font-mono text-[#64748B]">
                          Saved {formatIstDate(draft.updatedAt, true)}
                        </span>
                      </div>
                      <p className="mt-1 truncate font-semibold text-[#111827]">
                        {draft.title || 'Untitled Draft Complaint'}
                      </p>
                      <p className="text-[#64748B]">
                        {[draft.areaWard, draft.cityTown, draft.pinCode ? `PIN ${draft.pinCode}` : '']
                          .filter(Boolean)
                          .join(' · ') || 'Location incomplete'}{' '}
                        · {draft.photos.length} photo(s) cached
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        to={`/report?draftId=${encodeURIComponent(draft.draftId)}`}
                        className="rounded-lg bg-[#14532D] px-3 py-1.5 font-semibold text-white hover:bg-[#166534]"
                      >
                        Resume &amp; Submit
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDeleteDraft(draft.draftId)}
                        aria-label={`Delete draft ${draft.title || draft.draftId}`}
                        className="rounded-lg border border-slate-200 p-1.5 text-[#64748B] hover:text-[#DC2626]"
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
                <h2 className="font-display text-lg font-semibold text-[#111827]">
                  {language === 'hi' ? 'मेरी हाल की शिकायतें' : 'Recent Complaints'}
                </h2>
                <Link
                  to="/my-reports"
                  className="text-xs font-semibold text-[#14532D] hover:underline"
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

            {/* Followed Civic Issues */}
            <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bookmark className="h-4 w-4 text-[#14532D]" />
                  <h2 className="font-display text-base font-semibold text-[#111827]">
                    Followed Civic Issues ({followedIssues.length})
                  </h2>
                </div>
                <Link to="/nearby" className="text-xs font-semibold text-[#14532D] hover:underline">
                  Discover nearby →
                </Link>
              </div>
              {followedIssues.length === 0 ? (
                <p className="mt-3 text-xs text-[#64748B]">
                  Follow any neighborhood report from Nearby Issues or the India Map to monitor resolution updates.
                </p>
              ) : (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {followedIssues.slice(0, 4).map((fi) => (
                    <Link
                      key={fi.id}
                      to={`/issues/${fi.id}`}
                      className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-xs hover:border-[#14532D]"
                    >
                      <p className="font-mono text-[11px] text-[#64748B]">
                        {fi.complaintNumber} · {fi.status}
                      </p>
                      <p className="mt-1 line-clamp-1 font-semibold text-[#111827]">{fi.title}</p>
                      <p className="mt-0.5 text-[#64748B]">
                        {fi.areaWard}
                        {fi.cityTown ? `, ${fi.cityTown}` : ''}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="space-y-6 lg:col-span-4">
            <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-[#111827]">
                  {t.navNotifications}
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
                  <span>Live status updates on your reports will appear here.</span>
                </div>
              ) : (
                <ul className="mt-4 space-y-3">
                  {notifications.slice(0, 4).map((n) => (
                    <li
                      key={n.id}
                      className={`rounded-lg border p-3 text-xs ${
                        n.isRead ? 'border-slate-100 bg-[#F8FAFC]' : 'border-emerald-200 bg-emerald-50/40'
                      }`}
                    >
                      <p className="font-semibold text-[#111827]">{n.title}</p>
                      <p className="mt-0.5 text-[#64748B]">{n.message}</p>
                      <p className="mt-1 font-mono text-[10px] text-[#64748B]">
                        {formatIstDate(n.createdAt, true)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Feedback & Rating History */}
            <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <div className="flex items-center gap-2">
                <Star className="h-4 w-4 text-amber-500" />
                <h2 className="font-display text-base font-semibold text-[#111827]">
                  Your Verification Feedback ({ratedFeedback.length})
                </h2>
              </div>
              {ratedFeedback.length === 0 ? (
                <p className="mt-2.5 text-xs text-[#64748B]">
                  When authorities resolve one of your complaints, verify the before/after repair and leave a 1–5 star rating.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {ratedFeedback.slice(0, 3).map((rf) => (
                    <li key={rf.id} className="rounded-lg border border-slate-100 bg-[#F8FAFC] p-2.5 text-xs">
                      <div className="flex items-center justify-between font-semibold text-[#111827]">
                        <Link to={`/issues/${rf.id}`} className="font-mono text-[#14532D] hover:underline">
                          {rf.complaintNumber}
                        </Link>
                        <span className="text-amber-600">{rf.resolutionRating}/5 ★</span>
                      </div>
                      {rf.resolutionFeedback && (
                        <p className="mt-1 line-clamp-2 text-[#64748B]">{rf.resolutionFeedback}</p>
                      )}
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
                  <span>{t.navReportIssue}</span>
                </Link>
                <Link
                  to="/nearby"
                  className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-[#111827] hover:bg-slate-50"
                >
                  <Compass className="h-4 w-4 text-[#14532D]" />
                  <span>{t.navNearbyIssues}</span>
                </Link>
                <Link
                  to="/map"
                  className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-[#111827] hover:bg-slate-50"
                >
                  <MapPin className="h-4 w-4 text-[#14532D]" />
                  <span>{t.navExploreIssues}</span>
                </Link>
                <Link
                  to="/help"
                  className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-[#111827] hover:bg-slate-50"
                >
                  <HelpCircle className="h-4 w-4 text-[#14532D]" />
                  <span>{t.navHelpCenter}</span>
                </Link>
                <Link
                  to="/profile"
                  className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-[#111827] hover:bg-slate-50"
                >
                  <UserCircle className="h-4 w-4 text-[#14532D]" />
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
