import { useEffect, useRef, useState } from 'react';
import { Check, Monitor, Moon, Palette, Sun } from 'lucide-react';
import {
  COLOR_THEMES,
  useThemePreferences,
  type ThemePreference,
} from '../context/ThemePreferencesContext';

export function ThemeQuickPicker({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    themePreference,
    resolvedTheme,
    setThemePreference,
    colorTheme,
    setColorTheme,
  } = useThemePreferences();

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const modes: { id: ThemePreference; label: string; icon: typeof Sun }[] = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'system', label: 'System', icon: Monitor },
  ];

  const activeThemeMeta = COLOR_THEMES.find((t) => t.id === colorTheme) ?? COLOR_THEMES[0];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Appearance: ${activeThemeMeta.name}, ${resolvedTheme} mode`}
        title={`Theme: ${activeThemeMeta.name} (${resolvedTheme})`}
        className="ct-neu ct-btn-press inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-[var(--ct-ink)] hover:bg-[var(--ct-surface-subtle)]"
      >
        <span
          className="h-3 w-3 shrink-0 rounded-full ring-1 ring-black/10"
          style={{
            background: `linear-gradient(135deg, ${activeThemeMeta.swatches[0]}, ${activeThemeMeta.swatches[1]}, ${activeThemeMeta.swatches[2]})`,
          }}
          aria-hidden="true"
        />
        {!compact && <span className="hidden sm:inline">{activeThemeMeta.name.split(' ')[0]}</span>}
        <Palette className="h-3.5 w-3.5 text-[var(--ct-muted)]" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Theme and appearance selector"
          className="ct-glass ct-animate-scale-in fixed inset-x-3 top-16 z-50 max-h-[80dvh] overflow-y-auto rounded-2xl p-3.5 shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-72"
        >
          <div className="flex items-center justify-between border-b border-[var(--ct-border)] pb-2.5">
            <span className="font-display text-xs font-semibold text-[var(--ct-ink)]">
              Appearance &amp; Palette
            </span>
            <span className="font-mono text-[10px] uppercase text-[var(--ct-muted)]">
              {resolvedTheme}
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl bg-[var(--ct-surface-subtle)] p-1">
            {modes.map((m) => {
              const Icon = m.icon;
              const active = themePreference === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setThemePreference(m.id)}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium transition-all ${
                    active
                      ? 'bg-[var(--ct-surface)] text-[var(--ct-ink)] shadow-xs'
                      : 'text-[var(--ct-muted)] hover:text-[var(--ct-ink)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 space-y-1.5">
            {COLOR_THEMES.map((theme) => {
              const active = colorTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => {
                    setColorTheme(theme.id);
                    setOpen(false);
                  }}
                  aria-pressed={active}
                  className={`flex w-full items-center justify-between rounded-xl border px-2.5 py-2 text-left transition-all ${
                    active
                      ? 'border-[var(--ct-accent)] bg-[var(--ct-surface-subtle)] shadow-xs'
                      : 'border-transparent hover:bg-[var(--ct-surface-subtle)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex -space-x-1">
                      {theme.swatches.map((hex) => (
                        <span
                          key={hex}
                          className="h-3.5 w-3.5 rounded-full ring-1 ring-white/80 dark:ring-black/50"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                    <div>
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ct-ink)]">
                        <span>{theme.name}</span>
                        {theme.nativeName && (
                          <span className="font-normal text-[var(--ct-muted)]">
                            | {theme.nativeName}
                          </span>
                        )}
                      </p>
                      <p className="line-clamp-1 text-[10px] text-[var(--ct-muted)]">
                        {theme.tagline}
                      </p>
                    </div>
                  </div>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--ct-accent)]" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
