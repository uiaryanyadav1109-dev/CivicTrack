import React, { useState } from 'react';
import { Compass, Layers, MapPin, Navigation } from 'lucide-react';
import { BASEMAP_STORAGE_KEY, createBasemapPresets, type BasemapId } from '../../utils/mapConfig';
import { SettingsCard, SettingsSectionHeader, SettingsToggle } from './SettingsPrimitives';
import type { DistanceUnit, PublicLocationPrecision, UserSettings } from '../../types/civic';

interface LocationMapsSectionProps {
  settings: UserSettings;
  onPatchSettings: (patch: Partial<UserSettings>) => void;
  onSaveSettings: () => Promise<void>;
  saving: boolean;
}

export function LocationMapsSection({
  settings,
  onPatchSettings,
  onSaveSettings,
  saving,
}: LocationMapsSectionProps) {
  const presets = Object.values(createBasemapPresets());
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  const handleSelectBasemap = (id: BasemapId) => {
    onPatchSettings({ defaultMapStyle: id });
    try {
      window.localStorage.setItem(BASEMAP_STORAGE_KEY, id);
    } catch {
      // Ignore storage error
    }
  };

  const handleCheckGeolocation = () => {
    if (!('geolocation' in navigator)) {
      setGeoStatus('Geolocation is not supported by this browser.');
      return;
    }
    setGeoStatus('Checking browser location permission...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoStatus(
          `Location access granted (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}).`
        );
      },
      (err) => {
        setGeoStatus(`Location permission unavailable: ${err.message}`);
      },
      { timeout: 8000 }
    );
  };

  return (
    <div className="space-y-6">
      <SettingsSectionHeader
        title="Location &amp; Map Preferences"
        description="Configure default basemap styles, zoom levels, distance units, and public coordinate privacy."
      />

      <SettingsCard
        title="Default Map Style"
        description="Only basemap styles supported by your active tile provider are shown."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {presets.map((preset) => {
            const active = settings.defaultMapStyle === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectBasemap(preset.id)}
                className={`rounded-xl border p-3.5 text-left transition ${
                  active
                    ? 'ct-selected'
                    : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] hover:border-[var(--color-selection-border)]'
                }`}
              >
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ct-ink)]">
                  <Layers className="h-3.5 w-3.5 text-[var(--color-selection-icon)]" />
                  {preset.label}
                </p>
                <p className="mt-1 text-[11px] text-[var(--ct-muted)]">{preset.description}</p>
              </button>
            );
          })}
        </div>
      </SettingsCard>

      <SettingsCard title="Map Defaults &amp; Location Privacy">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[var(--ct-ink)]">
              <span>Default Map Zoom</span>
              <span className="font-mono text-[var(--ct-muted)]">Zoom {settings.defaultMapZoom}</span>
            </label>
            <input
              type="range"
              min={8}
              max={17}
              value={settings.defaultMapZoom}
              onChange={(e) => onPatchSettings({ defaultMapZoom: Number(e.target.value) })}
              className="w-full accent-[var(--color-control-checked)]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--ct-ink)]">
              Default Geographic Search Area
            </label>
            <input
              type="text"
              maxLength={120}
              value={settings.defaultSearchArea || ''}
              onChange={(e) => onPatchSettings({ defaultSearchArea: e.target.value })}
              placeholder="e.g. Bengaluru, Delhi, Mumbai"
              className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-xs text-[var(--ct-ink)]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--ct-ink)]">
              Distance Units
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'km', label: 'Kilometers (km)' },
                  { id: 'm', label: 'Meters (m)' },
                ] as Array<{ id: DistanceUnit; label: string }>
              ).map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onPatchSettings({ distanceUnit: u.id })}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    settings.distanceUnit === u.id
                      ? 'ct-selected'
                      : 'border-[var(--ct-border)] bg-[var(--ct-canvas)]'
                  }`}
                >
                  {u.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--ct-ink)]">
              Public Location Precision
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'ward_area', label: 'Ward / Area' },
                  { id: 'city_only', label: 'City Only' },
                ] as Array<{ id: PublicLocationPrecision; label: string }>
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onPatchSettings({ publicLocationPrecision: p.id })}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    settings.publicLocationPrecision === p.id
                      ? 'ct-selected'
                      : 'border-[var(--ct-border)] bg-[var(--ct-canvas)]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <SettingsToggle
            label="Allow Browser Current-Location Detection"
            description="Used to center nearby issues and prefill report coordinates when you request it."
            checked={settings.locationSharingEnabled}
            onChange={(v) => onPatchSettings({ locationSharingEnabled: v })}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-3.5">
            <div className="flex items-center gap-2 text-xs text-[var(--ct-muted)]">
              <Compass className="h-4 w-4 text-[var(--color-selection-icon)]" />
              <span>{geoStatus || 'Verify your browser geolocation permission.'}</span>
            </div>
            <button
              type="button"
              onClick={handleCheckGeolocation}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--ct-border)] px-3 py-1.5 text-xs font-semibold text-[var(--ct-ink)] hover:border-[var(--color-selection-border)]"
            >
              <Navigation className="h-3.5 w-3.5" />
              Test Location Access
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ct-muted)]">
            <MapPin className="h-3.5 w-3.5" /> Exact residential addresses are never exposed publicly.
          </span>
          <button
            type="button"
            onClick={onSaveSettings}
            disabled={saving}
            className="ct-btn-primary rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Map Preferences'}
          </button>
        </div>
      </SettingsCard>
    </div>
  );
}
