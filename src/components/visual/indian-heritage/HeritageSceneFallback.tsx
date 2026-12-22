import { useMemo } from 'react';
import {
  buildCurvedArcPath,
  buildIndiaOutlineSvgPath,
  INDIA_NETWORK_CITIES,
  INDIA_NETWORK_ROUTES,
  INDIA_VIEWBOX_HEIGHT,
  INDIA_VIEWBOX_WIDTH,
  projectIndiaLatLng,
} from '../indiaGeoNetwork';
import { ASHOKA_SPOKE_COUNT } from './heritageSceneBuilders';

export function HeritageSceneFallback({
  variant = 'hero',
  animate = true,
}: {
  variant?: 'hero' | 'auth' | 'subtle';
  animate?: boolean;
}) {
  const indiaPath = useMemo(() => buildIndiaOutlineSvgPath(), []);

  const cities = useMemo(
    () =>
      INDIA_NETWORK_CITIES.map((c) => ({
        ...c,
        ...projectIndiaLatLng(c.lat, c.lng),
      })),
    []
  );

  const routes = useMemo(() => {
    const map = new Map(cities.map((c) => [c.id, c]));
    return INDIA_NETWORK_ROUTES.map((r) => {
      const from = map.get(r.from);
      const to = map.get(r.to);
      if (!from || !to) return null;
      return {
        id: `${r.from}-${r.to}`,
        tone: r.tone,
        d: buildCurvedArcPath(from, to),
      };
    }).filter((r): r is NonNullable<typeof r> => r !== null);
  }, [cities]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[1] overflow-hidden select-none"
    >
      {/* Flowing saffron & India green ambient illumination */}
      <div
        className="absolute -left-20 -top-20 h-96 w-96 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(255,153,51,0.24), transparent 70%)' }}
      />
      <div
        className="absolute -bottom-24 right-10 h-96 w-96 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(19,136,8,0.20), transparent 70%)' }}
      />

      {/* Digital India silhouette & connected city network */}
      {variant === 'hero' && (
        <svg
          viewBox={`0 0 ${INDIA_VIEWBOX_WIDTH} ${INDIA_VIEWBOX_HEIGHT}`}
          className="absolute left-4 top-2 h-[92%] w-auto opacity-30 dark:opacity-35 sm:left-10"
          fill="none"
        >
          <defs>
            <linearGradient id="ct-bg-india-stroke" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FF9933" />
              <stop offset="50%" stopColor="#000080" />
              <stop offset="100%" stopColor="#138808" />
            </linearGradient>
          </defs>

          <path
            d={indiaPath}
            stroke="url(#ct-bg-india-stroke)"
            strokeWidth="2.4"
            strokeLinejoin="round"
            fill="rgba(255, 153, 51, 0.04)"
          />

          {routes.map((r, idx) => (
            <g key={r.id}>
              <path
                d={r.d}
                stroke={
                  r.tone === 'saffron' ? '#FF9933' : r.tone === 'green' ? '#138808' : '#000080'
                }
                strokeWidth="1.4"
                strokeOpacity="0.55"
                strokeDasharray="4 4"
              />
              {animate && (
                <circle
                  r="2.6"
                  fill={r.tone === 'green' ? '#138808' : '#FF9933'}
                  opacity="0.85"
                >
                  <animateMotion
                    dur={`${4 + (idx % 3)}s`}
                    begin={`${(idx * 0.4) % 2.5}s`}
                    repeatCount="indefinite"
                    path={r.d}
                  />
                </circle>
              )}
            </g>
          ))}

          {cities.map((c, idx) => (
            <circle
              key={c.id}
              cx={c.x}
              cy={c.y}
              r={c.primary ? 4.2 : 3.2}
              fill={idx % 2 === 0 ? '#FF9933' : '#138808'}
            />
          ))}
        </svg>
      )}

      {/* Subtle 24-spoke geometric motif (decorative only) */}
      {variant !== 'subtle' && (
        <svg
          viewBox="0 0 160 160"
          className={`absolute text-[var(--ct-brand)] dark:text-[var(--ct-accent)] ${
            variant === 'hero'
              ? 'right-8 top-6 h-60 w-60 opacity-[0.18] sm:h-72 sm:w-72'
              : 'right-4 bottom-4 h-36 w-36 opacity-[0.16]'
          }`}
          fill="none"
        >
          <circle cx="80" cy="80" r="68" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="80" cy="80" r="12" stroke="currentColor" strokeWidth="2" />
          {Array.from({ length: ASHOKA_SPOKE_COUNT }).map((_, idx) => (
            <line
              key={idx}
              x1="80"
              y1="12"
              x2="80"
              y2="80"
              stroke="currentColor"
              strokeWidth="1.2"
              transform={`rotate(${(idx * 360) / ASHOKA_SPOKE_COUNT} 80 80)`}
            />
          ))}
        </svg>
      )}

      {/* Subtle jaali lattice */}
      <div
        className="absolute inset-0 opacity-[0.06] dark:opacity-[0.08]"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
          backgroundSize: '26px 26px',
        }}
      />
    </div>
  );
}
