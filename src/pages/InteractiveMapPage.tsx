import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  Compass,
  Flame,
  Layers,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { CivicMap } from '../components/CivicMap';
import { IssueCard } from '../components/IssueCard';
import { DataSourceNotice, PriorityIndicator, StatusBadge } from '../components/StatusAndPriority';
import { EmptyState } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  fetchAnalyticsTrends,
  fetchMapAreaSummaries,
  fetchMapIssues,
  geocodeAddress,
} from '../services/apiClient';
import { fetchCategories } from '../services/civicService';
import { DEFAULT_CATEGORIES, ISSUE_PRIORITIES, ISSUE_STATUS_PIPELINE } from '../utils/civicLogic';
import { INDIA_DEFAULT_CENTER, INDIA_STATES_AND_UTS, findStateUtByName } from '../utils/indiaGeo';
import { formatIstDate } from '../utils/indiaFormat';
import type { GeoBounds, HeatmapPoint } from '../utils/geoLogic';
import type {
  AreaSummaryStat,
  CivicIssue,
  GeocodeSuggestion,
  IssueCategory,
  RecurringHotspotTrend,
} from '../types/civic';

export default function InteractiveMapPage() {
  const [searchParams] = useSearchParams();
  const { profile } = useAuth();
  const { t, translateCategoryName } = useLanguage();
  const isAuthorityOrAdmin = profile?.role === 'authority' || profile?.role === 'admin';

  const initialCategory = searchParams.get('category') || 'all';
  const initialMode =
    searchParams.get('mode') === 'authority' && isAuthorityOrAdmin ? 'authority' : 'public';

  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [heatmapPoints, setHeatmapPoints] = useState<HeatmapPoint[]>([]);
  const [areaSummaries, setAreaSummaries] = useState<AreaSummaryStat[]>([]);
  const [recurringHotspots, setRecurringHotspots] = useState<RecurringHotspotTrend[]>([]);
  const [hotspotMethodNote, setHotspotMethodNote] = useState('');
  const [reportingBiasNotice, setReportingBiasNotice] = useState('');
  const [categories, setCategories] = useState<IssueCategory[]>(DEFAULT_CATEGORIES);
  const [source, setSource] = useState<'firestore' | 'demonstration'>('demonstration');
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [isFullscreenMap, setIsFullscreenMap] = useState(false);
  const [mapMode, setMapMode] = useState<'public' | 'authority'>(initialMode);
  const [markerMode, setMarkerMode] = useState<'status' | 'category'>('status');
  const [enableClustering, setEnableClustering] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [areaFilter, setAreaFilter] = useState('all');

  // Location search & GPS
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeSuggestions, setPlaceSuggestions] = useState<GeocodeSuggestion[]>([]);
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);

  const [userLocation, setUserLocation] = useState<{
    lat: number;
    lng: number;
    accuracyMeters?: number;
  } | null>(null);
  const [geoStatusMessage, setGeoStatusMessage] = useState<string | null>(null);
  const [radiusKm, setRadiusKm] = useState<number>(0);
  const [flyToTarget, setFlyToTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
  } | null>(null);
  const [viewportBounds, setViewportBounds] = useState<GeoBounds | null>(null);
  const [restrictToViewport, setRestrictToViewport] = useState(false);

  const [selectedIssue, setSelectedIssue] = useState<CivicIssue | null>(null);

  useEffect(() => {
    fetchCategories().then(setCategories);
    fetchMapAreaSummaries()
      .then((res) => {
        setAreaSummaries(res.areas);
        setReportingBiasNotice(res.reportingBiasNotice);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchAnalyticsTrends(
      {
        categoryId: categoryFilter,
        status: statusFilter,
        priority: priorityFilter,
        areaWard: areaFilter,
        stateUt: stateFilter,
      },
      mapMode === 'authority' && isAuthorityOrAdmin
    )
      .then((res) => {
        setRecurringHotspots(res.hotspots);
        setHotspotMethodNote(res.methodologyNote);
      })
      .catch(() => {
        setRecurringHotspots([]);
      });
  }, [categoryFilter, statusFilter, priorityFilter, areaFilter, stateFilter, mapMode, isAuthorityOrAdmin]);

  const loadMapIssues = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchMapIssues({
        mode: mapMode === 'authority' && isAuthorityOrAdmin ? 'authority' : 'public',
        category: categoryFilter,
        status: statusFilter,
        priority: priorityFilter,
        area: areaFilter,
        stateUt: stateFilter,
        search,
        lat: radiusKm > 0 && userLocation ? userLocation.lat : undefined,
        lng: radiusKm > 0 && userLocation ? userLocation.lng : undefined,
        radiusKm: radiusKm > 0 && userLocation ? radiusKm : undefined,
        bounds: restrictToViewport && viewportBounds ? viewportBounds : undefined,
        limit: 150,
      });

      const normalized: CivicIssue[] = res.issues.map((item) => ({
        ...item,
        citizenId: item.citizenId ?? '',
        citizenName: item.citizenName ?? 'Civic Reporter',
        imageUrls: item.imageUrls?.length
          ? item.imageUrls
          : item.thumbnailUrl
          ? [item.thumbnailUrl]
          : [],
      }));

      setIssues(normalized);
      setHeatmapPoints(res.heatmap);
      setSource(res.source);
      setSelectedIssue((prev) =>
        prev && normalized.some((i) => i.id === prev.id) ? prev : normalized[0] ?? null
      );
    } catch {
      // Preserve current issues on transient error
    } finally {
      setLoading(false);
    }
  }, [
    mapMode,
    isAuthorityOrAdmin,
    categoryFilter,
    statusFilter,
    priorityFilter,
    areaFilter,
    stateFilter,
    search,
    radiusKm,
    userLocation,
    restrictToViewport,
    viewportBounds,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadMapIssues();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadMapIssues]);

  const handlePlaceSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (placeQuery.trim().length < 3) {
      setGeocodeError('Enter at least 3 characters (locality, landmark, PIN, or Indian city).');
      return;
    }
    setGeocoding(true);
    setGeocodeError(null);
    try {
      const results = await geocodeAddress(placeQuery, 5);
      setPlaceSuggestions(results);
      if (results.length === 0) {
        setGeocodeError('No matching addresses found. Try a broader locality, city, or PIN.');
      }
    } catch (err) {
      setGeocodeError(err instanceof Error ? err.message : 'Location search unavailable.');
    } finally {
      setGeocoding(false);
    }
  };

  const handleSelectSuggestion = (s: GeocodeSuggestion) => {
    setFlyToTarget({ lat: s.latitude, lng: s.longitude, zoom: 14 });
    setUserLocation({ lat: s.latitude, lng: s.longitude });
    if (radiusKm === 0) setRadiusKm(5);
    setPlaceSuggestions([]);
    setPlaceQuery(s.shortLabel);
    setGeoStatusMessage(`Centered near "${s.shortLabel}" (5 km radius).`);
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGeoStatusMessage('Geolocation is not supported by this browser.');
      return;
    }
    setGeoStatusMessage('Requesting one-time location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setUserLocation({
          lat,
          lng,
          accuracyMeters: pos.coords.accuracy,
        });
        setFlyToTarget({ lat, lng, zoom: 14 });
        if (radiusKm === 0) setRadiusKm(5);
        setGeoStatusMessage(
          `Located at ${lat.toFixed(4)}, ${lng.toFixed(4)} (filtering within ${radiusKm || 5} km).`
        );
      },
      () => {
        setGeoStatusMessage(
          'Location access denied or unavailable. Search a city/PIN or filter by State/UT below.'
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  };

  const resetAllFilters = () => {
    setSearch('');
    setStateFilter('all');
    setCategoryFilter('all');
    setStatusFilter('all');
    setPriorityFilter('all');
    setAreaFilter('all');
    setRadiusKm(0);
    setRestrictToViewport(false);
    setGeoStatusMessage(null);
    setFlyToTarget({
      lat: INDIA_DEFAULT_CENTER[0],
      lng: INDIA_DEFAULT_CENTER[1],
      zoom: 5,
    });
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (stateFilter !== 'all') count++;
    if (categoryFilter !== 'all') count++;
    if (statusFilter !== 'all') count++;
    if (priorityFilter !== 'all') count++;
    if (areaFilter !== 'all') count++;
    if (radiusKm > 0 && userLocation) count++;
    if (restrictToViewport) count++;
    return count;
  }, [
    stateFilter,
    categoryFilter,
    statusFilter,
    priorityFilter,
    areaFilter,
    radiusKm,
    userLocation,
    restrictToViewport,
  ]);

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header & Mode Controls */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#111827] sm:text-3xl">
              {t.mapPageTitle}
            </h1>
            <p className="mt-1 text-sm text-[#64748B]">{t.mapPageSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAuthorityOrAdmin && (
              <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
                <button
                  type="button"
                  onClick={() => setMapMode('public')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    mapMode === 'public'
                      ? 'bg-[#14532D] text-white'
                      : 'text-[#64748B] hover:text-[#111827]'
                  }`}
                >
                  Public Mode
                </button>
                <button
                  type="button"
                  onClick={() => setMapMode('authority')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    mapMode === 'authority'
                      ? 'bg-[#14532D] text-white'
                      : 'text-[#64748B] hover:text-[#111827]'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Authority Mode
                </button>
              </div>
            )}

            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'map'
                    ? 'bg-[#14532D] text-white'
                    : 'text-[#64748B] hover:text-[#111827]'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                <span>{t.mapViewMap}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[#14532D] text-white'
                    : 'text-[#64748B] hover:text-[#111827]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>{t.mapViewList}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Notices & Filter Controls */}
        <div className="mt-5 space-y-3">
          <DataSourceNotice source={source} compact />

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <form onSubmit={handlePlaceSearch} className="relative flex flex-1 gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    type="text"
                    value={placeQuery}
                    onChange={(e) => setPlaceQuery(e.target.value)}
                    placeholder={t.mapSearchPlaceholder}
                    aria-label="Search Indian geographic location"
                    className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#111827] focus:border-[#14532D] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={geocoding}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#14532D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-60"
                >
                  {geocoding && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Find Place</span>
                </button>

                {placeSuggestions.length > 0 && (
                  <ul className="absolute left-0 right-0 top-full z-[500] mt-1 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white shadow-lg">
                    {placeSuggestions.map((s, idx) => (
                      <li key={`${s.latitude}-${s.longitude}-${idx}`}>
                        <button
                          type="button"
                          onClick={() => handleSelectSuggestion(s)}
                          className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-slate-50"
                        >
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#14532D]" />
                          <div>
                            <p className="font-semibold text-[#111827]">{s.shortLabel}</p>
                            <p className="line-clamp-1 text-[11px] text-[#64748B]">
                              {s.displayName}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </form>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleLocateMe}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-slate-50"
                >
                  <Compass className="h-3.5 w-3.5 text-[#0284C7]" />
                  <span>Locate Me</span>
                </button>

                <select
                  aria-label="Radius filter"
                  value={radiusKm}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setRadiusKm(val);
                    if (val > 0 && !userLocation) {
                      setUserLocation({
                        lat: INDIA_DEFAULT_CENTER[0],
                        lng: INDIA_DEFAULT_CENTER[1],
                      });
                      setGeoStatusMessage(
                        `Filtering within ${val} km of map center (click Locate Me for your GPS).`
                      );
                    }
                  }}
                  className="min-h-[38px] rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111827]"
                >
                  <option value={0}>Any Distance</option>
                  <option value={2}>Within 2 km</option>
                  <option value={5}>Within 5 km</option>
                  <option value={10}>Within 10 km</option>
                  <option value={25}>Within 25 km</option>
                </select>

                <button
                  type="button"
                  onClick={() => setEnableClustering((v) => !v)}
                  aria-pressed={enableClustering}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    enableClustering
                      ? 'border-[#14532D] bg-emerald-50 text-[#14532D]'
                      : 'border-slate-200 bg-white text-[#64748B]'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Clusters</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowHeatmap((v) => !v)}
                  aria-pressed={showHeatmap}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    showHeatmap
                      ? 'border-amber-600 bg-amber-50 text-amber-800'
                      : 'border-slate-200 bg-white text-[#64748B]'
                  }`}
                >
                  <Flame className="h-3.5 w-3.5" />
                  <span>{t.mapHeatmapToggle}</span>
                </button>
              </div>
            </div>

            {(geocodeError || geoStatusMessage) && (
              <p
                className={`mt-2 text-xs ${
                  geocodeError ? 'text-[#DC2626]' : 'text-[#0369A1]'
                }`}
              >
                {geocodeError || geoStatusMessage}
              </p>
            )}

            {/* Attribute Filters */}
            <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-7">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ID, PIN, ward or title..."
                aria-label="Filter complaints by ID, PIN, ward or keyword"
                className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#111827] focus:border-[#14532D] focus:bg-white focus:outline-none"
              />

              <select
                aria-label={t.mapFilterState}
                value={stateFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setStateFilter(next);
                  const stObj = findStateUtByName(next);
                  if (stObj) {
                    setFlyToTarget({ ...stObj.center, zoom: stObj.zoom });
                  }
                }}
                className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111827]"
              >
                <option value="all">All States / UTs</option>
                {INDIA_STATES_AND_UTS.map((s) => (
                  <option key={s.code} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>

              <select
                aria-label={t.mapFilterCategory}
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111827]"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {translateCategoryName(cat.id, cat.name)}
                  </option>
                ))}
              </select>

              <select
                aria-label={t.mapFilterStatus}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111827]"
              >
                <option value="all">All Statuses</option>
                {ISSUE_STATUS_PIPELINE.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <select
                aria-label={t.mapFilterPriority}
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111827]"
              >
                <option value="all">All Priorities</option>
                {ISSUE_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>

              <select
                aria-label="Marker color coding"
                value={markerMode}
                onChange={(e) => setMarkerMode(e.target.value as 'status' | 'category')}
                className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111827]"
              >
                <option value="status">Color by Status</option>
                <option value="category">Color by Category</option>
              </select>

              <div className="flex items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[#64748B]">
                  <input
                    type="checkbox"
                    checked={restrictToViewport}
                    onChange={(e) => setRestrictToViewport(e.target.checked)}
                    className="rounded border-slate-300 text-[#14532D] focus:ring-[#14532D]"
                  />
                  <span>Visible bounds</span>
                </label>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="text-xs font-semibold text-[#14532D] hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Map or List Content */}
        {loading && issues.length === 0 ? (
          <div className="mt-6 h-[500px] animate-pulse rounded-xl border border-slate-200 bg-white" />
        ) : issues.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              icon={MapPin}
              title="No matching civic issues in this view"
              description="Adjust your State/UT, PIN, category, status, priority, or radius filters."
              action={
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white"
                >
                  Reset All Filters
                </button>
              }
            />
          </div>
        ) : viewMode === 'map' ? (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div
              className={`min-w-0 ${
                isFullscreenMap ? 'lg:col-span-12' : 'lg:col-span-8'
              }`}
            >
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsFullscreenMap((v) => !v)}
                  className="absolute right-3 top-3 z-[450] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-[#111827] shadow-sm hover:bg-white"
                >
                  {isFullscreenMap ? (
                    <>
                      <Minimize2 className="h-3.5 w-3.5" />
                      <span>Show Inspector</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span>Expand Map</span>
                    </>
                  )}
                </button>

                <CivicMap
                  issues={issues}
                  selectedIssueId={selectedIssue?.id}
                  onSelectIssue={setSelectedIssue}
                  markerColorMode={markerMode}
                  enableClustering={enableClustering}
                  showHeatmap={showHeatmap}
                  heatmapPoints={heatmapPoints}
                  userLocation={userLocation}
                  radiusKm={radiusKm > 0 ? radiusKm : null}
                  flyToTarget={flyToTarget}
                  authorityMode={mapMode === 'authority'}
                  onViewportChange={(bounds) => {
                    if (restrictToViewport) setViewportBounds(bounds);
                  }}
                  heightClass={isFullscreenMap ? 'h-[72vh] min-h-[520px]' : 'h-[540px]'}
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs text-[#64748B]">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" /> Critical / Reopened
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#0284C7]" /> In Progress / GPS
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" /> Resolved
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#14532D]" /> Verified / Cluster
                  </span>
                </div>
                <span className="font-mono tabular-nums text-[#111827]">
                  {issues.length} issue{issues.length === 1 ? '' : 's'} plotted
                </span>
              </div>
            </div>

            {!isFullscreenMap && (
              <aside className="flex min-w-0 flex-col gap-4 lg:col-span-4">
                {selectedIssue ? (
                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#64748B]">
                        {selectedIssue.complaintNumber}
                      </span>
                      <StatusBadge status={selectedIssue.status} />
                    </div>

                    {selectedIssue.imageUrls?.[0] && (
                      <img
                        src={selectedIssue.imageUrls[0]}
                        alt={selectedIssue.title}
                        className="mt-3 h-36 w-full rounded-lg border border-slate-100 object-cover"
                      />
                    )}

                    <h2 className="mt-3 font-display text-lg font-semibold text-[#111827]">
                      {selectedIssue.title}
                    </h2>
                    <p className="mt-1 text-xs text-[#64748B]">
                      {translateCategoryName(selectedIssue.categoryId, selectedIssue.categoryName)}{' '}
                      · {selectedIssue.cityTown || selectedIssue.areaWard}
                    </p>
                    <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[#64748B]">
                      {selectedIssue.description}
                    </p>

                    <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-[#64748B]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate">{selectedIssue.locationAddress}</span>
                        <PriorityIndicator priority={selectedIssue.priority} />
                      </div>
                      <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                        <span>Submitted {formatIstDate(selectedIssue.createdAt)}</span>
                        <span>{selectedIssue.supportCount} supporters</span>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-col gap-2">
                      <Link
                        to={`/issues/${selectedIssue.id}`}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#166534]"
                      >
                        <span>View Details</span>
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                      {mapMode === 'authority' && isAuthorityOrAdmin && (
                        <Link
                          to="/authority/issues"
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#111827] hover:bg-slate-50"
                        >
                          Open Authority Dispatch Queue
                        </Link>
                      )}
                    </div>
                  </div>
                ) : null}

                <div className="max-h-[290px] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white">
                  {issues.map((issue) => (
                    <button
                      key={issue.id}
                      type="button"
                      onClick={() => {
                        setSelectedIssue(issue);
                        setFlyToTarget({ lat: issue.latitude, lng: issue.longitude, zoom: 15 });
                      }}
                      className={`flex w-full flex-col items-start gap-1 px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                        selectedIssue?.id === issue.id ? 'bg-emerald-50/60' : ''
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="font-mono text-xs text-[#64748B]">
                          {issue.complaintNumber}
                        </span>
                        <span className="text-xs font-medium text-[#14532D]">{issue.status}</span>
                      </div>
                      <span className="line-clamp-1 text-sm font-medium text-[#111827]">
                        {issue.title}
                      </span>
                    </button>
                  ))}
                </div>
              </aside>
            )}
          </div>
        ) : (
          <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {issues.map((issue) => (
              <IssueCard key={issue.id} issue={issue} />
            ))}
          </div>
        )}

        {/* Privacy Notice on Public Maps */}
        <p className="mt-6 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-[#64748B]">
          <strong className="text-[#111827]">{t.dpdpNoticeTitle}:</strong> {t.dpdpNoticeBody}
        </p>

        {/* Area-Wise Civic Insights */}
        {areaSummaries.length > 0 && (
          <section className="mt-6 rounded-xl border border-[#E2E8F0] bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#111827]">
                  Ward &amp; City Civic Density Insights
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Click any ward card to filter and center the map on that locality.
                </p>
              </div>
              {areaFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setAreaFilter('all')}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-slate-50"
                >
                  Show All Wards
                </button>
              )}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {areaSummaries.map((area) => (
                <button
                  key={area.areaWard}
                  type="button"
                  onClick={() => {
                    setAreaFilter(area.areaWard);
                    setFlyToTarget({
                      lat: area.centerLatitude,
                      lng: area.centerLongitude,
                      zoom: 14,
                    });
                    setViewMode('map');
                  }}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    areaFilter === area.areaWard
                      ? 'border-[#14532D] bg-emerald-50/50'
                      : 'border-slate-200 bg-[#F8FAFC] hover:bg-white'
                  }`}
                >
                  <p className="truncate text-sm font-semibold text-[#111827]">{area.areaWard}</p>
                  <div className="mt-2 flex items-baseline justify-between font-mono text-xs tabular-nums">
                    <span className="text-[#111827]">{area.total} reports</span>
                    <span className="text-[#14532D]">{area.resolutionRatePercent}% resolved</span>
                  </div>
                  <p className="mt-1.5 truncate text-[11px] text-[#64748B]">
                    Top category: {area.topCategory}
                  </p>
                  {(area.criticalOrHigh > 0 || area.overdue > 0) && (
                    <p className="mt-1 text-[11px] font-medium text-amber-700">
                      {area.criticalOrHigh} high/critical · {area.overdue} overdue
                    </p>
                  )}
                </button>
              ))}
            </div>

            {reportingBiasNotice && (
              <p className="mt-4 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#64748B]">
                {reportingBiasNotice}
              </p>
            )}
          </section>
        )}

        {/* Recurring Civic Hotspots */}
        {recurringHotspots.length > 0 && (
          <section className="mt-6 rounded-xl border border-amber-200 bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Flame className="h-4 w-4 text-amber-600" />
                  <h2 className="font-display text-lg font-semibold text-[#111827]">
                    Recurring Civic Hotspots ({recurringHotspots.length})
                  </h2>
                </div>
                <p className="mt-1 text-xs text-[#64748B]">
                  {hotspotMethodNote ||
                    'Detects repeated infrastructure defects by ward & category over time.'}
                </p>
              </div>
              <Link
                to="/analytics"
                className="text-xs font-semibold text-[#14532D] hover:underline"
              >
                Open Full Analytics →
              </Link>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {recurringHotspots.slice(0, 6).map((spot) => (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => {
                    setAreaFilter(spot.areaWard);
                    setCategoryFilter(spot.categoryId);
                    setFlyToTarget({
                      lat: spot.centerLatitude,
                      lng: spot.centerLongitude,
                      zoom: 15,
                    });
                    setViewMode('map');
                  }}
                  className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 text-left transition-colors hover:bg-amber-50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#111827]">{spot.areaWard}</span>
                    <span className="font-mono text-[11px] font-semibold text-amber-900">
                      {spot.incidentCount} incidents
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-[#14532D]">{spot.categoryName}</p>
                  <p className="mt-1.5 line-clamp-2 text-[11px] text-[#64748B]">
                    {spot.observation}
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
