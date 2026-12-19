import React from 'react';
import { Sliders, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SettingsCard, SettingsSectionHeader, SettingsToggle } from './SettingsPrimitives';
import type { AuthorityLevel, UserProfile, UserSettings } from '../../types/civic';

interface PreferencesSectionProps {
  profile: UserProfile | null;
  authorityLevel?: AuthorityLevel | null;
  settings: UserSettings;
  onPatchSettings: (patch: Partial<UserSettings>) => void;
  onSaveSettings: () => Promise<void>;
  saving: boolean;
}

export function PreferencesSection({
  profile,
  authorityLevel,
  settings,
  onPatchSettings,
  onSaveSettings,
  saving,
}: PreferencesSectionProps) {
  const role = profile?.role || 'citizen';
  const effectiveLevel = authorityLevel || profile?.authorityLevel;
  const isField = role === 'authority' && effectiveLevel === 'field_officer';
  const isDeptHead = role === 'authority' && effectiveLevel === 'department_head';
  const isAuthority = role === 'authority';
  const isAdmin = role === 'admin';

  return (
    <div className="space-y-6">
      <SettingsSectionHeader
        title="Workspace Preferences"
        description="Role-aware defaults for your dashboard, complaint queue, and reporting workflow."
        badge={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] px-3 py-1 text-xs font-medium text-[var(--ct-muted)]">
            <Shield className="h-3.5 w-3.5" />
            Role: {role}
            {effectiveLevel ? ` · ${effectiveLevel.replace('_', ' ')}` : ''}
          </span>
        }
      />

      <SettingsCard
        title="General Workspace Defaults"
        description="Choose your preferred landing view and draft behavior."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--ct-ink)]">
              Default Dashboard Landing View
            </label>
            <select
              value={settings.defaultDashboardView}
              onChange={(e) =>
                onPatchSettings({
                  defaultDashboardView: e.target.value as UserSettings['defaultDashboardView'],
                })
              }
              className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-xs text-[var(--ct-ink)]"
            >
              <option value="overview">Overview Summary</option>
              <option value="map">Interactive Map</option>
              <option value="reports">Reports &amp; Complaints List</option>
            </select>
          </div>
          <div className="flex items-end">
            <SettingsToggle
              label="Auto-Save Draft Reports Locally"
              description="Preserve in-progress complaint details if your browser refreshes."
              checked={settings.autoSaveDrafts}
              onChange={(v) => onPatchSettings({ autoSaveDrafts: v })}
            />
          </div>
        </div>
      </SettingsCard>

      {role === 'citizen' && (
        <SettingsCard
          title="Citizen Preferences"
          description="Tailored defaults for tracking and reporting civic issues."
        >
          <SettingsToggle
            label="Show Nearby Civic Issue Alerts"
            description="Highlight active civic complaints near your configured city or ward."
            checked={settings.showNearbyAlerts}
            onChange={(v) => onPatchSettings({ showNearbyAlerts: v })}
          />
        </SettingsCard>
      )}

      {isAuthority && (
        <SettingsCard
          title={
            isField
              ? 'Field Officer Operations'
              : isDeptHead
                ? 'Department Head Queue Defaults'
                : 'Authority Officer Queue Defaults'
          }
          description="Personal workflow defaults only. Organization and department assignments are managed by administrators."
        >
          <div className="space-y-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--ct-ink)]">
                Default Complaint Queue Sort
              </label>
              <select
                value={settings.defaultQueueSort}
                onChange={(e) =>
                  onPatchSettings({
                    defaultQueueSort: e.target.value as UserSettings['defaultQueueSort'],
                  })
                }
                className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-xs text-[var(--ct-ink)] sm:max-w-xs"
              >
                <option value="priority">Highest Priority First</option>
                <option value="sla_due">SLA Deadline Closest</option>
                <option value="newest">Newest Submissions</option>
              </select>
            </div>

            {!isField && (
              <SettingsToggle
                label="Prioritize Unassigned Complaints"
                description="Pin incoming unassigned department complaints to the top of your queue."
                checked={settings.showUnassignedFirst}
                onChange={(v) => onPatchSettings({ showUnassignedFirst: v })}
              />
            )}

            {isField && (
              <>
                <SettingsToggle
                  label="Auto-Open Route Directions on Field Stop"
                  description="Show quick external map navigation links when inspecting assigned stops."
                  checked={settings.autoOpenNavigation}
                  onChange={(v) => onPatchSettings({ autoOpenNavigation: v })}
                />
                <SettingsToggle
                  label="Prefer Compact / Low-Data Evidence Previews"
                  description="Reduces preview image overhead when operating on mobile field networks."
                  checked={settings.preferLowDataUploads}
                  onChange={(v) => onPatchSettings({ preferLowDataUploads: v })}
                />
              </>
            )}
          </div>
        </SettingsCard>
      )}

      {isAdmin && (
        <SettingsCard
          title="Platform Administrator Preferences"
          description="Personal admin review safeguards. Platform-wide SLA & routing settings live in the Admin Console."
        >
          <div className="space-y-3">
            <SettingsToggle
              label="Require Written Reason on Administrative Overrides"
              description="Enforce a justification prompt before overriding priority or routing rules."
              checked={settings.requireReasonForOverrides}
              onChange={(v) => onPatchSettings({ requireReasonForOverrides: v })}
            />
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-selection-text)] hover:underline"
            >
              <Sliders className="h-3.5 w-3.5" />
              Open Platform Admin Console &rarr;
            </Link>
          </div>
        </SettingsCard>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onSaveSettings}
          disabled={saving}
          className="ct-btn-primary rounded-xl px-5 py-2.5 text-xs font-semibold disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Workspace Preferences'}
        </button>
      </div>
    </div>
  );
}
