import { Component, type ErrorInfo, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  Polygon,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import { AlertTriangle, Loader2, MapPin, Plus, RefreshCw, X } from 'lucide-react';
import { useThemePreferences } from '../context/ThemePreferencesContext';
import type { CivicIssue } from '../types/civic';
import { isIssueOverdue } from '../utils/civicLogic';
import { INDIA_DEFAULT_CENTER, INDIA_DEFAULT_ZOOM } from '../utils/indiaGeo';
import { formatIstDate } from '../utils/indiaFormat';
import {
  buildHeatmapCells,
  clusterIssuesByGrid,
  getCategoryMarkerMeta,
  getPriorityMarkerStyle,
  getStatusMarkerStyle,
  isValidCoordinatePair,
  resolveBasemapPreset,
  type BasemapId,
  type GeoBounds,
  type HeatmapPoint,
  type MapClusterItem,
} from '../utils/geoLogic';

export interface PhotoEvidencePin {
  issueId: string;
  complaintNumber: string;
  title: string;
  status: string;
  url: string;
  origin: string;
  latitude: number;
  longitude: number;
  capturedAt: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildIssuePinIcon(
  issue: CivicIssue,
  isSelected: boolean,
  markerColorMode: 'status' | 'category',
  authorityMode = false
): L.DivIcon {
  const catMeta = getCategoryMarkerMeta(issue.categoryId, issue.categoryName);
  const statusStyle = getStatusMarkerStyle(issue.status, Boolean(issue.escalated));
  const priorityStyle = getPriorityMarkerStyle(issue.priority);
  const overdue = isIssueOverdue(issue);

  const bg = markerColorMode === 'status' ? statusStyle.fillHex : catMeta.accentHex;
  const ring =
    issue.escalated || (authorityMode && (issue.priority === 'Critical' || overdue))
      ? '#DC2626'
      : isSelected
      ? '#111827'
      : '#FFFFFF';
  const size = isSelected ? 36 : 30;
  const badgeDot =
    issue.priority === 'Critical' || issue.priority === 'High'
      ? `<span style="position:absolute;top:-2px;right:-2px;width:9px;height:9px;border-radius:9999px;background:${priorityStyle.dotHex};border:1.5px solid #ffffff;"></span>`
      : '';

  return L.divIcon({
    className: 'civictrack-marker-icon',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
    html: `<div style="position:relative;width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:2.5px solid ${ring};box-shadow:0 3px 10px rgba(15,23,42,0.28);display:flex;align-items:center;justify-content:center;color:#ffffff;" title="${escapeHtml(
      `${catMeta.label} · ${issue.status} · ${issue.priority}`
    )}">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
        <path d="${catMeta.svgPath}" />
      </svg>
      ${badgeDot}
    </div>`,
  });
}

function buildClusterPinIcon(cluster: MapClusterItem, authorityMode = false): L.DivIcon {
  const priorityStyle = getPriorityMarkerStyle(cluster.dominantPriority);
  const bg =
    authorityMode && cluster.hasCriticalOrOverdue
      ? '#DC2626'
      : cluster.dominantPriority === 'Critical'
      ? '#B91C1C'
      : '#14532D';
  const size = cluster.count >= 10 ? 42 : 36;

  return L.divIcon({
    className: 'civictrack-cluster-icon',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="position:relative;width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:3px solid #ffffff;box-shadow:0 4px 12px rgba(15,23,42,0.3);display:flex;align-items:center;justify-content:center;color:#ffffff;font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:700;">
      ${cluster.count}
      <span style="position:absolute;bottom:-2px;right:-2px;width:10px;height:10px;border-radius:9999px;background:${priorityStyle.dotHex};border:1.5px solid #ffffff;"></span>
    </div>`,
  });
}

function buildPickerIcon(): L.DivIcon {
  return L.divIcon({
    className: 'civictrack-picker-icon',
    iconSize: [38, 38],
    iconAnchor: [19, 36],
    html: `<div style="width:38px;height:38px;border-radius:9999px 9999px 9999px 4px;transform:rotate(-45deg);background:#14532D;border:3px solid #ffffff;box-shadow:0 4px 14px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;">
      <span style="width:10px;height:10px;border-radius:9999px;background:#10B981;transform:rotate(45deg);"></span>
    </div>`,
  });
}

function buildInspectPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'civictrack-inspect-pin-icon',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:#0F766E;border:2.5px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;color:#ffffff;font-size:16px;font-weight:700;">+</div>`,
  });
}

function buildRouteStopIcon(index: number): L.DivIcon {
  return L.divIcon({
    className: 'civictrack-route-stop-icon',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    html: `<div style="width:24px;height:24px;border-radius:9999px;background:#0284C7;border:2px solid #ffffff;box-shadow:0 2px 8px rgba(2,132,199,0.45);display:flex;align-items:center;justify-content:center;color:#ffffff;font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;">${index}</div>`,
  });
}

function buildPhotoEvidenceIcon(): L.DivIcon {
  return L.divIcon({
    className: 'civictrack-photo-evidence-icon',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    html: `<div style="width:24px;height:24px;border-radius:6px;background:#7C3AED;border:2px solid #ffffff;box-shadow:0 2px 8px rgba(15,23,42,0.32);display:flex;align-items:center;justify-content:center;color:#ffffff;">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
        <circle cx="12" cy="13" r="3" />
      </svg>
    </div>`,
  });
}

function buildUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: 'civictrack-user-location-icon',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    html: `<div style="width:18px;height:18px;border-radius:9999px;background:#0284C7;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(2,132,199,0.5);"></div>`,
  });
}

