import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { CivicIssue, IssueStatus } from '../types/civic';

const STATUS_COLORS: Record<IssueStatus, string> = {
  Submitted: '#475569',
  'Under Review': '#D97706',
  Assigned: '#0284C7',
  'In Progress': '#10B981',
  Resolved: '#15803D',
  Verified: '#14532D',
  Reopened: '#DC2626',
};

const CATEGORY_GLYPHS: Record<string, string> = {
  'roads-potholes': 'R',
  streetlights: 'L',
  'water-drainage': 'W',
  'sanitation-waste': 'S',
  'parks-trees': 'P',
  'traffic-signals': 'T',
  'sidewalks-accessibility': 'A',
  'public-safety': '!',
};

function buildPinIcon(color: string, glyph: string, isSelected = false) {
  const size = isSelected ? 34 : 28;
  return L.divIcon({
    className: 'civictrack-marker-icon',
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2.5px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.28);display:flex;align-items:center;justify-content:center;color:#ffffff;font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:700;">${glyph}</div>`,
  });
}

interface CivicMapProps {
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
}

export function CivicMap({
  issues = [],
  selectedIssueId,
  onSelectIssue,
  pickerMode = false,
  pickedCoords = null,
  onPickCoords,
  center = [37.777, -122.418],
  zoom = 13,
  heightClass = 'h-[420px]',
  markerColorMode = 'status',
}: CivicMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const pickerMarkerRef = useRef<L.Marker | null>(null);
  const onPickRef = useRef(onPickCoords);
  const onSelectRef = useRef(onSelectIssue);

  onPickRef.current = onPickCoords;
  onSelectRef.current = onSelectIssue;

  // Mount Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    map.on('click', (ev: L.LeafletMouseEvent) => {
      if (pickerMode && onPickRef.current) {
        onPickRef.current({
          lat: Number(ev.latlng.lat.toFixed(6)),
          lng: Number(ev.latlng.lng.toFixed(6)),
        });
      }
    });

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      pickerMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync center when props change significantly (e.g., single-issue map or GPS locate)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (pickedCoords) {
      map.setView([pickedCoords.lat, pickedCoords.lng], Math.max(map.getZoom(), 14));
    }
  }, [pickedCoords]);

  // Render issue markers
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    issues.forEach((issue) => {
      const isSelected = issue.id === selectedIssueId;
      const glyph = CATEGORY_GLYPHS[issue.categoryId] ?? 'C';
      const color =
        markerColorMode === 'status'
          ? STATUS_COLORS[issue.status] ?? '#14532D'
          : isSelected
          ? '#10B981'
          : '#14532D';

      const marker = L.marker([issue.latitude, issue.longitude], {
        icon: buildPinIcon(color, glyph, isSelected),
      });

      const escapedTitle = issue.title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const escapedAddr = issue.locationAddress.replace(/</g, '&lt;').replace(/>/g, '&gt;');

      marker.bindPopup(
        `<div style="min-width:200px;font-family:'Plus Jakarta Sans',sans-serif;">
          <div style="font-family:'JetBrains Mono',monospace;font-size:11px;color:#64748B;">${issue.complaintNumber} · ${issue.status}</div>
          <div style="font-weight:600;font-size:13px;color:#111827;margin-top:4px;">${escapedTitle}</div>
          <div style="font-size:12px;color:#64748B;margin-top:2px;">${escapedAddr}</div>
        </div>`
      );

      marker.on('click', () => {
        onSelectRef.current?.(issue);
      });

      marker.addTo(group);
    });
  }, [issues, selectedIssueId, markerColorMode]);

  // Render picker marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickerMode) return;

    if (pickerMarkerRef.current) {
      pickerMarkerRef.current.remove();
      pickerMarkerRef.current = null;
    }

    if (pickedCoords) {
      const marker = L.marker([pickedCoords.lat, pickedCoords.lng], {
        icon: buildPinIcon('#14532D', '+', true),
        draggable: true,
      });
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onPickRef.current?.({
          lat: Number(pos.lat.toFixed(6)),
          lng: Number(pos.lng.toFixed(6)),
        });
      });
      marker.addTo(map);
      pickerMarkerRef.current = marker;
    }
  }, [pickerMode, pickedCoords]);

  return (
    <div
      data-testid="civic-leaflet-map"
      className={`relative w-full overflow-hidden rounded-xl border border-[#E2E8F0] bg-slate-100 ${heightClass}`}
    >
      <div ref={containerRef} className="h-full w-full" />
      {pickerMode && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-medium text-[#111827] shadow-sm">
          Click anywhere on the map or drag the pin to set exact coordinates
        </div>
      )}
    </div>
  );
}
