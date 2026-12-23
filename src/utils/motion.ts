import type { CSSProperties } from 'react';

export const MOTION_DURATIONS = {
  microMs: 150,
  controlMs: 200,
  menuMs: 240,
  pageMs: 280,
  revealMs: 480,
} as const;

export const MOTION_EASINGS = {
  standard: 'cubic-bezier(0.22, 1, 0.36, 1)',
  gentle: 'cubic-bezier(0.16, 1, 0.3, 1)',
  exit: 'cubic-bezier(0.4, 0, 1, 1)',
} as const;

export const MOTION_CLASSES = {
  pageEnter: 'ct-page-enter',
  dropdown: 'ct-animate-scale-in',
  drawer: 'ct-drawer-in',
  overlay: 'ct-overlay-in',
  staggerItem: 'ct-stagger-in',
  cardHover: 'ct-card-hover',
  buttonPress: 'ct-btn-press',
  skeleton: 'ct-skeleton-shimmer',
} as const;

/**
 * Computes a capped stagger delay (max 240ms) so lists feel fluid without sluggishness.
 */
export function getStaggerStyle(index: number, stepMs = 40): CSSProperties {
  const delay = Math.min(Math.max(0, index) * stepMs, 240);
  return { animationDelay: `${delay}ms` };
}

export function isReducedMotionActive(userPreference?: boolean): boolean {
  if (userPreference) return true;
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