interface ViewportSyncProps {
  center: [number, number];
  zoom: number;
  pickedCoords: { lat: number; lng: number } | null;
  flyToTarget?: { lat: number; lng: number; zoom?: number } | null;
  pickerMode: boolean;
  allowEmptyClickReport: boolean;
  issues: CivicIssue[];
  fitTrigger?: number;
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
  onInspectCoords?: (coords: { lat: number; lng: number }) => void;
  onZoomChange: (zoom: number) => void;
  onViewportChange?: (bounds: GeoBounds, zoom: number) => void;
}

function MapEventController({
  center,
  zoom,
  pickedCoords,
  flyToTarget,
  pickerMode,
  allowEmptyClickReport,
  issues,
  fitTrigger = 0,
  onPickCoords,
  onInspectCoords,
  onZoomChange,
  onViewportChange,
}: ViewportSyncProps) {
  const map = useMap();
  const lastFlyKeyRef = useRef<string>('');
  const lastPickKeyRef = useRef<string>('');
  const lastFitTriggerRef = useRef<number>(fitTrigger);

  // Metric distance scale bar + ResizeObserver invalidation for tabs/modals/fullscreen
  useEffect(() => {
    const scaleControl = L.control.scale({
      imperial: false,
      metric: true,
      position: 'bottomleft',
    });
    scaleControl.addTo(map);

    const container = map.getContainer();
    const rafId = window.requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
    });

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && container) {
      observer = new ResizeObserver(() => {
        map.invalidateSize({ animate: false });
      });
      observer.observe(container);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      scaleControl.remove();
    };
  }, [map]);

  useMapEvents({
    click(ev) {
      const next = {
        lat: Number(ev.latlng.lat.toFixed(6)),
        lng: Number(ev.latlng.lng.toFixed(6)),
      };
      if (pickerMode && onPickCoords) {
        onPickCoords(next);
      } else if (allowEmptyClickReport && onInspectCoords) {
        onInspectCoords(next);
      }
    },
    zoomend() {
      const z = map.getZoom();
      onZoomChange(z);
      if (onViewportChange) {
        const b = map.getBounds();
        onViewportChange(
          {
            north: b.getNorth(),
            south: b.getSouth(),
            east: b.getEast(),
            west: b.getWest(),
          },
          z
        );
      }
    },
    moveend() {
      if (onViewportChange) {
        const b = map.getBounds();
        onViewportChange(
          {
            north: b.getNorth(),
            south: b.getSouth(),
            east: b.getEast(),
            west: b.getWest(),
          },
          map.getZoom()
        );
      }
    },
  });

  useEffect(() => {
    if (flyToTarget) {
      const key = `${flyToTarget.lat.toFixed(5)}:${flyToTarget.lng.toFixed(5)}:${flyToTarget.zoom ?? zoom}`;
      if (lastFlyKeyRef.current !== key) {
        lastFlyKeyRef.current = key;
        map.setView(
          [flyToTarget.lat, flyToTarget.lng],
          flyToTarget.zoom ?? Math.max(map.getZoom(), 14),
          { animate: true }
        );
      }
    }
  }, [flyToTarget, map, zoom]);

  useEffect(() => {
    if (fitTrigger !== lastFitTriggerRef.current) {
      lastFitTriggerRef.current = fitTrigger;
      if (issues.length > 0) {
        const latLngs = issues.map((i) => [i.latitude, i.longitude] as [number, number]);
        const bounds = L.latLngBounds(latLngs);
        if (bounds.isValid()) {
          map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15, animate: true });
        }
      }
    }
  }, [fitTrigger, issues, map]);

  useEffect(() => {
    if (pickerMode && pickedCoords) {
      const key = `${pickedCoords.lat.toFixed(5)}:${pickedCoords.lng.toFixed(5)}`;
      if (lastPickKeyRef.current !== key) {
        lastPickKeyRef.current = key;
        map.setView([pickedCoords.lat, pickedCoords.lng], Math.max(map.getZoom(), 14), {
          animate: true,
        });
      }
    }
  }, [pickerMode, pickedCoords, map]);

  // Ensure initial center sync if single-issue view updates
  useEffect(() => {
    if (!pickerMode && !flyToTarget) {
      const cur = map.getCenter();
      if (Math.abs(cur.lat - center[0]) > 0.25 || Math.abs(cur.lng - center[1]) > 0.25) {
        map.setView(center, zoom);
      }
    }
  }, [center, zoom, pickerMode, flyToTarget, map]);

  return null;
}

