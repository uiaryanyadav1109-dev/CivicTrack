import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  Camera,
  Compass,
  Download,
  ExternalLink,
  Flame,
  Focus,
  Layers,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  Maximize2,
  Minimize2,
  Moon,
  Mountain,
  Navigation,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Satellite,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { CivicMap, type PhotoEvidencePin } from '../components/CivicMap';
import { IssueCard } from '../components/IssueCard';
import { DataSourceNotice, PriorityIndicator, StatusBadge } from '../components/StatusAndPriority';
import { EmptyState } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  fetchAnalyticsTrends,
  fetchMapAreaSummaries,
  fetchMapIssues,
  fetchMapPhotoEvidence,
  geocodeAddress,
} from '../services/apiClient';
import { fetchCategories } from '../services/civicService';
import { DEFAULT_CATEGORIES, ISSUE_PRIORITIES, ISSUE_STATUS_PIPELINE } from '../utils/civicLogic';
import { INDIA_DEFAULT_CENTER, INDIA_STATES_AND_UTS, findStateUtByName } from '../utils/indiaGeo';
import { formatIstDate } from '../utils/indiaFormat';
import {
  BASEMAP_PRESETS,
  MAP_STYLE_SELECTOR_IDS,
  buildExternalDirectionsUrl,
  buildNearestNeighborRoute,
  readSavedBasemap,
  saveBasemapPreference,
  type BasemapId,
  type GeoBounds,
  type HeatmapPoint,
  type SelectableMapStyle,
} from '../utils/geoLogic';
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
  const initialSearch = searchParams.get('q') || '';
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
  const [showFilterRail, setShowFilterRail] = useState(true);
  const [isFullscreenMap, setIsFullscreenMap] = useState(false);
  const [mapMode, setMapMode] = useState<'public' | 'authority'>(initialMode);
  const [markerMode, setMarkerMode] = useState<'status' | 'category'>('status');
  const [basemap, setBasemap] = useState<BasemapId | 'auto'>(() => readSavedBasemap());

  const handleSelectBasemap = useCallback((nextStyle: BasemapId | 'auto') => {
    setBasemap(nextStyle);
    saveBasemapPreference(nextStyle);
  }, []);
  const [enableClustering, setEnableClustering] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showPhotoEvidence, setShowPhotoEvidence] = useState(false);
  const [photoEvidencePoints, setPhotoEvidencePoints] = useState<PhotoEvidencePin[]>([]);
  const [showFieldRoute, setShowFieldRoute] = useState(false);
  const [fitTrigger, setFitTrigger] = useState(0);

  // Filters
  const [search, setSearch] = useState(initialSearch);
  const [stateFilter, setStateFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [areaFilter, setAreaFilter] = useState('all');
  const [openOnly, setOpenOnly] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [escalatedOnly, setEscalatedOnly] = useState(false);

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
    const qParam = searchParams.get('q');
    if (qParam !== null) setSearch(qParam);
    const catParam = searchParams.get('category');
    if (catParam !== null) setCategoryFilter(catParam || 'all');
  }, [searchParams]);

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

  useEffect(() => {
    if (mapMode !== 'authority' || !isAuthorityOrAdmin || !showPhotoEvidence) {
      setPhotoEvidencePoints([]);
      return;
    }
    fetchMapPhotoEvidence()
      .then((res) => setPhotoEvidencePoints(res.points))
      .catch(() => setPhotoEvidencePoints([]));
  }, [mapMode, isAuthorityOrAdmin, showPhotoEvidence]);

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
        openOnly,
        overdueOnly,
        escalatedOnly,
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
    openOnly,
    overdueOnly,
    escalatedOnly,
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

  const routePlan = useMemo(() => {
    if (!showFieldRoute || mapMode !== 'authority' || !isAuthorityOrAdmin) {
      return { stops: [], totalDistanceKm: 0 };
    }
    return buildNearestNeighborRoute(
      issues,
      userLocation ? { latitude: userLocation.lat, longitude: userLocation.lng } : undefined,
      8
    );
  }, [showFieldRoute, mapMode, isAuthorityOrAdmin, issues, userLocation]);

  const routeDirectionsUrl = useMemo(
    () => buildExternalDirectionsUrl(routePlan.stops),
    [routePlan.stops]
  );

  const handleDownloadGeoJson = async () => {
    try {
      const res = await fetchMapIssues({
        mode: mapMode === 'authority' && isAuthorityOrAdmin ? 'authority' : 'public',
        category: categoryFilter,
        status: statusFilter,
        priority: priorityFilter,
        area: areaFilter,
        stateUt: stateFilter,
        search,
        openOnly,
        overdueOnly,
        escalatedOnly,
        format: 'geojson',
        limit: 200,
      });
      if (!res.geojson) return;
      const blob = new Blob([JSON.stringify(res.geojson, null, 2)], {
        type: 'application/geo+json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `civictrack-india-issues.geojson`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      // Ignore transient download issue
    }
  };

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
          `Located at ${lat.toFixed(4)}, ${lng.toFixed(4)} (±${Math.round(pos.coords.accuracy)} m, filtering within ${radiusKm || 5} km).`
        );
      },
      () => {
        setGeoStatusMessage(
          'Location access denied or unavailable. Search a city/PIN or filter by State/UT.'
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
    setOpenOnly(false);
    setOverdueOnly(false);
    setEscalatedOnly(false);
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
    if (search.trim()) count++;
    if (stateFilter !== 'all') count++;
    if (categoryFilter !== 'all') count++;
    if (statusFilter !== 'all') count++;
    if (priorityFilter !== 'all') count++;
    if (areaFilter !== 'all') count++;
    if (openOnly) count++;
    if (overdueOnly) count++;
    if (escalatedOnly) count++;
    if (radiusKm > 0 && userLocation) count++;
    if (restrictToViewport) count++;
    return count;
  }, [
    search,
    stateFilter,
    categoryFilter,
    statusFilter,
    priorityFilter,
    areaFilter,
    openOnly,
    overdueOnly,
    escalatedOnly,
    radiusKm,
    userLocation,
    restrictToViewport,
  ]);

  const mapColSpanClass = useMemo(() => {
    if (isFullscreenMap) return 'lg:col-span-12';
    if (!showFilterRail) return 'lg:col-span-8';
    return 'lg:col-span-6';
  }, [isFullscreenMap, showFilterRail]);

  return (
    <div className="ct-aurora-bg min-h-screen text-[var(--ct-ink)]">
      <Navbar />
      <main className="ct-animate-fade-in mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        {/* Compact GIS Portal Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[var(--ct-accent)]">
              Live Spatial Portal · India
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[var(--ct-ink)] sm:text-3xl">
              {t.mapPageTitle}
            </h1>
            <p className="mt-1 text-sm text-[var(--ct-muted)]">{t.mapPageSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAuthorityOrAdmin && (
              <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
                <button
                  type="button"
                  onClick={() => setMapMode('public')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    mapMode === 'public'
                      ? 'bg-[var(--ct-brand)] text-white dark:bg-[var(--ct-brand)]'
                      : 'text-[#475569] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  Public Mode
                </button>
                <button
                  type="button"
                  onClick={() => setMapMode('authority')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    mapMode === 'authority'
                      ? 'bg-[var(--ct-brand)] text-white dark:bg-[var(--ct-brand)]'
                      : 'text-[#475569] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Authority Mode
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowFilterRail((v) => !v)}
              aria-expanded={showFilterRail}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-100 dark:hover:bg-[var(--ct-surface-subtle)]"
            >
              {showFilterRail ? (
                <PanelLeftClose className="h-3.5 w-3.5 text-[#64748B]" />
              ) : (
                <PanelLeftOpen className="h-3.5 w-3.5 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
              )}
              <span>{showFilterRail ? 'Hide Filters' : `Filters${activeFilterCount ? ` (${activeFilterCount})` : ''}`}</span>
            </button>

            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'map'
                    ? 'bg-[var(--ct-brand)] text-white dark:bg-[var(--ct-brand)]'
                    : 'text-[#475569] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-100'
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
                    ? 'bg-[var(--ct-brand)] text-white dark:bg-[var(--ct-brand)]'
                    : 'text-[#475569] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span>{t.mapViewList}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Top GIS Search + Basemap Style Selector & Layer Controls */}
        <div className="mt-4 space-y-3">
          <DataSourceNotice source={source} compact />

          <div className="ct-paper rounded-2xl p-3.5">
            <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
              <form onSubmit={handlePlaceSearch} className="relative flex min-w-[240px] flex-1 gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-slate-400" />
                  <input
                    type="text"
                    value={placeQuery}
                    onChange={(e) => setPlaceQuery(e.target.value)}
                    placeholder={t.mapSearchPlaceholder}
                    aria-label="Search Indian geographic location"
                    className="h-[38px] w-full rounded-lg border border-slate-200 bg-[var(--ct-canvas)] pl-9 pr-3 text-xs text-[#0F172A] focus:border-[var(--ct-accent)] focus:bg-white focus:outline-none sm:text-sm dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-100 dark:focus:border-[var(--ct-accent)] dark:focus:bg-[#16211E]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={geocoding}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--ct-brand)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--ct-brand-strong)] disabled:opacity-60 dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
                >
                  {geocoding && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Find Place</span>
                </button>

                {placeSuggestions.length > 0 && (
                  <ul className="absolute left-0 right-0 top-full z-[500] mt-1 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white shadow-lg dark:divide-[var(--ct-border)] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
                    {placeSuggestions.map((s, idx) => (
                      <li key={`${s.latitude}-${s.longitude}-${idx}`}>
                        <button
                          type="button"
                          onClick={() => handleSelectSuggestion(s)}
                          className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)]"
                        >
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                          <div>
                            <p className="font-semibold text-[#0F172A] dark:text-slate-100">
                              {s.shortLabel}
                            </p>
                            <p className="line-clamp-1 text-[11px] text-[#64748B] dark:text-slate-400">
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
                {/* Multi-style Basemap Segmented Switcher */}
                <div
                  role="group"
                  aria-label="Basemap style selector"
                  className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-[var(--ct-canvas)] p-1 dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)]"
                >
                  <button
                    type="button"
                    onClick={() => handleSelectBasemap('auto')}
                    aria-pressed={basemap === 'auto'}
                    title="Automatic map style matching system theme"
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all duration-150 ${
                      basemap === 'auto'
                        ? 'bg-[var(--ct-brand)] text-white shadow-sm dark:bg-[var(--ct-brand)]'
                        : 'text-[#475569] hover:bg-white/70 hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-[var(--ct-surface-subtle)] dark:hover:text-slate-100'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Auto</span>
                  </button>
                  {MAP_STYLE_SELECTOR_IDS.map((styleId: SelectableMapStyle) => {
                    const preset = BASEMAP_PRESETS[styleId];
                    const isActive = basemap === styleId;
                    const StyleIcon =
                      styleId === 'street'
                        ? MapIcon
                        : styleId === 'light'
                        ? Sun
                        : styleId === 'dark'
                        ? Moon
                        : styleId === 'terrain'
                        ? Mountain
                        : styleId === 'satellite'
                        ? Satellite
                        : Layers;
                    return (
                      <button
                        key={styleId}
                        type="button"
                        onClick={() => handleSelectBasemap(styleId)}
                        aria-pressed={isActive}
                        title={`${preset.label} — ${preset.description}`}
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all duration-150 ${
                          isActive
                            ? 'bg-[var(--ct-brand)] text-white shadow-sm dark:bg-[var(--ct-brand)]'
                            : 'text-[#475569] hover:bg-white/70 hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-[var(--ct-surface-subtle)] dark:hover:text-slate-100'
                        }`}
                      >
                        <StyleIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{preset.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleLocateMe}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100 dark:hover:bg-[var(--ct-surface-subtle)]"
                >
                  <Compass className="h-3.5 w-3.5 text-[#0284C7] dark:text-sky-400" />
                  <span>Locate Me</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEnableClustering((v) => !v)}
                  aria-pressed={enableClustering}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    enableClustering
                      ? 'border-[var(--color-selection-border)] bg-[var(--color-selection-background)] text-[var(--ct-accent)] dark:border-[var(--color-selection-border)] dark:bg-[var(--color-selection-background)] dark:text-[var(--color-selection-text)]'
                      : 'border-slate-200 bg-white text-[#475569] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-400'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Clusters</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowHeatmap((v) => !v)}
                  aria-pressed={showHeatmap}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    showHeatmap
                      ? 'border-amber-600 bg-amber-50 text-amber-800 dark:border-amber-500 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'border-slate-200 bg-white text-[#475569] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-400'
                  }`}
                >
                  <Flame className="h-3.5 w-3.5" />
                  <span>{t.mapHeatmapToggle}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadGeoJson}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-200 dark:hover:bg-[var(--ct-surface-subtle)]"
                >
                  <Download className="h-3.5 w-3.5 text-[#64748B] dark:text-slate-400" />
                  <span>GeoJSON</span>
                </button>
              </div>
            </div>

            {(geocodeError || geoStatusMessage) && (
              <p
                className={`mt-2 text-xs ${
                  geocodeError
                    ? 'text-[#DC2626] dark:text-red-400'
                    : 'text-[#0369A1] dark:text-sky-400'
                }`}
              >
                {geocodeError || geoStatusMessage}
              </p>
            )}
          </div>
        </div>

        {/* Field Route Planner Summary Bar when active */}
        {showFieldRoute && mapMode === 'authority' && isAuthorityOrAdmin && routePlan.stops.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs dark:border-sky-900 dark:bg-sky-950/40">
            <div className="flex flex-wrap items-center gap-2 text-sky-950 dark:text-sky-100">
              <Navigation className="h-4 w-4 text-[#0284C7] dark:text-sky-400" />
              <span className="font-semibold">
                Nearest-Neighbor Field Route ({routePlan.stops.length} stops ·{' '}
                <span className="font-mono tabular-nums">{routePlan.totalDistanceKm} km</span>)
              </span>
              <span className="text-sky-800 dark:text-sky-300">
                Starting from {routePlan.stops[0].complaintNumber} ({routePlan.stops[0].areaWard})
              </span>
            </div>
            {routeDirectionsUrl && (
              <a
                href={routeDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] px-3 py-1.5 font-semibold text-white hover:bg-sky-700"
              >
                <span>Open Turn-by-Turn Route</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}

        {/* 3-Panel GIS Workspace */}
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Filter Rail */}
          {showFilterRail && !isFullscreenMap && (
            <aside
              aria-label="Map attribute and spatial filters"
              className="ct-paper order-3 rounded-2xl p-4 lg:order-1 lg:col-span-3"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[var(--ct-border)]">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                  <h2 className="font-display text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                    Spatial &amp; Issue Filters
                  </h2>
                </div>
                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="text-xs font-semibold text-[var(--ct-accent)] hover:underline dark:text-[var(--ct-accent)]"
                  >
                    Reset ({activeFilterCount})
                  </button>
                )}
              </div>

              <div className="mt-3.5 space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-medium text-[#475569] dark:text-slate-300">
                    Keyword, ID, PIN or Ward
                  </label>
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="CT-2026, 560034, Koramangala..."
                    aria-label="Filter complaints by ID, PIN, ward or keyword"
                    className="w-full rounded-lg border border-slate-200 bg-[var(--ct-canvas)] px-3 py-2 text-xs text-[#0F172A] focus:border-[var(--ct-accent)] focus:bg-white focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-100 dark:focus:border-[var(--ct-accent)] dark:focus:bg-[#16211E]"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-medium text-[#475569] dark:text-slate-300">
                    {t.mapFilterState}
                  </label>
                  <select
                    aria-label={t.mapFilterState}
                    value={stateFilter}
                    onChange={(e) => {
                      const next = e.target.value;
                      setStateFilter(next);
                      const stObj = findStateUtByName(next);
                      if (stObj) {
                        setFlyToTarget({ ...stObj.center, zoom: stObj.zoom });
                      } else if (next === 'all') {
                        setFlyToTarget({
                          lat: INDIA_DEFAULT_CENTER[0],
                          lng: INDIA_DEFAULT_CENTER[1],
                          zoom: 5,
                        });
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-[var(--ct-canvas)] px-3 py-2 text-xs font-medium text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-100"
                  >
                    <option value="all">All States / UTs</option>
                    {INDIA_STATES_AND_UTS.map((s) => (
                      <option key={s.code} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-medium text-[#475569] dark:text-slate-300">
                    {t.mapFilterCategory}
                  </label>
                  <select
                    aria-label={t.mapFilterCategory}
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-[var(--ct-canvas)] px-3 py-2 text-xs font-medium text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-100"
                  >
                    <option value="all">All Categories</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {translateCategoryName(cat.id, cat.name)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block font-medium text-[#475569] dark:text-slate-300">
                      {t.mapFilterStatus}
                    </label>
                    <select
                      aria-label={t.mapFilterStatus}
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-[var(--ct-canvas)] px-2.5 py-2 text-xs font-medium text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-100"
                    >
                      <option value="all">All</option>
                      {ISSUE_STATUS_PIPELINE.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-[#475569] dark:text-slate-300">
                      {t.mapFilterPriority}
                    </label>
                    <select
                      aria-label={t.mapFilterPriority}
                      value={priorityFilter}
                      onChange={(e) => setPriorityFilter(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-[var(--ct-canvas)] px-2.5 py-2 text-xs font-medium text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-100"
                    >
                      <option value="all">All</option>
                      {ISSUE_PRIORITIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block font-medium text-[#475569] dark:text-slate-300">
                      Radius
                    </label>
                    <select
                      aria-label="Radius filter"
                      value={radiusKm}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setRadiusKm(val);
                        if (val === 0) {
                          setGeoStatusMessage(null);
                          return;
                        }
                        if (!userLocation) {
                          const selectedState = findStateUtByName(stateFilter);
                          const center = flyToTarget
                            ? { lat: flyToTarget.lat, lng: flyToTarget.lng }
                            : selectedState
                            ? selectedState.center
                            : { lat: INDIA_DEFAULT_CENTER[0], lng: INDIA_DEFAULT_CENTER[1] };
                          setUserLocation(center);
                          setGeoStatusMessage(
                            `Filtering within ${val} km of ${
                              selectedState ? selectedState.name : 'map center'
                            } (click Locate Me for your GPS).`
                          );
                        }
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-[var(--ct-canvas)] px-2.5 py-2 text-xs font-medium text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-100"
                    >
                      <option value={0}>Any</option>
                      <option value={2}>2 km</option>
                      <option value={5}>5 km</option>
                      <option value={10}>10 km</option>
                      <option value={25}>25 km</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-[#475569] dark:text-slate-300">
                      Pin Color
                    </label>
                    <select
                      aria-label="Marker color coding"
                      value={markerMode}
                      onChange={(e) => setMarkerMode(e.target.value as 'status' | 'category')}
                      className="w-full rounded-lg border border-slate-200 bg-[var(--ct-canvas)] px-2.5 py-2 text-xs font-medium text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-100"
                    >
                      <option value="status">By Status</option>
                      <option value="category">By Category</option>
                    </select>
                  </div>
                </div>

                {/* Quick Status & Operational Switches */}
                <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-[var(--ct-border)]">
                  <p className="font-medium text-[#475569] dark:text-slate-300">Quick Filters</p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenOnly((v) => {
                          const next = !v;
                          if (
                            next &&
                            (statusFilter === 'Resolved' ||
                              statusFilter === 'Awaiting Citizen Confirmation' ||
                              statusFilter === 'Verified' ||
                              statusFilter === 'Closed' ||
                              statusFilter === 'Rejected' ||
                              statusFilter === 'Duplicate')
                          ) {
                            setStatusFilter('all');
                          }
                          return next;
                        })
                      }
                      aria-pressed={openOnly}
                      className={`rounded-md border px-2.5 py-1 font-medium transition-colors ${
                        openOnly
                          ? 'border-[var(--color-selection-border)] bg-[var(--color-selection-background)] text-[var(--ct-accent)] dark:border-[var(--color-selection-border)] dark:bg-[var(--color-selection-background)] dark:text-[var(--color-selection-text)]'
                          : 'border-slate-200 bg-white text-[#475569] hover:text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-400'
                      }`}
                    >
                      Open Only
                    </button>
                    <button
                      type="button"
                      onClick={() => setOverdueOnly((v) => !v)}
                      aria-pressed={overdueOnly}
                      className={`rounded-md border px-2.5 py-1 font-medium transition-colors ${
                        overdueOnly
                          ? 'border-red-600 bg-red-50 text-red-700 dark:border-red-500 dark:bg-red-950/60 dark:text-red-300'
                          : 'border-slate-200 bg-white text-[#475569] hover:text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-400'
                      }`}
                    >
                      Overdue SLA
                    </button>
                    <button
                      type="button"
                      onClick={() => setEscalatedOnly((v) => !v)}
                      aria-pressed={escalatedOnly}
                      className={`rounded-md border px-2.5 py-1 font-medium transition-colors ${
                        escalatedOnly
                          ? 'border-amber-600 bg-amber-50 text-amber-800 dark:border-amber-500 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'border-slate-200 bg-white text-[#475569] hover:text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-400'
                      }`}
                    >
                      Escalated
                    </button>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs text-[#475569] dark:text-slate-400">
                    <input
                      type="checkbox"
                      checked={restrictToViewport}
                      onChange={(e) => setRestrictToViewport(e.target.checked)}
                      className="rounded border-slate-300 text-[var(--ct-accent)] focus:ring-[var(--color-focus-ring)] dark:border-slate-600 dark:bg-[var(--ct-canvas)]"
                    />
                    <span>Filter strictly to visible map bounds</span>
                  </label>
                </div>

                {mapMode === 'authority' && isAuthorityOrAdmin && (
                  <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-[var(--ct-border)]">
                    <p className="font-medium text-[#0F172A] dark:text-slate-200">
                      Authority Dispatch Overlays
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowPhotoEvidence((v) => !v)}
                        aria-pressed={showPhotoEvidence}
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-medium transition-colors ${
                          showPhotoEvidence
                            ? 'border-violet-600 bg-violet-50 text-violet-800 dark:border-violet-500 dark:bg-violet-950/60 dark:text-violet-300'
                            : 'border-slate-200 bg-white text-[#475569] hover:text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-400'
                        }`}
                      >
                        <Camera className="h-3.5 w-3.5" />
                        <span>Photo Pins</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowFieldRoute((v) => !v)}
                        aria-pressed={showFieldRoute}
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-medium transition-colors ${
                          showFieldRoute
                            ? 'border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-300'
                            : 'border-slate-200 bg-white text-[#475569] hover:text-[#0F172A] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-400'
                        }`}
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        <span>Field Route</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </aside>
          )}

          {/* Central Map Canvas or Grid List View */}
          <div className={`order-1 min-w-0 lg:order-2 ${viewMode === 'list' ? (showFilterRail ? 'lg:col-span-9' : 'lg:col-span-12') : mapColSpanClass}`}>
            {loading && issues.length === 0 ? (
              <div className="h-[560px] animate-pulse rounded-xl border border-slate-200 bg-white dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]" />
            ) : issues.length === 0 ? (
              <EmptyState
                icon={MapPin}
                title="No matching civic issues in this view"
                description="Adjust your State/UT, PIN, category, status, priority, or radius filters."
                action={
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-sm font-medium text-white dark:bg-[var(--ct-brand)]"
                  >
                    Reset All Filters
                  </button>
                }
              />
            ) : viewMode === 'list' ? (
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {issues.map((issue) => (
                  <IssueCard key={issue.id} issue={issue} />
                ))}
              </div>
            ) : (
              <div>
                <div
                  className={
                    isFullscreenMap
                      ? 'fixed inset-0 z-50 flex flex-col bg-[var(--ct-canvas)] p-2 sm:p-4'
                      : 'relative'
                  }
                >
                  {/* Floating Map Controls (Top-Right) */}
                  <div className="absolute right-3 top-3 z-[450] flex max-w-[calc(100%-4.25rem)] flex-wrap items-center justify-end gap-1.5">
                    {issues.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setFitTrigger((c) => c + 1)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] shadow-sm hover:bg-white dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]/95 dark:text-slate-100 dark:hover:bg-[var(--ct-surface-subtle)]"
                      >
                        <Focus className="h-3.5 w-3.5 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                        <span>Fit Results</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setFlyToTarget({
                          lat: INDIA_DEFAULT_CENTER[0],
                          lng: INDIA_DEFAULT_CENTER[1],
                          zoom: 5,
                        })
                      }
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] shadow-sm hover:bg-white dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]/95 dark:text-slate-100 dark:hover:bg-[var(--ct-surface-subtle)]"
                    >
                      <RotateCcw className="h-3.5 w-3.5 text-[#64748B] dark:text-slate-400" />
                      <span>India View</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsFullscreenMap((v) => !v)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] shadow-sm hover:bg-white dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]/95 dark:text-slate-100 dark:hover:bg-[var(--ct-surface-subtle)]"
                    >
                      {isFullscreenMap ? (
                        <>
                          <Minimize2 className="h-3.5 w-3.5" />
                          <span>Exit Expand</span>
                        </>
                      ) : (
                        <>
                          <Maximize2 className="h-3.5 w-3.5" />
                          <span>Expand</span>
                        </>
                      )}
                    </button>
                  </div>

                  <CivicMap
                    issues={issues}
                    selectedIssueId={selectedIssue?.id}
                    onSelectIssue={setSelectedIssue}
                    markerColorMode={markerMode}
                    basemap={basemap}
                    enableClustering={enableClustering}
                    showHeatmap={showHeatmap}
                    heatmapPoints={heatmapPoints}
                    routeStops={routePlan.stops}
                    photoEvidencePoints={photoEvidencePoints}
                    userLocation={userLocation}
                    radiusKm={radiusKm > 0 ? radiusKm : null}
                    flyToTarget={flyToTarget}
                    fitTrigger={fitTrigger}
                    authorityMode={mapMode === 'authority'}
                    onViewportChange={(bounds) => {
                      if (restrictToViewport) setViewportBounds(bounds);
                    }}
                    loading={loading}
                    emptyMessage="No civic complaints match the current map filters."
                    heightClass={
                      isFullscreenMap
                        ? 'h-[calc(100dvh-1.5rem)] min-h-[320px] flex-1'
                        : 'h-[360px] sm:h-[440px] lg:h-[580px]'
                    }
                  />
                </div>

                {/* Legend Bar */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--ct-border)] bg-white px-4 py-2.5 text-xs text-[#475569] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-400">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" /> Critical / Reopened
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#0284C7]" /> In Progress / Route
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" /> Resolved
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[var(--ct-brand)]" /> Verified / Cluster
                    </span>
                    <span className="text-[11px] opacity-85">
                      Click empty map space to report an issue at exact coordinates
                    </span>
                  </div>
                  <span className="font-mono font-semibold tabular-nums text-[#0F172A] dark:text-slate-100">
                    {issues.length} issue{issues.length === 1 ? '' : 's'} plotted
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Right Complaint Inspector & Synchronized Issue Feed */}
          {viewMode === 'map' && !isFullscreenMap && issues.length > 0 && (
            <aside
              aria-label="Selected civic complaint inspector"
              className={`order-2 flex min-w-0 flex-col gap-4 lg:order-3 ${showFilterRail ? 'lg:col-span-3' : 'lg:col-span-4'}`}
            >
              {selectedIssue && (
                <div className="rounded-xl border border-[var(--ct-border)] bg-white p-4 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#64748B] dark:text-slate-400">
                      {selectedIssue.complaintNumber}
                    </span>
                    <StatusBadge status={selectedIssue.status} />
                  </div>

                  {selectedIssue.imageUrls?.[0] && (
                    <img
                      src={selectedIssue.imageUrls[0]}
                      alt={selectedIssue.title}
                      className="mt-3 h-32 w-full rounded-lg border border-slate-100 object-cover dark:border-[var(--ct-border)]"
                    />
                  )}

                  <h2 className="mt-3 font-display text-base font-semibold leading-snug text-[#0F172A] dark:text-slate-100">
                    {selectedIssue.title}
                  </h2>
                  <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                    {translateCategoryName(selectedIssue.categoryId, selectedIssue.categoryName)} ·{' '}
                    {selectedIssue.cityTown || selectedIssue.areaWard}
                  </p>
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#475569] dark:text-slate-400">
                    {selectedIssue.description}
                  </p>

                  <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-[#64748B] dark:border-[var(--ct-border)] dark:text-slate-400">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate">{selectedIssue.locationAddress}</span>
                      <PriorityIndicator priority={selectedIssue.priority} />
                    </div>
                    <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                      <span>{formatIstDate(selectedIssue.createdAt)}</span>
                      <span>{selectedIssue.supportCount} supporters</span>
                    </div>
                  </div>

                  <div className="mt-3.5 flex flex-col gap-2">
                    <Link
                      to={`/issues/${selectedIssue.id}`}
                      className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--ct-brand)] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
                    >
                      <span>View Details</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    {mapMode === 'authority' && isAuthorityOrAdmin && (
                      <Link
                        to={`/authority/issues?q=${encodeURIComponent(selectedIssue.complaintNumber)}`}
                        className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100 dark:hover:bg-[var(--ct-surface-subtle)]"
                      >
                        Open in Dispatch Queue
                      </Link>
                    )}
                  </div>
                </div>
              )}

              <div className="max-h-[260px] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-[var(--ct-border)] bg-white dark:divide-[var(--ct-border)] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
                {issues.map((issue) => (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => {
                      setSelectedIssue(issue);
                      setFlyToTarget({ lat: issue.latitude, lng: issue.longitude, zoom: 15 });
                    }}
                    className={`flex w-full flex-col items-start gap-1 px-3.5 py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-[var(--ct-surface-subtle)] ${
                      selectedIssue?.id === issue.id
                        ? 'bg-[var(--color-selection-background)] dark:bg-emerald-950/30'
                        : ''
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[#64748B] dark:text-slate-400">
                        {issue.complaintNumber}
                      </span>
                      <span className="text-[11px] font-medium text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                        {issue.status}
                      </span>
                    </div>
                    <span className="line-clamp-1 text-xs font-medium text-[#0F172A] dark:text-slate-100">
                      {issue.title}
                    </span>
                  </button>
                ))}
              </div>
            </aside>
          )}
        </div>

        {/* Privacy Notice on Public Maps */}
        <p className="mt-6 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-[#475569] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-400">
          <strong className="text-[#0F172A] dark:text-slate-100">{t.dpdpNoticeTitle}:</strong>{' '}
          {t.dpdpNoticeBody}
        </p>

        {/* Area-Wise Civic Insights */}
        {areaSummaries.length > 0 && (
          <section className="mt-6 rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-slate-100">
                  Ward &amp; City Civic Density Insights
                </h2>
                <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                  Click any ward card to filter and center the map on that locality.
                </p>
              </div>
              {areaFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setAreaFilter('all')}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:text-slate-100 dark:hover:bg-[var(--ct-surface-subtle)]"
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
                      ? 'border-[var(--color-selection-border)] bg-[var(--color-selection-background)]/50 dark:border-[var(--color-selection-border)] dark:bg-emerald-950/30'
                      : 'border-slate-200 bg-[var(--ct-canvas)] hover:bg-white dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:hover:bg-[var(--ct-surface-subtle)]'
                  }`}
                >
                  <p className="truncate text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                    {area.areaWard}
                  </p>
                  <div className="mt-2 flex items-baseline justify-between font-mono text-xs tabular-nums">
                    <span className="text-[#0F172A] dark:text-slate-200">{area.total} reports</span>
                    <span className="text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                      {area.resolutionRatePercent}% resolved
                    </span>
                  </div>
                  <p className="mt-1.5 truncate text-[11px] text-[#64748B] dark:text-slate-400">
                    Top category: {area.topCategory}
                  </p>
                  {(area.criticalOrHigh > 0 || area.overdue > 0) && (
                    <p className="mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                      {area.criticalOrHigh} high/critical · {area.overdue} overdue
                    </p>
                  )}
                </button>
              ))}
            </div>

            {reportingBiasNotice && (
              <p className="mt-4 rounded-lg border border-slate-200 bg-[var(--ct-canvas)] px-3.5 py-2.5 text-xs text-[#64748B] dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-400">
                {reportingBiasNotice}
              </p>
            )}
          </section>
        )}

        {/* Recurring Civic Hotspots */}
        {recurringHotspots.length > 0 && (
          <section className="mt-6 rounded-xl border border-amber-200 bg-white p-6 dark:border-amber-900/60 dark:bg-[var(--ct-surface)]">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Flame className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-slate-100">
                    Recurring Civic Hotspots ({recurringHotspots.length})
                  </h2>
                </div>
                <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                  {hotspotMethodNote ||
                    'Detects repeated infrastructure defects by ward & category over time.'}
                </p>
              </div>
              <Link
                to="/analytics"
                className="text-xs font-semibold text-[var(--ct-accent)] hover:underline dark:text-[var(--ct-accent)]"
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
                  className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 text-left transition-colors hover:bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/20 dark:hover:bg-amber-950/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F172A] dark:text-slate-100">
                      {spot.areaWard}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-amber-900 tabular-nums dark:text-amber-300">
                      {spot.incidentCount} incidents
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                    {spot.categoryName}
                  </p>
                  <p className="mt-1.5 line-clamp-2 text-[11px] text-[#475569] dark:text-slate-400">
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
