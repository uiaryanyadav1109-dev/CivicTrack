import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useThemePreferences } from '../../context/ThemePreferencesContext';
import { ASHOKA_SPOKE_COUNT } from './indian-heritage/heritageSceneBuilders';

/**
 * "India — Heritage Meets the Future" Hero Artwork.
 * Refined architectural composition with zero map outlines, zero city nodes, and zero visual clutter.
 */
export function IndiaHeritageFutureArt() {
  const { language } = useLanguage();
  const { colorTheme, resolvedTheme, reducedMotion } = useThemePreferences();
  const containerRef = useRef<HTMLDivElement>(null);
  const parallaxRef = useRef<SVGGElement>(null);
  const [osReducedMotion, setOsReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setOsReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const animate = !reducedMotion && !osReducedMotion;

  useEffect(() => {
    const el = containerRef.current;
    const layer = parallaxRef.current;
    if (!el || !layer || !animate) return;

    let rafId = 0;
    let targetX = 0;
    let targetY = 0;

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rect = el.getBoundingClientRect();
      targetX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 10;
      targetY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 8;
      if (!rafId) {
        rafId = window.requestAnimationFrame(() => {
          layer.style.transform = `translate3d(${targetX.toFixed(1)}px, ${targetY.toFixed(1)}px, 0)`;
          rafId = 0;
        });
      }
    };

    const onPointerLeave = () => {
      layer.style.transform = 'translate3d(0px, 0px, 0)';
    };

    el.addEventListener('pointermove', onPointerMove, { passive: true });
    el.addEventListener('pointerleave', onPointerLeave, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [animate]);

  const isTricolour = colorTheme === 'tricolour';
  const isDark = resolvedTheme === 'dark';

  const saffron = isTricolour ? '#FF9933' : 'var(--ct-accent)';
  const green = isTricolour ? (isDark ? '#22C55E' : '#138808') : 'var(--ct-secondary)';
  const navy = isTricolour ? (isDark ? '#93C5FD' : '#000080') : 'var(--ct-brand)';

  const surfaceBg = isTricolour
    ? isDark
      ? 'linear-gradient(160deg, #0B1224 0%, #121D36 100%)'
      : 'linear-gradient(160deg, #FFFCF5 0%, #F7F3E8 100%)'
    : 'linear-gradient(160deg, var(--ct-surface) 0%, var(--ct-surface-subtle) 100%)';

  const archOuterFill = isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(194, 164, 124, 0.16)';
  const archOuterStroke = isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(180, 146, 102, 0.34)';
  const archInnerFill = isDark ? 'rgba(15, 23, 42, 0.55)' : 'rgba(255, 255, 255, 0.72)';
  const archInnerStroke = isDark ? 'rgba(226, 232, 240, 0.16)' : 'rgba(180, 146, 102, 0.26)';

  return (
    <div
      ref={containerRef}
      className="relative flex h-[360px] w-full flex-col justify-between overflow-hidden rounded-2xl border border-[var(--ct-border)] shadow-[var(--shadow-card)] sm:h-[420px] lg:h-[470px]"
      style={{ background: surfaceBg }}
    >
      {/* Precision 2px top tricolour / brand accent bar */}
      <div
        aria-hidden="true"
        className="h-[2.5px] w-full shrink-0"
        style={{
          background: isTricolour
            ? `linear-gradient(90deg, ${saffron} 0%, #FFFFFF 50%, ${green} 100%)`
            : 'var(--ct-gradient-brand)',
        }}
      />

      {/* Minimalist header strip */}
      <div className="relative z-10 flex items-center justify-between px-5 pt-3.5">
        <span className="text-[11px] font-semibold tracking-wide text-[var(--ct-ink)] opacity-85">
          {language === 'hi' ? 'भारत · विरासत और नागरिक भविष्य' : 'India · Heritage & Civic Future'}
        </span>
        <span className="rounded-full border border-[var(--ct-border)] bg-[var(--ct-surface)]/80 px-2.5 py-0.5 font-mono text-[10px] font-medium text-[var(--ct-muted)] backdrop-blur-xs">
          28 States · 8 UTs
        </span>
      </div>

      {/* Architectural SVG Composition */}
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4">
        <svg
          viewBox="0 0 560 360"
          aria-hidden="true"
          className="h-full max-h-[340px] w-full select-none"
          fill="none"
        >
          <defs>
            <radialGradient id="ct-hero-saffron-glow" cx="25%" cy="22%" r="55%">
              <stop offset="0%" stopColor={saffron} stopOpacity={isDark ? '0.20' : '0.16'} />
              <stop offset="100%" stopColor={saffron} stopOpacity="0" />
            </radialGradient>
            <radialGradient id="ct-hero-green-glow" cx="78%" cy="80%" r="55%">
              <stop offset="0%" stopColor={green} stopOpacity={isDark ? '0.18' : '0.14'} />
              <stop offset="100%" stopColor={green} stopOpacity="0" />
            </radialGradient>
            <pattern id="ct-jaali-pattern" width="16" height="16" patternUnits="userSpaceOnUse">
              <path
                d="M8 1 L15 8 L8 15 L1 8 Z"
                stroke={isDark ? '#94A3B8' : '#A6865B'}
                strokeWidth="0.7"
                strokeOpacity={isDark ? '0.20' : '0.22'}
              />
            </pattern>
            <clipPath id="ct-central-arch-clip">
              <path d="M180 340 V175 A100 100 0 0 1 380 175 V340 Z" />
            </clipPath>
          </defs>

          {/* Soft ambient lighting */}
          <rect x="0" y="0" width="560" height="360" fill="url(#ct-hero-saffron-glow)" />
          <rect x="0" y="0" width="560" height="360" fill="url(#ct-hero-green-glow)" />

          {/* Architectural Layer with subtle pointer parallax */}
          <g
            ref={parallaxRef}
            className="transition-transform duration-300 ease-out will-change-transform"
          >
            {/* Flanking classical colonnade / stepped skyline silhouettes */}
            <g stroke={archOuterStroke} strokeWidth="1" fill={archOuterFill}>
              <path d="M46 340 V195 A34 34 0 0 1 114 195 V340 Z" />
              <path d="M114 340 V155 A38 38 0 0 1 190 155 V340 Z" />
              <path d="M370 340 V155 A38 38 0 0 1 446 155 V340 Z" />
              <path d="M446 340 V195 A34 34 0 0 1 514 195 V340 Z" />
            </g>

            {/* Central Grand Sandstone & Marble Jharokha Arch */}
            <path
              d="M162 340 V172 A118 118 0 0 1 398 172 V340 Z"
              fill={archOuterFill}
              stroke={archOuterStroke}
              strokeWidth="1.2"
            />
            <path
              d="M180 340 V175 A100 100 0 0 1 380 175 V340 Z"
              fill={archInnerFill}
              stroke={archInnerStroke}
              strokeWidth="1"
            />

            {/* Delicate Jaali Lattice clipped cleanly inside central arch */}
            <rect
              x="180"
              y="70"
              width="200"
              height="270"
              fill="url(#ct-jaali-pattern)"
              clipPath="url(#ct-central-arch-clip)"
            />

            {/* Horizon baseline */}
            <line
              x1="32"
              y1="340"
              x2="528"
              y2="340"
              stroke={archOuterStroke}
              strokeWidth="1.2"
            />

            {/* Restrained sweeping Saffron & India Green architectural hairline arcs */}
            <path
              d="M36 296 Q175 232 280 264 T524 224"
              stroke={saffron}
              strokeWidth="1.6"
              strokeOpacity="0.65"
              strokeLinecap="round"
            />
            <path
              d="M36 314 Q195 268 310 294 T524 268"
              stroke={green}
              strokeWidth="1.6"
              strokeOpacity="0.6"
              strokeLinecap="round"
            />
          </g>

          {/* Precision 24-Spoke Ashoka Chakra-Inspired Geometric Centerpiece */}
          <g transform="translate(280, 174)">
            {/* Subtle concentric orbital hairlines */}
            <circle
              cx="0"
              cy="0"
              r="116"
              stroke={navy}
              strokeOpacity="0.16"
              strokeWidth="1"
              strokeDasharray="3 6"
            />
            <circle cx="0" cy="0" r="96" stroke={navy} strokeOpacity="0.22" strokeWidth="1" />

            {/* Rotating 24-spoke precision wheel */}
            <g className={animate ? 'animate-[spin_64s_linear_infinite]' : ''}>
              <circle cx="0" cy="0" r="76" stroke={navy} strokeWidth="3.2" strokeOpacity="0.88" />
              <circle cx="0" cy="0" r="70" stroke={navy} strokeWidth="0.9" strokeOpacity="0.4" />
              <circle cx="0" cy="0" r="15" stroke={navy} strokeWidth="2.2" strokeOpacity="0.88" />
              <circle cx="0" cy="0" r="5" fill={navy} fillOpacity="0.9" />
              {Array.from({ length: ASHOKA_SPOKE_COUNT }).map((_, i) => (
                <line
                  key={i}
                  x1="0"
                  y1="-15"
                  x2="0"
                  y2="-75"
                  stroke={navy}
                  strokeWidth="1.35"
                  strokeOpacity="0.84"
                  strokeLinecap="round"
                  transform={`rotate(${(i * 360) / ASHOKA_SPOKE_COUNT})`}
                />
              ))}
            </g>
          </g>
        </svg>
      </div>

      {/* Clean bottom caption */}
      <div className="relative z-10 flex items-center justify-between border-t border-[var(--ct-border)] bg-[var(--ct-surface)]/75 px-5 py-2.5 text-[11px] backdrop-blur-xs">
        <span className="font-medium text-[var(--ct-muted)]">
          {language === 'hi'
            ? 'पारदर्शी नागरिक शिकायत व समाधान मंच'
            : 'Transparent Civic Issue & Resolution Platform'}
        </span>
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: saffron }} />
          <span className="h-2 w-2 rounded-full border border-[var(--ct-border)] bg-white" />
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: green }} />
        </div>
      </div>
    </div>
  );
}
