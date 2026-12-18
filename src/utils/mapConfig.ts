export type BasemapId = 'street' | 'light' | 'dark' | 'terrain' | 'satellite' | 'hybrid';

export type SelectableMapStyle = 'street' | 'light' | 'dark' | 'terrain' | 'satellite' | 'hybrid';

export interface BasemapPreset {
  id: BasemapId;
  label: string;
  shortLabel: string;
  description: string;
  url: string;
  attribution: string;
  maxZoom: number;
  tileSize: 256 | 512;
  zoomOffset: 0 | -1;
  overlayUrl?: string;
  overlayAttribution?: string;
  isNativeDark: boolean;
  isFallback: boolean;
}

export const DEFAULT_OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const DEFAULT_OSM_ATTRIBUTION = '&copy; OpenStreetMap contributors';
export const DEFAULT_CARTO_LIGHT_URL =
  'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png';
export const DEFAULT_CARTO_DARK_URL =
  'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png';
export const DEFAULT_CARTO_ATTRIBUTION =
  '&copy; OpenStreetMap contributors &copy; CARTO';
export const DEFAULT_OPENTOPO_URL = 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';
export const DEFAULT_OPENTOPO_ATTRIBUTION =
  'Map data: &copy; OpenStreetMap contributors, SRTM | Style: &copy; OpenTopoMap';
export const DEFAULT_ESRI_SATELLITE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
export const DEFAULT_ESRI_SATELLITE_ATTRIBUTION =
  'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics';
export const DEFAULT_ESRI_HYBRID_LABELS_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
export const MAPTILER_OSM_ATTRIBUTION =
  '&copy; <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener noreferrer">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>';
export const MAPTILER_SATELLITE_ATTRIBUTION =
  '&copy; <a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener noreferrer">MapTiler</a> &copy; CNES / Airbus DS';

export const BASEMAP_STORAGE_KEY = 'civictrack_selected_basemap';

const PLACEHOLDER_KEYS = new Set([
  'your_maptiler_api_key',
  'my_maptiler_key',
  'maptiler_api_key',
  'replace_me',
  'changeme',
]);

export function readViteMapEnv(
  key: string,
  envOverride?: Record<string, string | undefined>
): string | undefined {
  if (envOverride) {
    const val = envOverride[key];
    return typeof val === 'string' && val.trim() ? val.trim() : undefined;
  }
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const val = metaEnv?.[key];
    return typeof val === 'string' && val.trim() ? val.trim() : undefined;
  } catch {
    return undefined;
  }
}

export function isValidMapTilerKey(key?: string): key is string {
  if (!key) return false;
  const trimmed = key.trim();
  if (!trimmed) return false;
  return !PLACEHOLDER_KEYS.has(trimmed.toLowerCase());
}

export function isMapTilerUrl(url: string): boolean {
  try {
    const cleaned = url
      .replace('{s}', 'a')
      .replace('{z}', '1')
      .replace('{x}', '1')
      .replace('{y}', '1');
    const parsed = new URL(cleaned);
    return parsed.hostname === 'api.maptiler.com' || parsed.hostname.endsWith('.maptiler.com');
  } catch {
    return false;
  }
}