function ClusterMarker({
  cluster,
  authorityMode,
  onSelectIssue,
}: {
  cluster: MapClusterItem;
  authorityMode: boolean;
  onSelectIssue?: (issue: CivicIssue) => void;
}) {
  const map = useMap();
  const icon = useMemo(
    () => buildClusterPinIcon(cluster, authorityMode),
    [cluster, authorityMode]
  );

  return (
    <Marker
      position={[cluster.latitude, cluster.longitude]}
      icon={icon}
      eventHandlers={{
        click() {
          map.setView(
            [cluster.latitude, cluster.longitude],
            Math.min(18, map.getZoom() + 2),
            { animate: true }
          );
          if (onSelectIssue && cluster.issues[0]) {
            onSelectIssue(cluster.issues[0]);
          }
        },
      }}
    />
  );
}

export interface CivicMapProps {
  issues?: CivicIssue[];
  selectedIssueId?: string | null;
  onSelectIssue?: (issue: CivicIssue) => void;
  pickerMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
  center?: [number, number];
  zoom?: number;
  heightClass?: string;
  markerColorMode?: 'status' | 'category';
  basemap?: BasemapId | 'auto';
  enableClustering?: boolean;
  showHeatmap?: boolean;
  heatmapPoints?: HeatmapPoint[];
  routeStops?: CivicIssue[];
  photoEvidencePoints?: PhotoEvidencePin[];
  userLocation?: { lat: number; lng: number; accuracyMeters?: number } | null;
  radiusKm?: number | null;
  flyToTarget?: { lat: number; lng: number; zoom?: number } | null;
  fitTrigger?: number;
  authorityMode?: boolean;
  allowEmptyClickReport?: boolean;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyMessage?: string;
  jurisdictionPolygons?: Array<{
    id: string;
    name: string;
    points: Array<[number, number]>;
    verified?: boolean;
  }>;
  onViewportChange?: (bounds: GeoBounds, zoom: number) => void;
}

export function CivicMap(props: CivicMapProps) {
  return (
    <MapErrorBoundary heightClass={props.heightClass}>
      <CivicMapInner {...props} />
    </MapErrorBoundary>
  );
}

