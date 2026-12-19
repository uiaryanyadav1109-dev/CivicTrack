import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BellRing,
  Compass,
  Filter,
  MapPin,
  Search,
  ThumbsUp,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { PublicFooter } from '../components/PublicFooter';
import { CivicMap } from '../components/CivicMap';
import { EmergencyNotice } from '../components/EmergencyNotice';
import { PriorityIndicator, StatusBadge, DataSourceNotice } from '../components/StatusAndPriority';
import { EmptyState } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import {
  checkUserSupportedIssue,
  fetchCategories,
  fetchUserFollowedIssueIds,
  subscribeIssuesWithSource,
  toggleIssueFollow,
  toggleIssueSupport,
} from '../services/civicService';
import { DEFAULT_CATEGORIES, ISSUE_STATUS_PIPELINE } from '../utils/civicLogic';
import { haversineDistanceKm } from '../utils/geoLogic';
import { INDIA_STATES_AND_UTS, findStateUtByName } from '../utils/indiaGeo';
import { formatIstDate } from '../utils/indiaFormat';
import type { CivicIssue, IssueCategory } from '../types/civic';

type SortOption = 'distance' | 'support' | 'newest';

export default function NearbyIssuesPage() {
  const { firebaseUser } = useAuth();
  const { language, translateCategoryName } = useLanguage();
  const { pushToast } = useToast();

  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [source, setSource] = useState<'firestore' | 'demonstration'>('firestore');
  const [categories, setCategories] = useState<IssueCategory[]>(DEFAULT_CATEGORIES);
  const [loading, setLoading] = useState(true);

  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoNotice, setGeoNotice] = useState<string>('');
  const [radiusKm, setRadiusKm] = useState<number>(25);

  const [stateFilter, setStateFilter] = useState('all');
  const [cityOrPinFilter, setCityOrPinFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const [followedIds, setFollowedIds] = useState<Set<string>>(new Set());
  const [supportedIds, setSupportedIds] = useState<Set<string>>(new Set());
  const [busyFollowId, setBusyFollowId] = useState<string | null>(null);
  const [busySupportId, setBusySupportId] = useState<string | null>(null);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [showNearbyMap, setShowNearbyMap] = useState(true);

  useEffect(() => {
    fetchCategories().then(setCategories);
    const unsub = subscribeIssuesWithSource((res) => {
      setIssues(res.issues);
      setSource(res.source);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!firebaseUser || issues.length === 0) {
      setFollowedIds(new Set());
      setSupportedIds(new Set());
      return;
    }
    const candidateIds = issues.filter((i) => !i.isDemoSeed).slice(0, 45).map((i) => i.id);
    if (candidateIds.length === 0) return;

    void fetchUserFollowedIssueIds(firebaseUser.uid, candidateIds).then((ids) => {
      setFollowedIds(new Set(ids));
    });

    void Promise.all(
      candidateIds.map(async (issueId) => ({
        issueId,
        supported: await checkUserSupportedIssue(issueId, firebaseUser.uid),
      }))
    ).then((items) => {
      setSupportedIds(new Set(items.filter((i) => i.supported).map((i) => i.issueId)));
    });
  }, [firebaseUser, issues]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGeoNotice('Browser geolocation unavailable. Use State / City / PIN filter instead.');
      return;
    }
    setGeoNotice('Requesting device GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        setUserCoords(coords);
        setSortBy('distance');
        setGeoNotice(
          `Centered on your location (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}). Showing distance in km.`
        );
      },
      () => {
        setGeoNotice(
          'Location access denied. Select any State / UT or enter a 6-digit PIN code or city name below.'
        );
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const referenceCoords = useMemo(() => {
    if (userCoords) return userCoords;
    if (stateFilter !== 'all') {
      const matched = findStateUtByName(stateFilter);
      if (matched) return matched.center;
    }
    return null;
  }, [userCoords, stateFilter]);

  const filteredIssues = useMemo(() => {
    const q = cityOrPinFilter.trim().toLowerCase();

    const enriched = issues
      .map((issue) => {
        const distKm = referenceCoords
          ? haversineDistanceKm(
              referenceCoords.lat,
              referenceCoords.lng,
              issue.latitude,
              issue.longitude
            )
          : null;
        return { issue, distKm };
      })
      .filter(({ issue, distKm }) => {
        if (stateFilter !== 'all') {
          const hay = `${issue.stateUt ?? ''} ${issue.locationAddress}`.toLowerCase();
          if (!hay.includes(stateFilter.toLowerCase())) return false;
        }
        if (categoryFilter !== 'all' && issue.categoryId !== categoryFilter) {
          return false;
        }
        if (statusFilter !== 'all' && issue.status !== statusFilter) {
          return false;
        }
        if (q) {
          const hay = [
            issue.pinCode ?? '',
            issue.cityTown ?? '',
            issue.district ?? '',
            issue.areaWard,
            issue.locationAddress,
            issue.title,
            issue.complaintNumber,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (userCoords && radiusKm > 0 && distKm !== null && distKm > radiusKm) {
          return false;
        }
        return true;
      });

    enriched.sort((a, b) => {
      if (sortBy === 'distance' && a.distKm !== null && b.distKm !== null) {
        return a.distKm - b.distKm;
      }
      if (sortBy === 'support') {
        return b.issue.supportCount - a.issue.supportCount;
      }
      return Date.parse(b.issue.createdAt) - Date.parse(a.issue.createdAt);
    });

    return enriched;
  }, [
    issues,
    referenceCoords,
    stateFilter,
    categoryFilter,
    statusFilter,
    cityOrPinFilter,
    userCoords,
    radiusKm,
    sortBy,
  ]);

  const handleSupport = async (issue: CivicIssue) => {
    if (!firebaseUser) {
      pushToast({ title: 'Sign in required to support community issues', variant: 'info' });
      return;
    }
    if (issue.isDemoSeed) {
      pushToast({
        title: 'Demonstration sample',
        message: 'Endorsements are recorded on live citizen submissions.',
        variant: 'info',
      });
      return;
    }
    const isCurrentlySupported = supportedIds.has(issue.id);
    setBusySupportId(issue.id);
    try {
      const nextCount = await toggleIssueSupport({
        issueId: issue.id,
        uid: firebaseUser.uid,
        currentlySupported: isCurrentlySupported,
        currentCount: issue.supportCount,
      });
      setSupportedIds((prev) => {
        const next = new Set(prev);
        if (isCurrentlySupported) next.delete(issue.id);
        else next.add(issue.id);
        return next;
      });
      setIssues((prev) =>
        prev.map((i) => (i.id === issue.id ? { ...i, supportCount: nextCount } : i))
      );
      pushToast({
        title: isCurrentlySupported ? 'Support removed' : `Supported ${issue.complaintNumber}`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Could not update support',
        message: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setBusySupportId(null);
    }
  };

  const handleFollow = async (issue: CivicIssue) => {
    if (!firebaseUser) {
      pushToast({ title: 'Sign in required to follow issue updates', variant: 'info' });
      return;
    }
    if (issue.isDemoSeed) {
      pushToast({
        title: 'Demonstration sample',
        message: 'Status subscriptions apply to live Firestore complaints.',
        variant: 'info',
      });
      return;
    }
    const isFollowing = followedIds.has(issue.id);
    setBusyFollowId(issue.id);
    try {
      const nextFollowerCount = await toggleIssueFollow({
        issueId: issue.id,
        uid: firebaseUser.uid,
        currentlyFollowing: isFollowing,
        currentFollowerCount: issue.followerCount ?? 0,
      });
      setFollowedIds((prev) => {
        const next = new Set(prev);
        if (isFollowing) next.delete(issue.id);
        else next.add(issue.id);
        return next;
      });
      setIssues((prev) =>
        prev.map((i) => (i.id === issue.id ? { ...i, followerCount: nextFollowerCount } : i))
      );
      pushToast({
        title: isFollowing
          ? `Unfollowed ${issue.complaintNumber}`
          : `Following ${issue.complaintNumber} for updates`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Could not update subscription',
        message: err instanceof Error ? err.message : 'Verify email before following.',
        variant: 'error',
      });
    } finally {
      setBusyFollowId(null);
    }
  };

  return (
    <div className="ct-aurora-bg min-h-screen text-[var(--ct-ink)]">
      <Navbar />
      <main className="ct-animate-fade-in mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[var(--ct-accent)]">
              Ward &amp; PIN Discovery
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[var(--ct-ink)] sm:text-3xl">
              {language === 'hi'
                ? 'आसपास के नागरिक मुद्दे और सामुदायिक समर्थन'
                : 'Nearby Civic Issues & Community Support'}
            </h1>
            <p className="mt-1 text-sm text-[var(--ct-muted)]">
              {language === 'hi'
                ? 'अपने शहर, वार्ड या पिन कोड की शिकायतें देखें, समर्थन करें, या डुप्लिकेट रिपोर्ट से बचने के लिए अपडेट फॉलो करें।'
                : 'Discover public reports near your ward, PIN code, or city. Endorse existing issues to avoid duplicates or follow updates.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/map"
              className="ct-neu ct-btn-press inline-flex min-h-[38px] items-center rounded-xl px-3.5 py-2 text-xs font-semibold text-[var(--ct-ink)] hover:bg-[var(--ct-surface-subtle)]"
            >
              Open Live India Map
            </Link>
            <Link
              to="/report"
              className="ct-brand-gradient ct-btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm hover:brightness-110"
            >
              <span>Report New Issue</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          <DataSourceNotice source={source} compact />
          <EmergencyNotice compact />
        </div>

        {/* Discovery & Filter Toolbar */}
        <section className="mt-5 rounded-xl border border-[var(--ct-border)] bg-white p-4 sm:p-5 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
              <Filter className="h-3.5 w-3.5" />
              <span>Filter by GPS Radius, State / UT, Ward, or 6-Digit PIN</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleUseGps}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--color-selection-border)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ct-accent)] transition-colors hover:bg-[var(--color-selection-background)] dark:border-[var(--color-selection-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-[var(--color-selection-text)] dark:hover:bg-emerald-950/40"
              >
                <Compass className="h-3.5 w-3.5" />
                <span>{userCoords ? 'Refresh My GPS' : 'Locate Me via GPS'}</span>
              </button>
              {userCoords && (
                <select
                  aria-label="GPS search radius"
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(Number(e.target.value))}
                  className="h-[34px] rounded-lg border border-slate-200 bg-[var(--ct-canvas)] px-2.5 text-xs font-medium text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-100"
                >
                  <option value={2}>Within 2 km</option>
                  <option value={5}>Within 5 km</option>
                  <option value={10}>Within 10 km</option>
                  <option value={25}>Within 25 km</option>
                  <option value={0}>All India</option>
                </select>
              )}
            </div>
          </div>

          {geoNotice && (
            <p className="mt-2 text-xs text-[#0369A1] dark:text-sky-400">{geoNotice}</p>
          )}

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B] dark:text-slate-400" />
              <input
                type="text"
                value={cityOrPinFilter}
                onChange={(e) => setCityOrPinFilter(e.target.value)}
                placeholder="City, Ward, or 6-digit PIN..."
                className="h-10 w-full rounded-lg border border-slate-200 bg-[var(--ct-canvas)] pl-8 pr-3 text-xs text-[#0F172A] focus:border-[var(--ct-accent)] focus:bg-white focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-100 dark:focus:border-[var(--ct-accent)] dark:focus:bg-[#16211E]"
              />
            </div>

            <select
              aria-label="Filter by State or UT"
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-[var(--ct-canvas)] px-3 text-xs font-medium text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-100"
            >
              <option value="all">All States &amp; UTs</option>
              {INDIA_STATES_AND_UTS.map((s) => (
                <option key={s.code} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-[var(--ct-canvas)] px-3 text-xs font-medium text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-100"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {translateCategoryName(cat.id, cat.name)}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-[var(--ct-canvas)] px-3 text-xs font-medium text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-100"
            >
              <option value="all">All Statuses</option>
              {ISSUE_STATUS_PIPELINE.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort nearby issues"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-10 rounded-lg border border-slate-200 bg-[var(--ct-canvas)] px-3 text-xs font-medium text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-100"
            >
              <option value="newest">Newest First</option>
              <option value="support">Most Supported</option>
              <option value="distance" disabled={!referenceCoords}>
                {referenceCoords ? 'Nearest First (km)' : 'Nearest (Enable GPS/State)'}
              </option>
            </select>
          </div>
        </section>

        {/* Synchronized Nearby Map */}
        {showNearbyMap && (
          <section className="mt-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#475569] dark:text-slate-400">
                Interactive Nearby Map ({filteredIssues.length} matching issue{filteredIssues.length === 1 ? '' : 's'})
              </span>
              <button
                type="button"
                onClick={() => setShowNearbyMap(false)}
                className="text-xs font-medium text-[var(--ct-accent)] hover:underline dark:text-[var(--ct-accent)]"
              >
                Hide Map
              </button>
            </div>
            <CivicMap
              issues={filteredIssues.map((entry) => entry.issue)}
              selectedIssueId={selectedIssueId}
              onSelectIssue={(issue) => setSelectedIssueId(issue.id)}
              userLocation={userCoords}
              radiusKm={userCoords ? radiusKm : null}
              loading={loading}
              emptyMessage="No nearby issues match your current filters."
              heightClass="h-[380px] lg:h-[480px]"
            />
          </section>
        )}
        {!showNearbyMap && (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setShowNearbyMap(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-100"
            >
              <MapPin className="h-3.5 w-3.5 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
              <span>Show Nearby Map</span>
            </button>
          </div>
        )}

        {/* Results */}
        <section className="mt-6">
          {loading ? (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]"
                />
              ))}
            </div>
          ) : filteredIssues.length === 0 ? (
            <EmptyState
              icon={MapPin}
              title="No civic issues match those filters"
              description="Broaden your GPS radius or clear State/PIN filters to inspect reported neighbourhood issues."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setStateFilter('all');
                    setCityOrPinFilter('');
                    setCategoryFilter('all');
                    setStatusFilter('all');
                    setUserCoords(null);
                    setRadiusKm(25);
                    setGeoNotice('');
                  }}
                  className="rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white dark:bg-[var(--ct-brand)]"
                >
                  Reset Filters
                </button>
              }
            />
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredIssues.map(({ issue, distKm }) => {
                const isSupported = supportedIds.has(issue.id);
                const isFollowing = followedIds.has(issue.id);

                return (
                  <article
                    key={issue.id}
                    onClick={() => setSelectedIssueId(issue.id)}
                    className={`group flex flex-col justify-between rounded-xl border bg-white p-5 transition-colors dark:bg-[var(--ct-surface)] ${
                      selectedIssueId === issue.id
                        ? 'border-[var(--color-selection-border)] ring-2 ring-[#14532D]/20 dark:border-[var(--color-selection-border)] dark:ring-emerald-500/20'
                        : 'border-[var(--ct-border)] hover:border-slate-300 dark:border-[var(--ct-border)] dark:hover:border-emerald-800/70'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-[#64748B] dark:text-slate-400">
                          {issue.complaintNumber}
                        </span>
                        <StatusBadge status={issue.status} />
                      </div>

                      {issue.imageUrls?.[0] && (
                        <div className="mt-3 overflow-hidden rounded-lg border border-slate-100 bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)]">
                          <img
                            src={issue.imageUrls[0]}
                            alt={issue.title}
                            className="h-36 w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                          />
                        </div>
                      )}

                      <Link
                        to={`/issues/${issue.id}`}
                        className="mt-3 block font-display text-base font-semibold leading-snug text-[#0F172A] transition-colors group-hover:text-[var(--ct-accent)] dark:text-slate-100 dark:group-hover:text-emerald-400"
                      >
                        {issue.title}
                      </Link>

                      <p className="mt-1 text-xs font-medium text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                        {translateCategoryName(issue.categoryId, issue.categoryName)}
                        {issue.subcategory ? ` · ${issue.subcategory}` : ''}
                      </p>

                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#475569] dark:text-slate-400">
                        {issue.description}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-[#64748B] dark:border-[var(--ct-border)] dark:text-slate-400">
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                          <span className="truncate">
                            {issue.cityTown || issue.areaWard}
                            {issue.pinCode ? ` · PIN ${issue.pinCode}` : ''}
                          </span>
                        </span>
                        {distKm !== null && (
                          <span className="font-mono text-[11px] font-semibold tabular-nums text-[#0F172A] dark:text-slate-200">
                            {distKm < 1 ? `${Math.round(distKm * 1000)} m` : `${distKm} km`}
                          </span>
                        )}
                      </div>

                      <div className="mt-2 flex items-center justify-between text-[11px] text-[#64748B] dark:text-slate-400">
                        <PriorityIndicator priority={issue.priority} />
                        <span className="font-mono tabular-nums">
                          {formatIstDate(issue.createdAt)}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-[var(--ct-border)]">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busySupportId === issue.id}
                          onClick={() => handleSupport(issue)}
                          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                            isSupported
                              ? 'border-[var(--color-selection-border)] bg-[var(--ct-brand)] text-white dark:border-[var(--color-selection-border)] dark:bg-[var(--ct-brand)]'
                              : 'border-slate-200 bg-white text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100 dark:hover:bg-[var(--ct-surface-subtle)]'
                          }`}
                        >
                          <ThumbsUp className="h-3.5 w-3.5" />
                          <span className="font-mono tabular-nums">{issue.supportCount}</span>
                        </button>

                        <button
                          type="button"
                          disabled={busyFollowId === issue.id}
                          onClick={() => handleFollow(issue)}
                          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                            isFollowing
                              ? 'border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-500 dark:bg-sky-950/50 dark:text-sky-300'
                              : 'border-slate-200 bg-white text-[#475569] hover:bg-slate-50 hover:text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-300 dark:hover:bg-[var(--ct-surface-subtle)] dark:hover:text-slate-100'
                          }`}
                        >
                          {isFollowing ? (
                            <BellRing className="h-3.5 w-3.5" />
                          ) : (
                            <Bell className="h-3.5 w-3.5" />
                          )}
                          <span>{isFollowing ? 'Following' : 'Follow'}</span>
                        </button>
                      </div>

                      <Link
                        to={`/issues/${issue.id}`}
                        className="text-xs font-semibold text-[var(--ct-accent)] hover:underline dark:text-[var(--ct-accent)]"
                      >
                        Track Progress →
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
