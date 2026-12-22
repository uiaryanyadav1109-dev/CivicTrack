import { lazy, Suspense, useEffect, useState } from 'react';
import { useThemePreferences } from '../../context/ThemePreferencesContext';
import { ASHOKA_SPOKE_COUNT } from './indian-heritage/heritageSceneBuilders';

const LazyIndiaHeritageArtCanvas = lazy(() => import('./IndiaHeritageArtCanvas'));

function HeritageArtFallback({
  isDark,
  isTricolour,
  animate,
}: {
  isDark: boolean;
  isTricolour: boolean;
  animate: boolean;
}) {
  const saffron = isTricolour ? '#FF9933' : 'var(--ct-accent)';
  const green = isTricolour ? (isDark ? '#22C55E' : '#138808') : 'var(--ct-secondary)';
  const navy = isTricolour ? (isDark ? '#60A5FA' : '#000080') : 'var(--ct-brand)';
  const sandstone = isDark ? 'rgba(59, 47, 42, 0.72)' : 'rgba(227, 207, 180, 0.8)';
  const marble = isDark ? 'rgba(30, 41, 59, 0.74)' : 'rgba(255, 252, 245, 0.88)';

  return (
    <svg
      viewBox="0 0 520 460"
      aria-hidden="true"
      className="h-full w-full select-none"
      fill="none"
    >
      <defs>
        <linearGradient id="ct-art-tricolour-arc" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={saffron} />
          <stop offset="50%" stopColor={isDark ? '#E2E8F0' : '#FFFFFF'} />
          <stop offset="100%" stopColor={green} />
        </linearGradient>
      </defs>

      {/* Abstract Indian architectural skyline silhouettes */}
      <g opacity="0.72">
        <rect x="64" y="210" width="38" height="190" rx="6" fill={sandstone} />
        <rect x="112" y="165" width="46" height="235" rx="8" fill={marble} />
        <rect x="364" y="175" width="44" height="225" rx="8" fill={marble} />
        <rect x="418" y="220" width="36" height="180" rx="6" fill={sandstone} />
      </g>

      {/* Layered sandstone & marble jharokha arches */}
      <path
        d="M150 400 V225 A110 110 0 0 1 370 225 V400 H336 V225 A76 76 0 0 0 184 225 V400 Z"
        fill={sandstone}
      />
      <path
        d="M188 400 V240 A72 72 0 0 1 332 240 V400 H306 V240 A46 46 0 0 0 214 240 V400 Z"
        fill={marble}
      />

      {/* Flowing Saffron, White, and India Green orbital ribbons */}
      <ellipse
        cx="260"
        cy="225"
        rx="195"
        ry="82"
        transform="rotate(-20 260 225)"
        stroke={saffron}
        strokeWidth="3.5"
        strokeOpacity="0.82"
      />
      <ellipse
        cx="260"
        cy="225"
        rx="184"
        ry="96"
        transform="rotate(18 260 225)"
        stroke="url(#ct-art-tricolour-arc)"
        strokeWidth="2.5"
        strokeOpacity="0.72"
      />
      <ellipse
        cx="260"
        cy="225"
        rx="202"
        ry="74"
        transform="rotate(38 260 225)"
        stroke={green}
        strokeWidth="3"
        strokeOpacity="0.75"
      />

      {/* Large 24-Spoke Ashoka Chakra-Inspired Geometric Centerpiece */}
      <g
        transform="translate(260, 210)"
        className={animate ? 'origin-center animate-[spin_42s_linear_infinite]' : ''}
      >
        <circle cx="0" cy="0" r="106" stroke={navy} strokeWidth="5.5" />
        <circle cx="0" cy="0" r="22" stroke={navy} strokeWidth="4" />
        <circle cx="0" cy="0" r="7" fill={navy} />
        {Array.from({ length: ASHOKA_SPOKE_COUNT }).map((_, i) => (
          <line
            key={i}
            x1="0"
            y1="-22"
            x2="0"
            y2="-106"
            stroke={navy}
            strokeWidth="2.2"
            transform={`rotate(${(i * 360) / ASHOKA_SPOKE_COUNT})`}
          />
        ))}
      </g>
    </svg>
  );
}

/**
 * "India — Heritage Meets the Future" Hero Artwork.
 * Contains zero map outlines, zero city markers, and zero geographic routes.
 */
export function IndiaHeritageFutureArt() {
  const { colorTheme, resolvedTheme, reducedMotion } = useThemePreferences();
  const [webglFailed, setWebglFailed] = useState(false);
  const [osReducedMotion, setOsReducedMotion] = useState(false);
  const [isCompact, setIsCompact] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setOsReducedMotion(Boolean(mq?.matches));
    const syncWidth = () => setIsCompact(window.innerWidth < 640);
    syncMotion();
    syncWidth();
    mq?.addEventListener('change', syncMotion);
    window.addEventListener('resize', syncWidth, { passive: true });
    return () => {
      mq?.removeEventListener('change', syncMotion);
      window.removeEventListener('resize', syncWidth);
    };
  }, []);

  const isTricolour = colorTheme === 'tricolour';
  const isDark = resolvedTheme === 'dark';
  const animate = !reducedMotion && !osReducedMotion;
  const useWebgl = animate && !webglFailed && !isCompact;

  return (
    <div
      aria-hidden="true"
      className="relative h-[360px] w-full overflow-hidden rounded-3xl border border-[var(--ct-border)] shadow-sm sm:h-[420px] lg:h-[480px]"
      style={{
        background: isTricolour
          ? isDark
            ? 'radial-gradient(circle at 22% 18%, rgba(255,153,51,0.22), transparent 52%), radial-gradient(circle at 82% 84%, rgba(19,136,8,0.20), transparent 55%), linear-gradient(155deg, #0b1224 0%, #15203b 100%)'
            : 'radial-gradient(circle at 22% 18%, rgba(255,153,51,0.20), transparent 52%), radial-gradient(circle at 82% 84%, rgba(19,136,8,0.16), transparent 55%), linear-gradient(155deg, #FFFCF5 0%, #F7F5EF 100%)'
          : 'radial-gradient(circle at 22% 18%, color-mix(in srgb, var(--ct-accent) 18%, transparent), transparent 52%), radial-gradient(circle at 82% 84%, color-mix(in srgb, var(--ct-secondary) 16%, transparent), transparent 55%), linear-gradient(155deg, var(--ct-surface) 0%, var(--ct-surface-subtle) 100%)',
      }}
    >
      {/* Subtle sandstone jaali lattice */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07] dark:opacity-[0.1]"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
          backgroundSize: '22px 22px',
        }}
      />

      {useWebgl ? (
        <Suspense
          fallback={
            <HeritageArtFallback isDark={isDark} isTricolour={isTricolour} animate={animate} />
          }
        >
          <LazyIndiaHeritageArtCanvas
            mode={resolvedTheme}
            isTricolour={isTricolour}
            onWebglError={() => setWebglFailed(true)}
          />
        </Suspense>
      ) : (
        <HeritageArtFallback isDark={isDark} isTricolour={isTricolour} animate={animate} />
      )}
    </div>
  );
}