class MapErrorBoundary extends Component<
  { children: ReactNode; heightClass?: string },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode; heightClass?: string }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Map rendering failed.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('CivicMap render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className={`flex w-full flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50/60 p-6 text-center dark:border-red-900/50 dark:bg-red-950/20 ${
            this.props.heightClass ?? 'h-[420px]'
          }`}
        >
          <AlertTriangle className="h-6 w-6 text-[#DC2626] dark:text-red-400" />
          <p className="mt-2 font-display text-sm font-semibold text-[#111827] dark:text-slate-100">
            Interactive map could not be initialized
          </p>
          <p className="mt-1 max-w-sm text-xs text-[#64748B] dark:text-slate-400">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[var(--ct-brand)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Reload Map</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function CivicMapInner({
  issues = [],
  selectedIssueId,
  onSelectIssue,
  pickerMode = false,
  pickedCoords = null,
  onPickCoords,
  center = INDIA_DEFAULT_CENTER,
  zoom = INDIA_DEFAULT_ZOOM,
  heightClass = 'h-[420px]',
  markerColorMode = 'status',
  basemap = 'auto',
  enableClustering = true,
  showHeatmap = false,
  heatmapPoints,
  routeStops = [],
  photoEvidencePoints = [],
  userLocation = null,
  radiusKm = null,
  flyToTarget = null,
  fitTrigger = 0,
  authorityMode = false,
  allowEmptyClickReport = true,
  loading = false,
  error = null,
  onRetry,
  emptyMessage,
  jurisdictionPolygons = [],
  onViewportChange,
}: CivicMapProps) {
  const { resolvedTheme } = useThemePreferences();
  const [currentZoom, setCurrentZoom] = useState(zoom);
  const [inspectPin, setInspectPin] = useState<{ lat: number; lng: number } | null>(null);
  const [fallbackStreetActive, setFallbackStreetActive] = useState(false);
  const [tileErrorNotice, setTileErrorNotice] = useState(false);
  const [tileRetryNonce, setTileRetryNonce] = useState(0);
  const tileErrorCountRef = useRef(0);

  const validIssues = useMemo(
    () => issues.filter((i) => isValidCoordinatePair(i.latitude, i.longitude)),
    [issues]
  );

  const validRouteStops = useMemo(
    () => routeStops.filter((i) => isValidCoordinatePair(i.latitude, i.longitude)),
    [routeStops]
  );

  const validPhotoPoints = useMemo(
    () => photoEvidencePoints.filter((p) => isValidCoordinatePair(p.latitude, p.longitude)),
    [photoEvidencePoints]
  );

  const requestedBasemap = useMemo(
    () => resolveBasemapPreset(basemap, resolvedTheme),
    [basemap, resolvedTheme]
  );

  useEffect(() => {
    tileErrorCountRef.current = 0;
    setFallbackStreetActive(false);
    setTileErrorNotice(false);
  }, [basemap, resolvedTheme]);

  const activeBasemap = useMemo(
    () => (fallbackStreetActive ? resolveBasemapPreset('street', resolvedTheme) : requestedBasemap),
    [fallbackStreetActive, requestedBasemap, resolvedTheme]
  );

  const handleTileError = () => {
    tileErrorCountRef.current += 1;
    if (tileErrorCountRef.current >= 4) {
      setTileErrorNotice(true);
      if (activeBasemap.id !== 'street') {
        setFallbackStreetActive(true);
      }
    }
  };

  const clusteredItems = useMemo(() => {
    if (pickerMode) return [];
    if (!enableClustering) {
      return validIssues.map((issue) => ({
        id: issue.id,
        latitude: issue.latitude,
        longitude: issue.longitude,
        count: 1,
        issues: [issue],
        dominantPriority: issue.priority,
        hasCriticalOrOverdue: issue.priority === 'Critical',
      }));
    }
    return clusterIssuesByGrid(validIssues, currentZoom);
  }, [validIssues, currentZoom, enableClustering, pickerMode]);

  const effectiveHeatmap = useMemo(() => {
    if (!showHeatmap) return [];
    if (heatmapPoints && heatmapPoints.length > 0) return heatmapPoints;
    return buildHeatmapCells(validIssues, currentZoom);
  }, [showHeatmap, heatmapPoints, validIssues, currentZoom]);

  const routeLatLngs = useMemo(
    () => validRouteStops.map((stop) => [stop.latitude, stop.longitude] as [number, number]),
    [validRouteStops]
  );

  const pickerIcon = useMemo(() => buildPickerIcon(), []);
  const inspectIcon = useMemo(() => buildInspectPinIcon(), []);
  const userLocIcon = useMemo(() => buildUserLocationIcon(), []);
  const photoIcon = useMemo(() => buildPhotoEvidenceIcon(), []);

  const basemapTileClass =
    activeBasemap.id === 'dark' && !activeBasemap.isNativeDark
      ? 'civic-map-dark-tiles'
      : activeBasemap.id === 'light' && !activeBasemap.isNativeDark
      ? ''
      : '';

  return (
    <div
      data-testid="civic-leaflet-map"
      data-basemap={activeBasemap.id}
      className={`relative w-full overflow-hidden rounded-xl border border-[var(--ct-border)] bg-slate-100 dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] ${basemapTileClass} ${heightClass}`}
    >
      <MapContainer
        center={pickedCoords && isValidCoordinatePair(pickedCoords.lat, pickedCoords.lng) ? [pickedCoords.lat, pickedCoords.lng] : center}
        zoom={zoom}
        minZoom={2}
        attributionControl={true}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <TileLayer
          key={`${activeBasemap.id}-base-${activeBasemap.tileSize}-${tileRetryNonce}`}
          url={activeBasemap.url}
          attribution={activeBasemap.attribution}
          maxZoom={activeBasemap.maxZoom}
          tileSize={activeBasemap.tileSize}
          zoomOffset={activeBasemap.zoomOffset}
          eventHandlers={{
            tileerror: handleTileError,
          }}
        />
        {activeBasemap.overlayUrl && (
          <TileLayer
            key={`${activeBasemap.id}-overlay-${activeBasemap.tileSize}-${tileRetryNonce}`}
            url={activeBasemap.overlayUrl}
            attribution={activeBasemap.overlayAttribution ?? ''}
            maxZoom={activeBasemap.maxZoom}
            tileSize={activeBasemap.tileSize}
            zoomOffset={activeBasemap.zoomOffset}
            zIndex={250}
          />
        )}

        <MapEventController
          center={center}
          zoom={zoom}
          pickedCoords={pickedCoords}
          flyToTarget={flyToTarget}
          pickerMode={pickerMode}
          allowEmptyClickReport={allowEmptyClickReport}
          issues={validIssues}
          fitTrigger={fitTrigger}
          onPickCoords={onPickCoords}
          onInspectCoords={(next) => setInspectPin(next)}
          onZoomChange={setCurrentZoom}
          onViewportChange={onViewportChange}
        />

        {jurisdictionPolygons.map((poly) => (
          <Polygon
            key={`jurisdiction-${poly.id}`}
            positions={poly.points}
            pathOptions={{
              color: poly.verified === false ? '#D97706' : '#14532D',
              weight: 2,
              dashArray: poly.verified === false ? '6 4' : undefined,
              fillColor: poly.verified === false ? '#F59E0B' : '#10B981',
              fillOpacity: 0.12,
            }}
          >
            <Popup>
              <div className="text-xs font-medium text-[var(--ct-ink)]">
                <p className="font-semibold">{poly.name}</p>
                <p className="text-[11px] text-[var(--ct-muted)]">
                  {poly.verified === false ? 'Unverified Boundary (Advisory)' : 'Verified Jurisdiction'}
                </p>
              </div>
            </Popup>
          </Polygon>
        ))}

        {/* Heatmap density circles */}
        {showHeatmap &&
          effectiveHeatmap.map((cell, idx) => (
            <CircleMarker
              key={`heat-${idx}-${cell.latitude}-${cell.longitude}`}
              center={[cell.latitude, cell.longitude]}
              radius={14 + cell.weight * 18}
              pathOptions={{
                stroke: false,
                fillColor: cell.criticalCount > 0 ? '#DC2626' : '#F59E0B',
                fillOpacity: Math.min(0.55, 0.2 + cell.weight * 0.35),
              }}
            />
          ))}

        {/* Field Officer Nearest-Neighbor Route Overlay */}
        {!pickerMode && routeLatLngs.length >= 2 && (
          <Polyline
            positions={routeLatLngs}
            pathOptions={{
              color: '#0284C7',
              weight: 3.5,
              dashArray: '6 6',
              opacity: 0.9,
            }}
          />
        )}
        {!pickerMode &&
          validRouteStops.map((stop, idx) => (
            <Marker
              key={`route-stop-${stop.id}`}
              position={[stop.latitude, stop.longitude]}
              icon={buildRouteStopIcon(idx + 1)}
              eventHandlers={{
                click() {
                  onSelectIssue?.(stop);
                },
              }}
            >
              <Popup>
                <div className="min-w-[180px] space-y-1 font-sans">
                  <p className="font-mono text-[11px] font-semibold text-[#0284C7]">
                    Stop #{idx + 1} · {stop.complaintNumber}
                  </p>
                  <p className="text-xs font-semibold text-[#111827] dark:text-slate-100">
                    {stop.title}
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                    {stop.areaWard}
                  </p>
                </div>
              </Popup>
            </Marker>
          ))}

        {/* Authority Photo Evidence Pin Layer */}
        {!pickerMode &&
          validPhotoPoints.map((pt, idx) => (
            <Marker
              key={`photo-ev-${pt.issueId}-${idx}`}
              position={[pt.latitude, pt.longitude]}
              icon={photoIcon}
            >
              <Popup>
                <div className="min-w-[195px] space-y-1.5 font-sans">
                  <p className="font-mono text-[11px] font-semibold text-violet-700 dark:text-violet-400">
                    Photo Evidence · {pt.complaintNumber}
                  </p>
                  <img
                    src={pt.url}
                    alt={pt.title}
                    className="h-24 w-full rounded-md object-cover"
                  />
                  <p className="text-xs font-semibold text-[#111827] dark:text-slate-100">
                    {pt.title}
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                    Origin: {pt.origin.replace(/_/g, ' ')}
                  </p>
                  <Link
                    to={`/issues/${pt.issueId}`}
                    className="inline-block rounded-md bg-[var(--ct-brand)] px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    Open Issue
                  </Link>
                </div>
              </Popup>
            </Marker>
          ))}

        {/* User geolocation + search radius ring */}
        {userLocation && (
          <>
            <Circle
              center={[userLocation.lat, userLocation.lng]}
              radius={
                radiusKm && radiusKm > 0
                  ? radiusKm * 1000
                  : Math.max(40, Math.min(400, userLocation.accuracyMeters ?? 80))
              }
              pathOptions={{
                color: '#0284C7',
                weight: 1.5,
                dashArray: radiusKm && radiusKm > 0 ? '6 4' : undefined,
                fillColor: '#0284C7',
                fillOpacity: 0.08,
              }}
            />
            <Marker position={[userLocation.lat, userLocation.lng]} icon={userLocIcon}>
              <Popup>
                <div className="space-y-0.5 text-xs font-medium text-[#111827] dark:text-slate-100">
                  <p>Your current detected location</p>
                  {typeof userLocation.accuracyMeters === 'number' && (
                    <p className="font-mono text-[11px] text-[#64748B] tabular-nums dark:text-slate-400">
                      GPS accuracy ±{Math.round(userLocation.accuracyMeters)} m
                    </p>
                  )}
                </div>
              </Popup>
            </Marker>
          </>
        )}

        {/* Issue pins & clusters */}
        {!pickerMode &&
          clusteredItems.map((item) => {
            if (item.count > 1) {
              return (
                <ClusterMarker
                  key={item.id}
                  cluster={item}
                  authorityMode={authorityMode}
                  onSelectIssue={onSelectIssue}
                />
              );
            }
            const issue = item.issues[0];
            if (!issue) return null;
            const isSelected = issue.id === selectedIssueId;
            return (
              <Marker
                key={issue.id}
                position={[issue.latitude, issue.longitude]}
                icon={buildIssuePinIcon(issue, isSelected, markerColorMode, authorityMode)}
                eventHandlers={{
                  click() {
                    onSelectIssue?.(issue);
                  },
                }}
              >
                <Popup>
                  <div className="min-w-[215px] max-w-[250px] space-y-2 font-sans">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono font-semibold text-[#64748B] dark:text-slate-400">
                        {issue.complaintNumber}
                      </span>
                      <span className="font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                        {issue.status}
                      </span>
                    </div>
                    {issue.imageUrls?.[0] && (
                      <img
                        src={issue.imageUrls[0]}
                        alt={issue.title}
                        className="h-24 w-full rounded-md object-cover"
                      />
                    )}
                    <div className="text-[13px] font-semibold leading-snug text-[#111827] dark:text-slate-100">
                      {issue.title}
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                      {issue.categoryName} · Priority: {issue.priority}
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                      {issue.areaWard}
                      {issue.cityTown ? `, ${issue.cityTown}` : ''} · {formatIstDate(issue.createdAt)}
                    </div>
                    <Link
                      to={`/issues/${issue.id}`}
                      className="inline-block rounded-md bg-[var(--ct-brand)] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)]"
                    >
                      View Details
                    </Link>
                  </div>
                </Popup>
              </Marker>
            );
          })}

        {/* Dropped inspect pin for quick "Report Issue Here" workflow */}
        {!pickerMode && allowEmptyClickReport && inspectPin && (
          <Marker position={[inspectPin.lat, inspectPin.lng]} icon={inspectIcon} />
        )}

        {/* Picker draggable marker */}
        {pickerMode && pickedCoords && (
          <Marker
            position={[pickedCoords.lat, pickedCoords.lng]}
            icon={pickerIcon}
            draggable
            eventHandlers={{
              dragend(e) {
                const pos = (e.target as L.Marker).getLatLng();
                onPickCoords?.({
                  lat: Number(pos.lat.toFixed(6)),
                  lng: Number(pos.lng.toFixed(6)),
                });
              },
            }}
          />
        )}
      </MapContainer>

      {pickerMode && (
        <div className="pointer-events-none absolute bottom-8 left-3 right-3 z-[400] rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-medium text-[#0F172A] shadow-sm sm:right-auto sm:max-w-sm dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]/95 dark:text-slate-100">
          Click anywhere on the map or drag the pin to set exact coordinates
        </div>
      )}

      {!pickerMode && allowEmptyClickReport && inspectPin && (
        <div
          data-testid="map-inspect-report-bar"
          className="absolute left-14 top-3 z-[450] flex max-w-[calc(100%-4.5rem)] flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-xs shadow-lg backdrop-blur-sm dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]/95"
        >
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0F766E] dark:text-[var(--ct-accent)]" />
          <span className="font-mono text-[#0F172A] tabular-nums dark:text-slate-100">
            {inspectPin.lat.toFixed(5)}, {inspectPin.lng.toFixed(5)}
          </span>
          <Link
            to={`/report?lat=${inspectPin.lat}&lng=${inspectPin.lng}&source=map_pin`}
            className="inline-flex items-center gap-1 rounded-md bg-[var(--ct-brand)] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Report Issue Here</span>
          </Link>
          <button
            type="button"
            onClick={() => setInspectPin(null)}
            aria-label="Dismiss map pin"
            className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[var(--ct-surface-subtle)] dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      {loading && (
        <div
          role="status"
          className="pointer-events-none absolute left-1/2 top-3 z-[460] -translate-x-1/2 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/95 px-3.5 py-1.5 text-xs font-medium text-[#0F172A] shadow-md backdrop-blur-sm dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]/95 dark:text-slate-100"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
          <span>Loading map records...</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="absolute left-1/2 top-3 z-[465] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-2.5 rounded-lg border border-red-200 bg-red-50/95 px-3.5 py-2 text-xs font-medium text-red-900 shadow-md backdrop-blur-sm sm:w-auto dark:border-red-900/60 dark:bg-red-950/95 dark:text-red-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          <span>{error}</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 rounded-md bg-red-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-800"
            >
              <RefreshCw className="h-3 w-3" />
              <span>Retry</span>
            </button>
          )}
        </div>
      )}

      {!pickerMode && !loading && !error && validIssues.length === 0 && emptyMessage && (
        <div className="pointer-events-none absolute bottom-10 left-1/2 z-[440] -translate-x-1/2 rounded-full border border-slate-200 bg-white/95 px-3.5 py-1.5 text-xs font-medium text-[#475569] shadow-sm backdrop-blur-sm dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]/95 dark:text-slate-300">
          {emptyMessage}
        </div>
      )}

      {tileErrorNotice && (
        <div
          role="status"
          className="absolute bottom-3 right-3 z-[460] flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-white/95 px-3 py-1.5 text-xs text-amber-900 shadow-md dark:border-amber-800 dark:bg-[var(--ct-surface)]/95 dark:text-amber-300"
        >
          <span>Map tile server slowed down — switched to fallback street view.</span>
          <button
            type="button"
            onClick={() => {
              tileErrorCountRef.current = 0;
              setFallbackStreetActive(false);
              setTileErrorNotice(false);
              setTileRetryNonce((n) => n + 1);
            }}
            className="inline-flex items-center gap-1 font-semibold underline hover:opacity-80"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Retry</span>
          </button>
        </div>
      )}
    </div>
  );
}
