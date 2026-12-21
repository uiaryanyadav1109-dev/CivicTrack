import React from 'react';
import { CheckCircle2, Eye, Monitor, Moon, Palette, Sun } from 'lucide-react';
import {
  COLOR_THEMES,
  type InterfaceDensity,
  type TextScale,
  type ThemePreference,
  useThemePreferences,
} from '../../context/ThemePreferencesContext';
import { SettingsCard, SettingsSectionHeader, SettingsToggle } from './SettingsPrimitives';
import type { UserSettings } from '../../types/civic';

interface AppearanceSectionProps {
  settings: UserSettings;
  onPatchSettings: (patch: Partial<UserSettings>) => void;
  onSaveSettings: () => Promise<void>;
  saving: boolean;
}

export function AppearanceSection({
  settings,
  onPatchSettings,
  onSaveSettings,
  saving,
}: AppearanceSectionProps) {
  const {
    themePreference,
    resolvedTheme,
    setThemePreference,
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
  } = useThemePreferences();

  return (
    <div className="space-y-6">
      <SettingsSectionHeader
        title="Appearance &amp; Themes"
        description="Customize your visual palette, surface mode, interface density, and motion preferences across CivicTrack."
        badge={
          <span className="rounded-full border border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] px-3 py-1 font-mono text-[11px] font-medium text-[var(--ct-muted)]">
            Active: {colorTheme} · {resolvedTheme}
          </span>
        }
      />

      {/* Surface Mode */}
      <SettingsCard title="Surface Mode" description="Switch between Light, Dark, or System default.">
        <div className="grid gap-3 sm:grid-cols-3">
          {(
            [
              { id: 'light', label: 'Light Mode', icon: Sun, desc: 'Clean bright workspace' },
              { id: 'dark', label: 'Dark Mode', icon: Moon, desc: 'Low-glare night surface' },
              { id: 'system', label: 'System Default', icon: Monitor, desc: `Matches OS (${resolvedTheme})` },
            ] as Array<{ id: ThemePreference; label: string; icon: typeof Sun; desc: string }>
          ).map((mode) => {
            const Icon = mode.icon;
            const active = themePreference === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  setThemePreference(mode.id);
                  onPatchSettings({ themePreference: mode.id });
                }}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
                  active
                    ? 'ct-selected'
                    : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] hover:border-[var(--color-selection-border)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-[var(--ct-ink)]">{mode.label}</p>
                  <p className="text-[11px] text-[var(--ct-muted)]">{mode.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </SettingsCard>

      {/* 5 Color Palettes */}
      <SettingsCard
        title="Color Palette"
        description="Each palette adapts backgrounds, sidebars, buttons, charts, and selection states across the entire platform."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {COLOR_THEMES.map((theme) => {
            const active = colorTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => {
                  setColorTheme(theme.id);
                  onPatchSettings({ colorTheme: theme.id });
                }}
                aria-pressed={active}
                className={`flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                  active
                    ? 'ct-selected'
                    : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] hover:border-[var(--color-selection-border)]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ct-ink)]">
                      <Palette className="h-3.5 w-3.5 text-[var(--color-selection-icon)]" />
                      <span>{theme.name}</span>
                    </span>
                    {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--color-selection-icon)]" />}
                  </div>
                  {theme.nativeName && (
                    <p className="mt-0.5 text-xs font-medium text-[var(--ct-accent)]">
                      {theme.nativeName}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-[var(--ct-muted)]">{theme.tagline}</p>
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  {theme.swatches.map((hex) => (
                    <span
                      key={hex}
                      className="h-4 w-7 rounded-md border border-black/10"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Theme Preview */}
        <div className="mt-5 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ct-muted)]">
            Live Component Preview
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="ct-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold">
                Primary Action
              </span>
              <span className="ct-btn-secondary rounded-lg px-3 py-1.5 text-xs font-semibold">
                Secondary Action
              </span>
              <span className="ct-btn-outline rounded-lg px-3 py-1.5 text-xs font-semibold">
                Outline
              </span>
              <span className="rounded-lg border border-[var(--color-selection-border)] bg-[var(--color-selection-background)] px-3 py-1.5 text-xs font-semibold text-[var(--color-selection-text)]">
                Selected State
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-semibold">
              <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-indigo-600 dark:text-indigo-300">
                Submitted
              </span>
              <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-amber-700 dark:text-amber-300">
                Under Review
              </span>
              <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-emerald-700 dark:text-emerald-300">
                Resolved
              </span>
            </div>
          </div>
          <div className="ct-paper ct-tricolour-card mt-3 rounded-xl p-3">
            <p className="text-xs font-semibold text-[var(--ct-ink)]">
              Sample Civic Report Card
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--ct-muted)]">
              Balanced surface, readable typography, and theme-aware status &amp; action hierarchy.
            </p>
          </div>
        </div>
      </SettingsCard>

      {/* Interface Density & Readability */}
      <SettingsCard
        title="Density, Scale &amp; Motion"
        description="Fine-tune spacing, text sizing, contrast, and motion comfort."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-semibold text-[var(--ct-ink)]">Interface Density</p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'comfortable', label: 'Comfortable' },
                  { id: 'compact', label: 'Compact' },
                ] as Array<{ id: InterfaceDensity; label: string }>
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setInterfaceDensity(d.id);
                    onPatchSettings({ interfaceDensity: d.id });
                  }}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    interfaceDensity === d.id
                      ? 'ct-selected'
                      : 'border-[var(--ct-border)] bg-[var(--ct-canvas)]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold text-[var(--ct-ink)]">Text Scale</p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: '100', label: '100%' },
                  { id: '112', label: '112%' },
                  { id: '125', label: '125%' },
                ] as Array<{ id: TextScale; label: string }>
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setTextScale(s.id);
                    onPatchSettings({ textScale: s.id });
                  }}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    textScale === s.id
                      ? 'ct-selected'
                      : 'border-[var(--ct-border)] bg-[var(--ct-canvas)]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <SettingsToggle
            label="High Contrast Mode"
            description="Increases border crispness and text contrast across cards and forms."
            checked={highContrast}
            onChange={(v) => {
              setHighContrast(v);
              onPatchSettings({ highContrast: v });
            }}
          />
          <SettingsToggle
            label="Reduced Motion"
            description="Minimizes page transitions, ambient aurora motion, and hover animations."
            checked={reducedMotion}
            onChange={(v) => {
              setReducedMotion(v);
              onPatchSettings({ reducedMotion: v });
            }}
          />
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ct-muted)]">
            <Eye className="h-3.5 w-3.5" />
            Changes apply immediately and sync to your account on save.
          </span>
          <button
            type="button"
            onClick={onSaveSettings}
            disabled={saving}
            className="ct-btn-primary rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-60"
          >
            {saving ? 'Syncing...' : 'Sync Theme to Account'}
          </button>
        </div>
      </SettingsCard>
    </div>
  );
}
