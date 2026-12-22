import { useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useThemePreferences } from '../../context/ThemePreferencesContext';
import { ASHOKA_SPOKE_COUNT } from './indian-heritage/heritageSceneBuilders';
import {
  buildCurvedArcPath,
  buildIndiaOutlineSvgPath,
  INDIA_NETWORK_CITIES,
  INDIA_NETWORK_ROUTES,
  INDIA_VIEWBOX_HEIGHT,
  INDIA_VIEWBOX_WIDTH,
  projectIndiaLatLng,
  type IndiaNetworkCity,
} from './indiaGeoNetwork';

export function IndiaCivicPulse() {
  const { language } = useLanguage();
  const { colorTheme, resolvedTheme, reducedMotion } = useThemePreferences();
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeCityId, setActiveCityId] = useState<string>('delhi');
  const [isVisible, setIsVisible] = useState(true);
  const [osReducedMotion, setOsReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setOsReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => setIsVisible(entries[0]?.isIntersecting ?? true),
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const animate = !reducedMotion && !osReducedMotion && isVisible;
  const isTricolour = colorTheme === 'tricolour';
  const isDark = resolvedTheme === 'dark';

  const palette = useMemo(() => {
    if (isTricolour) {
      return {
        saffron: '#FF9933',
        green: isDark ? '#22C55E' : '#138808',
        navy: isDark ? '#60A5FA' : '#000080',
        ivory: isDark ? '#0D1528' : '#FFFCF5',
        sandstone: isDark ? '#15203B' : '#F7F5EF',
        outlineFill: isDark ? 'rgba(18, 28, 52, 0.78)' : 'rgba(255, 252, 245, 0.88)',
      };
    }
    return {
      saffron: 'var(--ct-accent)',
      green: 'var(--ct-secondary)',
      navy: 'var(--ct-brand)',
      ivory: 'var(--ct-surface)',
      sandstone: 'var(--ct-surface-subtle)',
      outlineFill: isDark ? 'rgba(15, 23, 42, 0.65)' : 'rgba(255, 255, 255, 0.84)',
    };
  }, [isTricolour, isDark]);

  const indiaPath = useMemo(() => buildIndiaOutlineSvgPath(), []);

  const cityCoords = useMemo(() => {
    const map = new Map<string, IndiaNetworkCity & { x: number; y: number }>();
    for (const city of INDIA_NETWORK_CITIES) {
      const pt = projectIndiaLatLng(city.lat, city.lng);
      map.set(city.id, { ...city, ...pt });
    }
    return map;
  }, []);

  const routes = useMemo(() => {
    return INDIA_NETWORK_ROUTES.map((route) => {
      const from = cityCoords.get(route.from);
      const to = cityCoords.get(route.to);
      if (!from || !to) return null;
      return {
        ...route,
        id: `${route.from}-${route.to}`,
        d: buildCurvedArcPath(from, to),
        isHighlighted: route.from === activeCityId || route.to === activeCityId,
      };
    }).filter((r): r is NonNullable<typeof r> => r !== null);
  }, [cityCoords, activeCityId]);

  const activeCity = cityCoords.get(activeCityId) ?? cityCoords.get('delhi');

  return (
    <div
      ref={containerRef}
      className="relative flex h-[380px] w-full flex-col justify-between overflow-hidden rounded-xl border border-[var(--ct-border)] lg:h-full lg:min-h-[480px]"
      style={{
        background: `radial-gradient(circle at 22% 18%, color-mix(in srgb, ${palette.saffron} 14%, transparent), transparent 52%), radial-gradient(circle at 82% 84%, color-mix(in srgb, ${palette.green} 14%, transparent), transparent 54%), linear-gradient(160deg, ${palette.ivory} 0%, ${palette.sandstone} 100%)`,
      }}
    >
      {/* Subtle jaali lattice backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06] dark:opacity-[0.09]"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
          backgroundSize: '22px 22px',
        }}
      />

      {/* Header Pill */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-4 pt-3.5 sm:px-5">
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--ct-border)] bg-[var(--ct-surface)]/85 px-3 py-1 text-[11px] font-semibold text-[var(--ct-ink)] backdrop-blur-xs">
          <span
            className={`h-2 w-2 rounded-full ${animate ? 'animate-pulse' : ''}`}
            style={{ backgroundColor: palette.saffron }}
          />
          <span>
            {language === 'hi'
              ? 'भारत का जुड़ा नागरिक नेटवर्क'
              : "India's Connected Civic Network"}
          </span>
        </div>

        <span className="rounded-full border border-[var(--ct-border)] bg-[var(--ct-surface)]/75 px-2.5 py-0.5 text-[10px] font-medium text-[var(--ct-muted)] backdrop-blur-xs">
          {language === 'hi' ? 'सांकेतिक मानचित्र · 28 राज्य व 8 UT' : 'Illustrative · 28 States & 8 UTs'}
        </span>
      </div>

      {/* Main India Outline & City Network SVG */}
      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-2 py-1">
        <svg
          viewBox={`0 0 ${INDIA_VIEWBOX_WIDTH} ${INDIA_VIEWBOX_HEIGHT}`}
          role="img"
          aria-label={
            language === 'hi'
              ? 'प्रमुख भारतीय शहरों को जोड़ता नागरिक नेटवर्क चित्रण'
              : 'Illustrative civic network connecting major Indian cities'
          }
          className="h-full max-h-[385px] w-full max-w-[430px] select-none"
        >
          <defs>
            <linearGradient id="ct-india-tricolour-stroke" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={palette.saffron} />
              <stop offset="50%" stopColor={isDark ? '#E2E8F0' : palette.navy} stopOpacity="0.82" />
              <stop offset="100%" stopColor={palette.green} />
            </linearGradient>

            <linearGradient id="ct-india-glow-fill" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={palette.saffron} stopOpacity={isDark ? '0.16' : '0.14'} />
              <stop offset="50%" stopColor={isDark ? '#94A3B8' : '#FFFFFF'} stopOpacity={isDark ? '0.07' : '0.45'} />
              <stop offset="100%" stopColor={palette.green} stopOpacity={isDark ? '0.16' : '0.13'} />
            </linearGradient>

            <filter id="ct-node-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Restrained 24-spoke Ashoka Chakra geometric motif behind central India */}
          <g
            transform="translate(262, 306)"
            opacity={isDark ? 0.16 : 0.12}
            className="pointer-events-none"
          >
            <circle cx="0" cy="0" r="108" fill="none" stroke={palette.navy} strokeWidth="1.6" />
            <circle cx="0" cy="0" r="18" fill="none" stroke={palette.navy} strokeWidth="1.4" />
            {Array.from({ length: ASHOKA_SPOKE_COUNT }).map((_, i) => (
              <line
                key={i}
                x1="0"
                y1="-18"
                x2="0"
                y2="-108"
                stroke={palette.navy}
                strokeWidth="1"
                transform={`rotate(${(i * 360) / ASHOKA_SPOKE_COUNT})`}
              />
            ))}
          </g>

          {/* Soft India ambient halo */}
          <path
            d={indiaPath}
            fill="url(#ct-india-glow-fill)"
            stroke="url(#ct-india-tricolour-stroke)"
            strokeWidth="7"
            strokeLinejoin="round"
            opacity="0.22"
          />

          {/* Main India geographical outline */}
          <path
            d={indiaPath}
            fill={palette.outlineFill}
            stroke="url(#ct-india-tricolour-stroke)"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />

          {/* Animated Inter-City Connection Arcs */}
          <g fill="none" strokeLinecap="round">
            {routes.map((route, idx) => {
              const strokeColor =
                route.tone === 'saffron'
                  ? palette.saffron
                  : route.tone === 'green'
                  ? palette.green
                  : palette.navy;
              return (
                <g key={route.id}>
                  <path
                    id={`ct-route-${route.id}`}
                    d={route.d}
                    stroke={strokeColor}
                    strokeWidth={route.isHighlighted ? 2.2 : 1.35}
                    strokeOpacity={route.isHighlighted ? 0.85 : 0.42}
                    strokeDasharray="4 4"
                  />
                  {animate && (
                    <circle r={route.isHighlighted ? 3.2 : 2.3} fill={strokeColor} opacity="0.92">
                      <animateMotion
                        dur={`${3.6 + (idx % 4) * 0.75}s`}
                        begin={`${(idx * 0.45) % 3}s`}
                        repeatCount="indefinite"
                        path={route.d}
                      />
                    </circle>
                  )}
                </g>
              );
            })}
          </g>

          {/* Verified City Nodes & Labels */}
          {Array.from(cityCoords.values()).map((city, idx) => {
            const isSelected = city.id === activeCityId;
            const nodeColor =
              idx % 3 === 0 ? palette.saffron : idx % 3 === 1 ? palette.navy : palette.green;
            const label = language === 'hi' ? city.nameHi : city.name;

            return (
              <g
                key={city.id}
                transform={`translate(${city.x}, ${city.y})`}
                className="cursor-pointer focus:outline-none"
                tabIndex={0}
                role="button"
                aria-label={`${city.name} (${city.lat.toFixed(2)}°N, ${city.lng.toFixed(2)}°E)`}
                onMouseEnter={() => setActiveCityId(city.id)}
                onFocus={() => setActiveCityId(city.id)}
                onClick={() => setActiveCityId(city.id)}
              >
                {/* Invisible hit target for easy touch/hover */}
                <circle r="16" fill="transparent" />

                {/* Subtle pulse ring */}
                {animate && (
                  <circle
                    r={isSelected ? 12 : 8}
                    fill="none"
                    stroke={nodeColor}
                    strokeWidth="1.4"
                    opacity="0.55"
                  >
                    <animate
                      attributeName="r"
                      values={isSelected ? '5;16' : '4;12'}
                      dur="2.6s"
                      begin={`${(idx * 0.35) % 2}s`}
                      repeatCount="indefinite"
                    />
                    <animate
                      attributeName="opacity"
                      values="0.7;0"
                      dur="2.6s"
                      begin={`${(idx * 0.35) % 2}s`}
                      repeatCount="indefinite"
                    />
                  </circle>
                )}

                {/* Core glowing city node */}
                <circle
                  r={isSelected ? 5.5 : 4.2}
                  fill={nodeColor}
                  stroke={isDark ? '#0F172A' : '#FFFFFF'}
                  strokeWidth="1.8"
                  filter="url(#ct-node-glow)"
                />

                {/* City label (hide secondary labels on smallest viewports via class) */}
                <text
                  x={city.labelDx}
                  y={city.labelDy}
                  textAnchor={city.labelAnchor}
                  className={`font-sans text-[11px] font-semibold transition-opacity ${
                    city.primary || isSelected ? 'opacity-100' : 'hidden sm:inline opacity-85'
                  }`}
                  fill={isDark ? '#F1F5F9' : '#172033'}
                  stroke={isDark ? '#0D1528' : '#FFFCF5'}
                  strokeWidth="3"
                  paintOrder="stroke"
                >
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Bottom City Coordinate Strip */}
      {activeCity && (
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ct-border)] bg-[var(--ct-surface)]/80 px-4 py-2 text-[11px] backdrop-blur-xs sm:px-5">
          <div className="flex items-center gap-2 font-medium text-[var(--ct-ink)]">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: palette.green }}
            />
            <span>{language === 'hi' ? activeCity.nameHi : activeCity.name}</span>
            <span className="font-mono text-[10px] text-[var(--ct-muted)]">
              {activeCity.lat.toFixed(2)}°N, {activeCity.lng.toFixed(2)}°E
            </span>
          </div>
          <span className="text-[10px] text-[var(--ct-muted)]">
            {language === 'hi' ? 'शहर चुनने के लिए होवर या टैप करें' : 'Hover or tap a city node'}
          </span>
        </div>
      )}
    </div>
  );
}
