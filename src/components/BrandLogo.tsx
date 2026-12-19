import type { HTMLAttributes } from 'react';

export type BrandLogoVariant = 'primary' | 'compact' | 'icon' | 'tagline';
export type BrandLogoSurface = 'auto' | 'light' | 'dark' | 'monochrome';

interface BrandLogoProps extends HTMLAttributes<HTMLDivElement> {
  variant?: BrandLogoVariant;
  surface?: BrandLogoSurface;
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
}

export function BrandMark({
  surface = 'auto',
  className = 'h-8 w-8',
  animated = false,
}: {
  surface?: BrandLogoSurface;
  className?: string;
  animated?: boolean;
}) {
  const isMono = surface === 'monochrome';

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="CivicTrack India symbol"
      className={`shrink-0 transition-transform duration-200 ${
        animated ? 'hover:scale-105' : ''
      } ${className}`}
    >
      <defs>
        <linearGradient id="ct-logo-grad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--ct-brand, #312E81)" />
          <stop offset="55%" stopColor="var(--ct-accent, #7C3AED)" />
          <stop offset="100%" stopColor="var(--ct-secondary, #06B6D4)" />
        </linearGradient>
      </defs>

      {/* Rounded civic badge container */}
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="10"
        fill={isMono ? 'currentColor' : 'url(#ct-logo-grad)'}
      />

      {/* Geometric location pin + tracking arc + resolution checkmark */}
      <path
        d="M20 8.5C14.75 8.5 10.5 12.66 10.5 17.8C10.5 24.4 20 32 20 32C20 32 29.5 24.4 29.5 17.8C29.5 12.66 25.25 8.5 20 8.5Z"
        stroke={isMono ? 'var(--ct-surface, #FFFFFF)' : '#FFFFFF'}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15.8 18.1L18.7 21L24.5 15"
        stroke={isMono ? 'var(--ct-surface, #FFFFFF)' : 'var(--ct-highlight, #22D3EE)'}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BrandLogo({
  variant = 'primary',
  surface = 'auto',
  size = 'md',
  animated = false,
  className = '',
  ...rest
}: BrandLogoProps) {
  const markSize =
    size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';
  const titleSize =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';
  const textColor =
    surface === 'dark'
      ? 'text-white'
      : surface === 'light'
      ? 'text-slate-900'
      : 'text-[var(--ct-ink)]';
  const mutedColor =
    surface === 'dark'
      ? 'text-white/75'
      : surface === 'light'
      ? 'text-slate-600'
      : 'text-[var(--ct-muted)]';

  if (variant === 'icon') {
    return (
      <div className={`inline-flex items-center justify-center ${className}`} {...rest}>
        <BrandMark surface={surface} className={markSize} animated={animated} />
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`} {...rest}>
      <BrandMark surface={surface} className={markSize} animated={animated} />
      <div className="min-w-0 leading-none">
        <div className={`flex items-baseline gap-1 font-display font-bold tracking-tight ${titleSize} ${textColor}`}>
          <span>CivicTrack</span>
          {variant !== 'compact' && (
            <span className={surface === 'auto' ? 'text-[var(--ct-accent)]' : 'opacity-85'}>
              India
            </span>
          )}
        </div>
        {variant === 'tagline' && (
          <p className={`mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${mutedColor}`}>
            Report. Track. Resolve.
          </p>
        )}
      </div>
    </div>
  );
}
