import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';
export type TextScale = '100' | '112' | '125';

const THEME_KEY = 'civictrack_theme';
const SCALE_KEY = 'civictrack_text_scale';
const CONTRAST_KEY = 'civictrack_high_contrast';
const MOTION_KEY = 'civictrack_reduced_motion';

interface ThemePreferencesContextValue {
  themePreference: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  setThemePreference: (pref: ThemePreference) => void;
  cycleTheme: () => void;
  textScale: TextScale;
  setTextScale: (scale: TextScale) => void;
  highContrast: boolean;
  setHighContrast: (enabled: boolean) => void;
  reducedMotion: boolean;
  setReducedMotion: (enabled: boolean) => void;
}

const ThemePreferencesContext = createContext<ThemePreferencesContextValue | null>(null);

function readInitialTheme(): ThemePreference {
  try {
    const val = window.localStorage.getItem(THEME_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // Ignore storage read restrictions
  }
  return 'system';
}

function readInitialScale(): TextScale {
  try {
    const val = window.localStorage.getItem(SCALE_KEY);
    if (val === '100' || val === '112' || val === '125') return val;
  } catch {
    // Ignore storage read restrictions
  }
  return '100';
}

function readInitialBool(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

export function ThemePreferencesProvider({ children }: { children: ReactNode }) {
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>(readInitialTheme);
  const [systemDark, setSystemDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const [textScale, setTextScaleState] = useState<TextScale>(readInitialScale);
  const [highContrast, setHighContrastState] = useState<boolean>(() =>
    readInitialBool(CONTRAST_KEY)
  );
  const [reducedMotion, setReducedMotionState] = useState<boolean>(() =>
    readInitialBool(MOTION_KEY)
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => setSystemDark(event.matches);
    setSystemDark(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    themePreference === 'dark' || (themePreference === 'system' && systemDark) ? 'dark' : 'light';

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
  }, [resolvedTheme]);

  useEffect(() => {
    const root = document.documentElement;
    if (textScale === '100') {
      root.removeAttribute('data-text-scale');
    } else {
      root.setAttribute('data-text-scale', textScale);
    }
  }, [textScale]);

  useEffect(() => {
    const root = document.documentElement;
    if (highContrast) {
      root.setAttribute('data-high-contrast', 'true');
    } else {
      root.removeAttribute('data-high-contrast');
    }
  }, [highContrast]);

  useEffect(() => {
    const root = document.documentElement;
    if (reducedMotion) {
      root.setAttribute('data-reduced-motion', 'true');
    } else {
      root.removeAttribute('data-reduced-motion');
    }
  }, [reducedMotion]);

  const setThemePreference = useCallback((pref: ThemePreference) => {
    setThemePreferenceState(pref);
    try {
      window.localStorage.setItem(THEME_KEY, pref);
    } catch {
      // Ignore storage write error
    }
  }, []);

  const cycleTheme = useCallback(() => {
    const next: ThemePreference =
      resolvedTheme === 'light' ? 'dark' : themePreference === 'dark' ? 'system' : 'light';
    setThemePreference(next);
  }, [resolvedTheme, setThemePreference, themePreference]);

  const setTextScale = useCallback((scale: TextScale) => {
    setTextScaleState(scale);
    try {
      window.localStorage.setItem(SCALE_KEY, scale);
    } catch {
      // Ignore
    }
  }, []);

  const setHighContrast = useCallback((enabled: boolean) => {
    setHighContrastState(enabled);
    try {
      window.localStorage.setItem(CONTRAST_KEY, String(enabled));
    } catch {
      // Ignore
    }
  }, []);

  const setReducedMotion = useCallback((enabled: boolean) => {
    setReducedMotionState(enabled);
    try {
      window.localStorage.setItem(MOTION_KEY, String(enabled));
    } catch {
      // Ignore
    }
  }, []);

  return (
    <ThemePreferencesContext.Provider
      value={{
        themePreference,
        resolvedTheme,
        setThemePreference,
        cycleTheme,
        textScale,
        setTextScale,
        highContrast,
        setHighContrast,
        reducedMotion,
        setReducedMotion,
      }}
    >
      {children}
    </ThemePreferencesContext.Provider>
  );
}

export function useThemePreferences(): ThemePreferencesContextValue {
  const ctx = useContext(ThemePreferencesContext);
  if (!ctx) {
    throw new Error('useThemePreferences must be used within ThemePreferencesProvider');
  }
  return ctx;
}
