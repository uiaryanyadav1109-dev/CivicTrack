import { useEffect, useRef, useState } from 'react';
import { useThemePreferences } from '../context/ThemePreferencesContext';
import {
  resolveCursorStateFromElement,
  shouldEnableCustomCursor,
  type CursorVisualState,
} from '../utils/cursorLogic';

export function CustomCursor() {
  const { colorTheme, resolvedTheme, reducedMotion, highContrast } = useThemePreferences();
  const [enabled, setEnabled] = useState(false);

  const layerRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const rippleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;

    const fineMq = window.matchMedia('(pointer: fine)');
    const hoverMq = window.matchMedia('(hover: hover)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');

    const syncEnabled = () => {
      setEnabled(
        shouldEnableCustomCursor({
          finePointer: fineMq.matches,
          hoverCapable: hoverMq.matches,
          prefersReducedMotion: motionMq.matches,
          appReducedMotion: reducedMotion,
          highContrast,
        })
      );
    };

    syncEnabled();
    fineMq.addEventListener('change', syncEnabled);
    hoverMq.addEventListener('change', syncEnabled);
    motionMq.addEventListener('change', syncEnabled);
    return () => {
      fineMq.removeEventListener('change', syncEnabled);
      hoverMq.removeEventListener('change', syncEnabled);
      motionMq.removeEventListener('change', syncEnabled);
    };
  }, [reducedMotion, highContrast]);

  useEffect(() => {
    if (!enabled) return;

    let rafId = 0;
    let pointerX = -200;
    let pointerY = -200;
    let ringX = -200;
    let ringY = -200;
    let visible = false;
    let currentState: CursorVisualState = 'default';
    let magneticEl: HTMLElement | null = null;

    const applyVisibility = (isVisible: boolean) => {
      visible = isVisible;
      if (layerRef.current) {
        layerRef.current.dataset.visible = isVisible ? 'true' : 'false';
      }
    };

    const applyState = (nextState: CursorVisualState) => {
      if (currentState === nextState) return;
      currentState = nextState;
      if (ringRef.current) ringRef.current.dataset.state = nextState;
      if (dotRef.current) dotRef.current.dataset.state = nextState;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') {
        applyVisibility(false);
        return;
      }
      pointerX = e.clientX;
      pointerY = e.clientY;
      if (!visible) {
        ringX = pointerX;
        ringY = pointerY;
        applyVisibility(true);
      }

      const target = e.target as Element | null;
      const resolved = resolveCursorStateFromElement(target);
      applyState(resolved.state);
      magneticEl = resolved.magneticEl;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      if (ringRef.current) ringRef.current.dataset.pressed = 'true';
      if (dotRef.current) dotRef.current.dataset.pressed = 'true';
      if (rippleRef.current) {
        const el = rippleRef.current;
        el.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
        el.classList.remove('ct-cursor-ripple-active');
        void el.offsetWidth;
        el.classList.add('ct-cursor-ripple-active');
      }
    };

    const onPointerUp = () => {
      if (ringRef.current) ringRef.current.dataset.pressed = 'false';
      if (dotRef.current) dotRef.current.dataset.pressed = 'false';
    };

    const onPointerLeave = () => {
      applyVisibility(false);
      magneticEl = null;
    };

    const tick = () => {
      if (visible) {
        let targetX = pointerX;
        let targetY = pointerY;

        if (magneticEl && magneticEl.isConnected) {
          const rect = magneticEl.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          targetX = pointerX + Math.max(-6, Math.min(6, (cx - pointerX) * 0.16));
          targetY = pointerY + Math.max(-6, Math.min(6, (cy - pointerY) * 0.16));
        }

        ringX += (targetX - ringX) * 0.24;
        ringY += (targetY - ringY) * 0.24;

        if (ringRef.current) {
          ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
        }
        if (dotRef.current) {
          dotRef.current.style.transform = `translate3d(${pointerX}px, ${pointerY}px, 0)`;
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);
    window.addEventListener('blur', onPointerLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('blur', onPointerLeave);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      data-visible="false"
      data-cursor-theme={colorTheme}
      data-cursor-mode={resolvedTheme}
      className="ct-cursor-layer pointer-events-none fixed inset-0 z-[9999] overflow-hidden print:hidden"
    >
      <div ref={ringRef} data-state="default" data-pressed="false" className="ct-cursor-ring" />
      <div ref={dotRef} data-state="default" data-pressed="false" className="ct-cursor-dot" />
      <div ref={rippleRef} className="ct-cursor-ripple" />
    </div>
  );
}
