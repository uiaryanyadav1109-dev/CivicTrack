import { lazy, Suspense, useEffect, useState } from 'react';
import { useThemePreferences } from '../../../context/ThemePreferencesContext';
import { HeritageSceneFallback } from './HeritageSceneFallback';

const LazyIndianHeritageScene = lazy(() => import('./IndianHeritageScene'));

export function HeritageBackgroundController({
  variant = 'hero',
}: {
  variant?: 'hero' | 'auth' | 'subtle';
}) {
  const { colorTheme, resolvedTheme, reducedMotion } = useThemePreferences();
  const [webglFailed, setWebglFailed] = useState(false);
  const [osReducedMotion, setOsReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setOsReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Activate ONLY for Indian Heritage / Tricolour theme
  if (colorTheme !== 'tricolour') return null;

  const animateFallback = !reducedMotion && !osReducedMotion;

  if (variant !== 'hero' || reducedMotion || osReducedMotion || webglFailed) {
    return <HeritageSceneFallback variant={variant} animate={animateFallback} />;
  }

  return (
    <Suspense fallback={<HeritageSceneFallback variant="hero" animate={animateFallback} />}>
      <LazyIndianHeritageScene
        mode={resolvedTheme}
        onWebglError={() => setWebglFailed(true)}
      />
    </Suspense>
  );
}
