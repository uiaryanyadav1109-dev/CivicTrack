import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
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
  type GeoBounds,
  type HeatmapPoint,
  type MapClusterItem,
} from '../utils/geoLogic';

const DEFAULT_TILE_URL =
  import.meta.env.VITE_MAP_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const DEFAULT_TILE_ATTRIBUTION =
  import.meta.env.VITE_MAP_TILE_ATTRIBUTION || '&copy; OpenStreetMap contributors';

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
  const statusStyle = getStatusMarkerStyle(issue.status);
  const priorityStyle = getPriorityMarkerStyle(issue.priority);
  const overdue = isIssueOverdue(issue);

  const bg = markerColorMode === 'status' ? statusStyle.fillHex : catMeta.accentHex;
  const ring =
    authorityMode && (issue.priority === 'Critical' || overdue)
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
  onPickCoords?: (coords: { lat: number; lng: number }) => void;
  onZoomChange: (zoom: number) => void;
  onViewportChange?: (bounds: GeoBounds, zoom: number) => void;
}

function MapEventController({
  center,
  zoom,
  pickedCoords,
  flyToTarget,
  pickerMode,
  onPickCoords,
  onZoomChange,
  onViewportChange,
}: ViewportSyncProps) {
  const map = useMap();
  const lastFlyKeyRef = useRef<string>('');
  const lastPickKeyRef = useRef<string>('');

  useMapEvents({
    click(ev) {
      if (pickerMode && onPickCoords) {
        onPickCoords({
          lat: Number(ev.latlng.lat.toFixed(6)),
          lng: Number(ev.latlng.lng.toFixed(6)),
        });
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
        map.setView([flyToTarget.lat, flyToTarget.lng], flyToTarget.zoom ?? Math.max(map.getZoom(), 14), {
          animate: true,
        });
      }
    }
  }, [flyToTarget, map, zoom]);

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
  enableClustering?: boolean;
  showHeatmap?: boolean;
  heatmapPoints?: HeatmapPoint[];
  userLocation?: { lat: number; lng: number; accuracyMeters?: number } | null;
  radiusKm?: number | null;
  flyToTarget?: { lat: number; lng: number; zoom?: number } | null;
  authorityMode?: boolean;
  onViewportChange?: (bounds: GeoBounds, zoom: number) => void;
}

export function CivicMap({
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
  enableClustering = true,
  showHeatmap = false,
  heatmapPoints,
  userLocation = null,
  radiusKm = null,
  flyToTarget = null,
  authorityMode = false,
  onViewportChange,
}: CivicMapProps) {
  const [currentZoom, setCurrentZoom] = useState(zoom);

  const clusteredItems = useMemo(() => {
    if (pickerMode) return [];
    if (!enableClustering) {
      return issues.map((issue) => ({
        id: issue.id,
        latitude: issue.latitude,
        longitude: issue.longitude,
        count: 1,
        issues: [issue],
        dominantPriority: issue.priority,
        hasCriticalOrOverdue: issue.priority === 'Critical',
      }));
    }
    return clusterIssuesByGrid(issues, currentZoom);
  }, [issues, currentZoom, enableClustering, pickerMode]);

  const effectiveHeatmap = useMemo(() => {
    if (!showHeatmap) return [];
    if (heatmapPoints && heatmapPoints.length > 0) return heatmapPoints;
    return buildHeatmapCells(issues, currentZoom);
  }, [showHeatmap, heatmapPoints, issues, currentZoom]);

  const pickerIcon = useMemo(() => buildPickerIcon(), []);
  const userLocIcon = useMemo(() => buildUserLocationIcon(), []);

  return (
    <div
      data-testid="civic-leaflet-map"
      className={`relative w-full overflow-hidden rounded-xl border border-[#E2E8F0] bg-slate-100 ${heightClass}`}
    >
      <MapContainer
        center={pickedCoords ? [pickedCoords.lat, pickedCoords.lng] : center}
        zoom={zoom}
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <TileLayer url={DEFAULT_TILE_URL} attribution={DEFAULT_TILE_ATTRIBUTION} maxZoom={19} />

        <MapEventController
          center={center}
          zoom={zoom}
          pickedCoords={pickedCoords}
          flyToTarget={flyToTarget}
          pickerMode={pickerMode}
          onPickCoords={onPickCoords}
          onZoomChange={setCurrentZoom}
          onViewportChange={onViewportChange}
        />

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
                <div className="text-xs font-medium text-[#111827]">
                  Your current detected location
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
                      <span className="font-mono font-semibold text-[#64748B]">
                        {issue.complaintNumber}
                      </span>
                      <span className="font-semibold text-[#14532D]">{issue.status}</span>
                    </div>
                    {issue.imageUrls?.[0] && (
                      <img
                        src={issue.imageUrls[0]}
                        alt={issue.title}
                        className="h-24 w-full rounded-md object-cover"
                      />
                    )}
                    <div className="text-[13px] font-semibold leading-snug text-[#111827]">
                      {issue.title}
                    </div>
                    <div className="text-[11px] text-[#64748B]">
                      {issue.categoryName} · Priority: {issue.priority}
                    </div>
                    <div className="text-[11px] text-[#64748B]">
                      {issue.areaWard}
                      {issue.cityTown ? `, ${issue.cityTown}` : ''} · {formatIstDate(issue.createdAt)}
                    </div>
                    <Link
                      to={`/issues/${issue.id}`}
                      className="inline-block rounded-md bg-[#14532D] px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      View Details
                    </Link>
                  </div>
                </Popup>
              </Marker>
            );
          })}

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
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-medium text-[#111827] shadow-sm">
          Click anywhere on the map or drag the pin to set exact coordinates
        </div>
      )}
    </div>
  );
}
