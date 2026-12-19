import React, { useState } from 'react';
import { Laptop, LogOut, ShieldCheck } from 'lucide-react';
import { SettingsCard, SettingsSectionHeader, SettingsToggle } from './SettingsPrimitives';
import { revokeSessionsApi } from '../../services/apiClient';
import { useToast } from '../../context/ToastContext';
import type { UserSessionSummary, UserSettings } from '../../types/civic';
import { formatIstDate } from '../../utils/indiaFormat';

interface SecurityPrivacySectionProps {
  session: UserSessionSummary | null;
  settings: UserSettings;
  onPatchSettings: (patch: Partial<UserSettings>) => void;
  onSaveSettings: () => Promise<void>;
  onSignOut: () => Promise<void>;
  saving: boolean;
}

export function SecurityPrivacySection({
  session,
  settings,
  onPatchSettings,
  onSaveSettings,
  onSignOut,
  saving,
}: SecurityPrivacySectionProps) {
  const { pushToast } = useToast();
  const [revoking, setRevoking] = useState(false);

  const handleRevokeOthers = async () => {
    setRevoking(true);
    try {
      const res = await revokeSessionsApi();
      pushToast({
        title: res.revoked ? 'Other sessions revoked' : 'Session notice',
        message: res.message,
        variant: res.revoked ? 'success' : 'info',
      });
    } catch (err) {
      pushToast({
        title: 'Session action failed',
        message: err instanceof Error ? err.message : 'Unable to revoke sessions.',
        variant: 'error',
      });
    } finally {
      setRevoking(false);
    }
  };

  return (
    <div className="space-y-6">
      <SettingsSectionHeader
        title="Security &amp; Privacy"
        description="Inspect your active authentication session, manage sign-outs, and configure privacy boundaries."
      />

      {/* Active Session Card */}
      <SettingsCard
        title="Active Session &amp; Authentication"
        description="Verified via Firebase Authentication ID token."
      >
        <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-4">
          <div className="flex items-start gap-3">
            <div className="rounded-xl border border-[var(--color-selection-border)] bg-[var(--color-selection-background)] p-2.5 text-[var(--color-selection-icon)]">
              <Laptop className="h-5 w-5" />
            </div>
            <div className="space-y-1 text-xs">
              <p className="font-semibold text-[var(--ct-ink)]">Current Browser Session</p>
              <p className="font-mono text-[11px] text-[var(--ct-muted)]">
                Provider: {session?.signInProvider || 'firebase'} ·{' '}
                {session?.emailVerified ? 'Email Verified' : 'Email Unverified'}
              </p>
              {session?.authTime && (
                <p className="text-[11px] text-[var(--ct-muted)]">
                  Signed in: {formatIstDate(session.authTime)}
                </p>
              )}
              {session?.userAgent && (
                <p className="max-w-md truncate text-[11px] text-[var(--ct-muted)]">
                  {session.userAgent}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRevokeOthers}
              disabled={revoking}
              className="rounded-xl border border-[var(--ct-border)] px-3.5 py-2 text-xs font-semibold text-[var(--ct-ink)] hover:border-[var(--color-selection-border)] disabled:opacity-50"
            >
              {revoking ? 'Checking...' : 'Revoke Other Sessions'}
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--ct-muted)]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--color-selection-icon)]" />
          <span>
            Two-factor authentication (TOTP/SMS MFA) is managed by your Firebase Auth identity provider when enabled on the project.
          </span>
        </div>
      </SettingsCard>

      {/* Privacy Controls */}
      <SettingsCard
        title="Privacy &amp; Complaint Attribution"
        description="Privacy choices never bypass authorized municipal inspection, SLA, or audit workflows."
      >
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onPatchSettings({ complaintVisibilityDefault: 'public_anonymized' })}
              className={`rounded-xl border p-3.5 text-left transition ${
                settings.complaintVisibilityDefault === 'public_anonymized'
                  ? 'ct-selected'
                  : 'border-[var(--ct-border)] bg-[var(--ct-canvas)]'
              }`}
            >
              <p className="text-xs font-semibold text-[var(--ct-ink)]">Public Anonymized</p>
              <p className="mt-0.5 text-[11px] text-[var(--ct-muted)]">
                Civic complaints appear on the public map without personal contact info.
              </p>
            </button>
            <button
              type="button"
              onClick={() => onPatchSettings({ complaintVisibilityDefault: 'ward_aggregated' })}
              className={`rounded-xl border p-3.5 text-left transition ${
                settings.complaintVisibilityDefault === 'ward_aggregated'
                  ? 'ct-selected'
                  : 'border-[var(--ct-border)] bg-[var(--ct-canvas)]'
              }`}
            >
              <p className="text-xs font-semibold text-[var(--ct-ink)]">Ward-Level Precision</p>
              <p className="mt-0.5 text-[11px] text-[var(--ct-muted)]">
                Prefer ward-level public aggregation while giving officers exact coordinates.
              </p>
            </button>
          </div>

          <SettingsToggle
            label="Hide Sensitive Details in Notification Previews"
            description="Show generic alert titles in toast/email previews instead of full complaint descriptions."
            checked={settings.notificationPrivacy === 'hide_sensitive'}
            onChange={(v) =>
              onPatchSettings({ notificationPrivacy: v ? 'hide_sensitive' : 'full_preview' })
            }
          />
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onSaveSettings}
            disabled={saving}
            className="ct-btn-primary rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Privacy Preferences'}
          </button>
        </div>
      </SettingsCard>
    </div>
  );
}
