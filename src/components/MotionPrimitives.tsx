import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useThemePreferences } from '../context/ThemePreferencesContext';
import { isReducedMotionActive } from '../utils/motion';

/**
 * Wraps route content with a subtle GPU-accelerated entrance animation,
 * a brief top navigation accent line on route changes, and clean scroll restoration.
 */
export function RouteTransitionShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const { reducedMotion } = useThemePreferences();
  const [navPulseKey, setNavPulseKey] = useState(0);

  useEffect(() => {
    setNavPulseKey((k) => k + 1);
    if (!location.hash && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [location.pathname, location.hash]);

  const animate = !isReducedMotionActive(reducedMotion);

  return (
    <>
      {animate && navPulseKey > 0 && (
        <div
          key={`bar-${navPulseKey}`}
          aria-hidden="true"
          className="ct-route-progress pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px]"
        />
      )}
      <div key={location.pathname} className={animate ? 'ct-page-enter' : undefined}>
        {children}
      </div>
    </>
  );
}

/**
 * Reveals a major page section once when it enters the viewport.
 */
export function RevealSection({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { reducedMotion } = useThemePreferences();
  const [revealed, setRevealed] = useState(() => isReducedMotionActive(reducedMotion));

  useEffect(() => {
    if (isReducedMotionActive(reducedMotion)) {
      setRevealed(true);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [reducedMotion]);

  return (
    <div
      ref={ref}
      className={`transition-[opacity,transform] duration-500 ease-out ${
        revealed ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
      } ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Smoothly interpolates a real loaded numeric metric without inventing placeholder values.
 */
export function AnimatedNumber({
  value,
  formatter = (n: number) => String(Math.round(n)),
}: {
  value: number;
  formatter?: (n: number) => string;
}) {
  const { reducedMotion } = useThemePreferences();
  const [displayValue, setDisplayValue] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    if (isReducedMotionActive(reducedMotion) || !Number.isFinite(value)) {
      prevRef.current = value;
      setDisplayValue(value);
      return;
    }

    const start = prevRef.current;
    const end = value;
    if (start === end) return;

    const duration = 420;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(start + (end - start) * eased);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        prevRef.current = end;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, reducedMotion]);

  return <>{formatter(displayValue)}</>;
}
