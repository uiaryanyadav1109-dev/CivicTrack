import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';
export type ColorThemeId = 'aurora' | 'emerald' | 'sunset' | 'midnight' | 'paper' | 'tricolour';
export type TextScale = '100' | '112' | '125';
export type InterfaceDensity = 'comfortable' | 'compact';

export interface ColorThemeOption {
  id: ColorThemeId;
  name: string;
  nativeName?: string;
  tagline: string;
  swatches: [string, string, string];
}

export const COLOR_THEMES: ColorThemeOption[] = [
  {
    id: 'tricolour',
    name: 'Indian Tricolour',
    nativeName: 'तिरंगा थीम',
    tagline: 'Saffron, white, India green, and Ashoka Chakra navy',
    swatches: ['#FF9933', '#138808', '#000080'],
  },
  {
    id: 'aurora',
    name: 'Aurora Civic',
    tagline: 'Indigo, violet, and cyan gradient highlights',
    swatches: ['#312E81', '#7C3AED', '#06B6D4'],
  },
  {
    id: 'emerald',
    name: 'Emerald Republic',
    tagline: 'Deep forest, emerald, and lime civic accents',
    swatches: ['#064E3B', '#10B981', '#84CC16'],
  },
  {
    id: 'sunset',
    name: 'Sunset Heritage',
    tagline: 'Rosewood, warm coral, and amber highlights',
    swatches: ['#9D174D', '#F97316', '#F59E0B'],
  },
  {
    id: 'midnight',
    name: 'Midnight GovTech',
    tagline: 'Deep navy, cobalt blue, and teal accents',
    swatches: ['#172554', '#2563EB', '#0D9488'],
  },
  {
    id: 'paper',
    name: 'Minimal Paper',
    tagline: 'Editorial monochrome paper with crisp slate ink',
    swatches: ['#111827', '#64748B', '#F1F5F9'],
  },
];

const THEME_KEY = 'civictrack_theme';
const COLOR_THEME_KEY = 'civictrack_color_theme';
const SCALE_KEY = 'civictrack_text_scale';
const CONTRAST_KEY = 'civictrack_high_contrast';
const MOTION_KEY = 'civictrack_reduced_motion';
const DENSITY_KEY = 'civictrack_interface_density';

interface ThemePreferencesContextValue {
  themePreference: ThemePreference;
  resolvedTheme: 'light' | 'dark';
  setThemePreference: (pref: ThemePreference) => void;
  cycleTheme: () => void;
  colorTheme: ColorThemeId;
  setColorTheme: (theme: ColorThemeId) => void;
  interfaceDensity: InterfaceDensity;
  setInterfaceDensity: (density: InterfaceDensity) => void;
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

function readInitialColorTheme(): ColorThemeId {
  try {
    const val = window.localStorage.getItem(COLOR_THEME_KEY);
    if (
      val === 'aurora' ||
      val === 'emerald' ||
      val === 'sunset' ||
      val === 'midnight' ||
      val === 'paper' ||
      val === 'tricolour'
    ) {
      return val;
    }
  } catch {
    // Ignore storage read restrictions
  }
  return 'aurora';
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
  const [colorTheme, setColorThemeState] = useState<ColorThemeId>(readInitialColorTheme);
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
  const [interfaceDensity, setInterfaceDensityState] = useState<InterfaceDensity>(() => {
    try {
      return window.localStorage.getItem(DENSITY_KEY) === 'compact' ? 'compact' : 'comfortable';
    } catch {
      return 'comfortable';
    }
  });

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
    root.setAttribute('data-color-theme', colorTheme);
  }, [colorTheme]);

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

  useEffect(() => {
    const root = document.documentElement;
    if (interfaceDensity === 'compact') {
      root.setAttribute('data-density', 'compact');
    } else {
      root.removeAttribute('data-density');
    }
  }, [interfaceDensity]);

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

  const setColorTheme = useCallback((nextTheme: ColorThemeId) => {
    setColorThemeState(nextTheme);
    try {
      window.localStorage.setItem(COLOR_THEME_KEY, nextTheme);
    } catch {
      // Ignore storage write error
    }
  }, []);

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

  const setInterfaceDensity = useCallback((density: InterfaceDensity) => {
    setInterfaceDensityState(density);
    try {
      window.localStorage.setItem(DENSITY_KEY, density);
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
        colorTheme,
        setColorTheme,
        interfaceDensity,
        setInterfaceDensity,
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