export function appendMapTilerKey(url: string, apiKey: string): string {
  if (!isMapTilerUrl(url)) return url;
  if (/[?&]key=/.test(url)) return url;
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}key=${encodeURIComponent(apiKey)}`;
}

export function getTileGeometryForUrl(url: string): { tileSize: 256 | 512; zoomOffset: 0 | -1 } {
  if (isMapTilerUrl(url) && !url.includes('/256/')) {
    return { tileSize: 512, zoomOffset: -1 };
  }
  return { tileSize: 256, zoomOffset: 0 };
}

function resolveStyleEndpoint(params: {
  configuredUrl?: string;
  defaultMapTilerUrl: string;
  fallbackUrl: string;
  fallbackAttribution: string;
  mapTilerKey?: string;
  mapTilerAttribution: string;
}): {
  url: string;
  attribution: string;
  tileSize: 256 | 512;
  zoomOffset: 0 | -1;
  isMapTiler: boolean;
  isFallback: boolean;
} {
  const {
    configuredUrl,
    defaultMapTilerUrl,
    fallbackUrl,
    fallbackAttribution,
    mapTilerKey,
    mapTilerAttribution,
  } = params;

  const candidateUrl = configuredUrl || defaultMapTilerUrl;

  if (isMapTilerUrl(candidateUrl)) {
    if (isValidMapTilerKey(mapTilerKey)) {
      const urlWithKey = appendMapTilerKey(candidateUrl, mapTilerKey);
      const geometry = getTileGeometryForUrl(urlWithKey);
      return {
        url: urlWithKey,
        attribution: mapTilerAttribution,
        ...geometry,
        isMapTiler: true,
        isFallback: false,
      };
    }

    const fallbackGeometry = getTileGeometryForUrl(fallbackUrl);
    return {
      url: fallbackUrl,
      attribution: fallbackAttribution,
      ...fallbackGeometry,
      isMapTiler: false,
      isFallback: true,
    };
  }

  const geometry = getTileGeometryForUrl(candidateUrl);
  return {
    url: candidateUrl,
    attribution: fallbackAttribution,
    ...geometry,
    isMapTiler: false,
    isFallback: false,
  };
}

export function createBasemapPresets(
  envOverride?: Record<string, string | undefined>
): Record<BasemapId, BasemapPreset> {
  const rawMapTilerKey = readViteMapEnv('VITE_MAPTILER_KEY', envOverride);
  const mapTilerKey = isValidMapTilerKey(rawMapTilerKey) ? rawMapTilerKey : undefined;

  const rawDefaultUrl = readViteMapEnv('VITE_MAP_TILE_URL', envOverride);
  const rawDefaultAttribution =
    readViteMapEnv('VITE_MAP_TILE_ATTRIBUTION', envOverride) || DEFAULT_OSM_ATTRIBUTION;

  const fallbackBaseUrl =
    rawDefaultUrl && (!isMapTilerUrl(rawDefaultUrl) || mapTilerKey)
      ? rawDefaultUrl && isMapTilerUrl(rawDefaultUrl) && mapTilerKey
        ? appendMapTilerKey(rawDefaultUrl, mapTilerKey)
        : rawDefaultUrl
      : DEFAULT_OSM_TILE_URL;

  const fallbackBaseAttribution =
    rawDefaultUrl && isMapTilerUrl(rawDefaultUrl) && !mapTilerKey
      ? DEFAULT_OSM_ATTRIBUTION
      : rawDefaultAttribution;

  const streetEndpoint = resolveStyleEndpoint({
    configuredUrl: rawDefaultUrl,
    defaultMapTilerUrl: DEFAULT_OSM_TILE_URL,
    fallbackUrl: DEFAULT_OSM_TILE_URL,
    fallbackAttribution: fallbackBaseAttribution,
    mapTilerKey,
    mapTilerAttribution: MAPTILER_OSM_ATTRIBUTION,
  });

  const lightEndpoint = resolveStyleEndpoint({
    configuredUrl: readViteMapEnv('VITE_MAP_LIGHT_TILE_URL', envOverride),
    defaultMapTilerUrl: 'https://api.maptiler.com/maps/streets-v2/{z}/{x}/{y}.png',
    fallbackUrl: DEFAULT_CARTO_LIGHT_URL,
    fallbackAttribution: DEFAULT_CARTO_ATTRIBUTION,
    mapTilerKey,
    mapTilerAttribution: MAPTILER_OSM_ATTRIBUTION,
  });

  const darkEndpoint = resolveStyleEndpoint({
    configuredUrl: readViteMapEnv('VITE_MAP_DARK_TILE_URL', envOverride),
    defaultMapTilerUrl: 'https://api.maptiler.com/maps/dataviz-dark/{z}/{x}/{y}.png',
    fallbackUrl: DEFAULT_CARTO_DARK_URL,
    fallbackAttribution: DEFAULT_CARTO_ATTRIBUTION,
    mapTilerKey,
    mapTilerAttribution: MAPTILER_OSM_ATTRIBUTION,
  });

  const terrainEndpoint = resolveStyleEndpoint({
    configuredUrl: readViteMapEnv('VITE_MAP_TERRAIN_TILE_URL', envOverride),
    defaultMapTilerUrl: 'https://api.maptiler.com/maps/topo-v2/{z}/{x}/{y}.png',
    fallbackUrl: DEFAULT_OPENTOPO_URL,
    fallbackAttribution: DEFAULT_OPENTOPO_ATTRIBUTION,
    mapTilerKey,
    mapTilerAttribution: MAPTILER_OSM_ATTRIBUTION,
  });

  const satelliteEndpoint = resolveStyleEndpoint({
    configuredUrl: readViteMapEnv('VITE_MAP_SATELLITE_TILE_URL', envOverride),
    defaultMapTilerUrl: 'https://api.maptiler.com/tiles/satellite-v2/{z}/{x}/{y}.jpg',
    fallbackUrl: DEFAULT_ESRI_SATELLITE_URL,
    fallbackAttribution: DEFAULT_ESRI_SATELLITE_ATTRIBUTION,
    mapTilerKey,
    mapTilerAttribution: MAPTILER_SATELLITE_ATTRIBUTION,
  });

  const hybridEndpoint = resolveStyleEndpoint({
    configuredUrl: readViteMapEnv('VITE_MAP_HYBRID_TILE_URL', envOverride),
    defaultMapTilerUrl: 'https://api.maptiler.com/maps/hybrid/{z}/{x}/{y}.jpg',
    fallbackUrl: DEFAULT_ESRI_SATELLITE_URL,
    fallbackAttribution: DEFAULT_ESRI_SATELLITE_ATTRIBUTION,
    mapTilerKey,
    mapTilerAttribution: MAPTILER_OSM_ATTRIBUTION,
  });

  const configuredHybridLabels = readViteMapEnv('VITE_MAP_HYBRID_LABELS_URL', envOverride);
  const hybridOverlayUrl =
    configuredHybridLabels && (!isMapTilerUrl(configuredHybridLabels) || mapTilerKey)
      ? isMapTilerUrl(configuredHybridLabels) && mapTilerKey
        ? appendMapTilerKey(configuredHybridLabels, mapTilerKey)
        : configuredHybridLabels
      : hybridEndpoint.isFallback
      ? DEFAULT_ESRI_HYBRID_LABELS_URL
      : undefined;

  return {
    street: {
      id: 'street',
      label: 'Street (OpenStreetMap)',
      shortLabel: 'Street',
      description: 'Standard OpenStreetMap street layer',
      url: streetEndpoint.url,
      attribution: streetEndpoint.attribution,
      maxZoom: 19,
      tileSize: streetEndpoint.tileSize,
      zoomOffset: streetEndpoint.zoomOffset,
      isNativeDark: false,
      isFallback: streetEndpoint.isFallback,
    },
    light: {
      id: 'light',
      label: 'Light',
      shortLabel: 'Light',
      description: 'Clean daytime street map',
      url: lightEndpoint.url,
      attribution: lightEndpoint.attribution,
      maxZoom: 19,
      tileSize: lightEndpoint.tileSize,
      zoomOffset: lightEndpoint.zoomOffset,
      isNativeDark: false,
      isFallback: lightEndpoint.isFallback,
    },
    dark: {
      id: 'dark',
      label: 'Dark',
      shortLabel: 'Dark',
      description: 'Low-glare dark operational map',
      url: darkEndpoint.url,
      attribution: darkEndpoint.attribution,
      maxZoom: 19,
      tileSize: darkEndpoint.tileSize,
      zoomOffset: darkEndpoint.zoomOffset,
      isNativeDark:
        darkEndpoint.isMapTiler ||
        !darkEndpoint.isFallback ||
        darkEndpoint.url === DEFAULT_CARTO_DARK_URL,
      isFallback: darkEndpoint.isFallback,
    },
    terrain: {
      id: 'terrain',
      label: 'Terrain',
      shortLabel: 'Terrain',
      description: 'Topographic elevation and contours',
      url: terrainEndpoint.url,
      attribution: terrainEndpoint.attribution,
      maxZoom: 18,
      tileSize: terrainEndpoint.tileSize,
      zoomOffset: terrainEndpoint.zoomOffset,
      isNativeDark: false,
      isFallback: terrainEndpoint.isFallback,
    },
    satellite: {
      id: 'satellite',
      label: 'Satellite',
      shortLabel: 'Satellite',
      description: 'High-resolution aerial imagery',
      url: satelliteEndpoint.url,
      attribution: satelliteEndpoint.attribution,
      maxZoom: 19,
      tileSize: satelliteEndpoint.tileSize,
      zoomOffset: satelliteEndpoint.zoomOffset,
      isNativeDark: false,
      isFallback: satelliteEndpoint.isFallback,
    },
    hybrid: {
      id: 'hybrid',
      label: 'Hybrid',
      shortLabel: 'Hybrid',
      description: 'Satellite imagery with street and place labels',
      url: hybridEndpoint.url,
      attribution: hybridEndpoint.attribution,
      maxZoom: 19,
      tileSize: hybridEndpoint.tileSize,
      zoomOffset: hybridEndpoint.zoomOffset,
      overlayUrl: hybridOverlayUrl,
      overlayAttribution: hybridOverlayUrl ? 'Labels &copy; Esri' : undefined,
      isNativeDark: false,
      isFallback: hybridEndpoint.isFallback,
    },
  };
}

export const BASEMAP_PRESETS: Record<BasemapId, BasemapPreset> = createBasemapPresets();

export const MAP_STYLE_SELECTOR_IDS: SelectableMapStyle[] = [
  'street',
  'light',
  'dark',
  'terrain',
  'satellite',
  'hybrid',
];

export function resolveBasemapPreset(
  requested: BasemapId | 'auto',
  resolvedTheme: 'light' | 'dark',
  presets: Record<BasemapId, BasemapPreset> = BASEMAP_PRESETS
): BasemapPreset {
  if (requested === 'auto') {
    return resolvedTheme === 'dark' ? presets.dark : presets.light;
  }
  return presets[requested] ?? presets.light;
}

export function readSavedBasemap(): BasemapId | 'auto' {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'auto';
    const raw = window.localStorage.getItem(BASEMAP_STORAGE_KEY);
    if (
      raw === 'auto' ||
      raw === 'street' ||
      raw === 'light' ||
      raw === 'dark' ||
      raw === 'terrain' ||
      raw === 'satellite' ||
      raw === 'hybrid'
    ) {
      return raw;
    }
    return 'auto';
  } catch {
    return 'auto';
  }
}

export function saveBasemapPreference(style: BasemapId | 'auto'): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(BASEMAP_STORAGE_KEY, style);
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}
