import React from 'react';
import { Bell, Clock, Mail, MessageSquare, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SettingsCard, SettingsSectionHeader, SettingsToggle } from './SettingsPrimitives';
import type { NotificationPreferences, UserRole } from '../../types/civic';

interface NotificationsSectionProps {
  role: UserRole;
  notifPrefs: Omit<NotificationPreferences, 'uid' | 'updatedAt'>;
  setNotifPrefs: React.Dispatch<
    React.SetStateAction<Omit<NotificationPreferences, 'uid' | 'updatedAt'>>
  >;
  loading: boolean;
  saving: boolean;
  onSave: (e: React.FormEvent) => Promise<void>;
}

export function NotificationsSection({
  role,
  notifPrefs,
  setNotifPrefs,
  loading,
  saving,
  onSave,
}: NotificationsSectionProps) {
  const isStaff = role === 'authority' || role === 'admin';

  return (
    <form onSubmit={onSave} className="space-y-6">
      <SettingsSectionHeader
        title="Notification Preferences"
        description="Control how CivicTrack notifies you about complaint progress, community replies, and operational updates."
        badge={
          <Link
            to="/notifications"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ct-ink)] hover:border-[var(--color-selection-border)]"
          >
            <Bell className="h-3.5 w-3.5" />
            View Notification History
          </Link>
        }
      />

      {loading ? (
        <SettingsCard>
          <p className="text-xs text-[var(--ct-muted)]">Loading notification preferences...</p>
        </SettingsCard>
      ) : (
        <>
          <SettingsCard title="Complaint Updates" description="Track lifecycle updates on complaints you submitted or follow.">
            <div className="space-y-2.5">
              <SettingsToggle
                label="Complaint Status Updates"
                description="Submitted, Under Review, Accepted, In Progress, and Reopened transitions."
                checked={notifPrefs.issueStatusUpdates}
                onChange={(v) => setNotifPrefs((p) => ({ ...p, issueStatusUpdates: v }))}
              />
              <SettingsToggle
                label="Resolution &amp; Citizen Confirmation Requests"
                description="Alerts when work is marked resolved and awaits your verification."
                checked={notifPrefs.resolutionUpdates}
                onChange={(v) => setNotifPrefs((p) => ({ ...p, resolutionUpdates: v }))}
              />
              <SettingsToggle
                label="Comments &amp; Replies"
                description="Notifications when officers or citizens reply on your complaint thread."
                checked={notifPrefs.commentsAndReplies}
                onChange={(v) => setNotifPrefs((p) => ({ ...p, commentsAndReplies: v }))}
              />
            </div>
          </SettingsCard>

          <SettingsCard title="Account &amp; Security Alerts">
            <div className="space-y-2.5">
              <SettingsToggle
                label="Mandatory Security &amp; Verification Alerts"
                description="Email changes, password resets, and critical account notices cannot be disabled."
                checked={true}
                onChange={() => {}}
                disabled
                lockedLabel="Required"
              />
              <SettingsToggle
                label="System &amp; Platform Announcements"
                description="Important civic maintenance and policy updates."
                checked={notifPrefs.systemNotifications}
                onChange={(v) => setNotifPrefs((p) => ({ ...p, systemNotifications: v }))}
              />
            </div>
          </SettingsCard>

          {isStaff && (
            <SettingsCard title="Authority &amp; Field Operations">
              <div className="space-y-2.5">
                <SettingsToggle
                  label="Assignment &amp; Dispatch Alerts"
                  description="New complaint assignments and field inspection handoffs."
                  checked={notifPrefs.assignmentUpdates}
                  onChange={(v) => setNotifPrefs((p) => ({ ...p, assignmentUpdates: v }))}
                />
                <SettingsToggle
                  label="SLA Warnings &amp; Escalations"
                  description="Alerts when assigned complaints approach or breach SLA targets."
                  checked={notifPrefs.slaWarnings !== false}
                  onChange={(v) =>
                    setNotifPrefs((p) => ({ ...p, slaWarnings: v, escalationAlerts: v }))
                  }
                />
                <SettingsToggle
                  label="Department Announcements"
                  description="Internal department routing and operational notices."
                  checked={notifPrefs.departmentAnnouncements}
                  onChange={(v) => setNotifPrefs((p) => ({ ...p, departmentAnnouncements: v }))}
                />
              </div>
            </SettingsCard>
          )}

          <SettingsCard title="Delivery Channels &amp; Quiet Hours">
            <div className="space-y-3">
              <SettingsToggle
                label="In-App Real-Time Notifications"
                description="Delivered via live SSE stream and Firestore notifications feed."
                checked={true}
                onChange={() => {}}
                disabled
                lockedLabel="Active"
              />
              <SettingsToggle
                label="Email Notifications"
                description="Receive email alerts when server-side SMTP transport is configured."
                checked={notifPrefs.emailNotifications}
                onChange={(v) => setNotifPrefs((p) => ({ ...p, emailNotifications: v }))}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] px-3.5 py-2.5 text-xs text-[var(--ct-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <MessageSquare className="h-3.5 w-3.5" />
                  SMS &amp; WhatsApp channels are unavailable (no external SMS/WhatsApp provider configured).
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                  <Mail className="h-3 w-3" /> In-App + Optional Email
                </span>
              </div>

              <div className="grid gap-3 pt-2 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--ct-ink)]">
                    Digest Frequency
                  </label>
                  <select
                    value={notifPrefs.digestFrequency || 'instant'}
                    onChange={(e) =>
                      setNotifPrefs((p) => ({
                        ...p,
                        digestFrequency: e.target.value as 'instant' | 'daily' | 'weekly',
                      }))
                    }
                    className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-xs text-[var(--ct-ink)]"
                  >
                    <option value="instant">Instant</option>
                    <option value="daily">Daily Summary</option>
                    <option value="weekly">Weekly Summary</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <SettingsToggle
                    label="Quiet Hours (IST)"
                    description="Suppress non-critical notification sounds/popups between 22:00 and 07:00 IST."
                    checked={Boolean(notifPrefs.quietHoursEnabled)}
                    onChange={(v) => setNotifPrefs((p) => ({ ...p, quietHoursEnabled: v }))}
                  />
                </div>
              </div>
            </div>
          </SettingsCard>

          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ct-muted)]">
              <ShieldAlert className="h-3.5 w-3.5" />
              <Clock className="h-3.5 w-3.5" /> Preferences sync to Firestore and backend validation.
            </span>
            <button
              type="submit"
              disabled={saving}
              className="ct-btn-primary rounded-xl px-5 py-2.5 text-xs font-semibold disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Notification Preferences'}
            </button>
          </div>
        </>
      )}
    </form>
  );
}
