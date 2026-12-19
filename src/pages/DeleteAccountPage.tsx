import React, { useState } from 'react';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
} from 'firebase/auth';
import { AlertTriangle, ArrowLeft, ShieldAlert } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { DashboardLayout } from '../components/DashboardLayout';
import { FormField } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { googleProvider } from '../lib/firebase';
import { requestAccountDeletionApi } from '../services/apiClient';
import { saveUserSettings } from '../services/civicService';

export default function DeleteAccountPage() {
  const { firebaseUser, profile, privateInfo, updateProfileData, signOutUser } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const hasPasswordProvider = Boolean(
    firebaseUser?.providerData.some((p) => p.providerId === 'password')
  );

  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [reason, setReason] = useState('');
  const [acknowledgedRetention, setAcknowledgedRetention] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setError(null);

    if (!acknowledgedRetention) {
      setError('Please acknowledge the civic data retention policy before proceeding.');
      return;
    }
    if (confirmation.trim() !== 'DELETE MY ACCOUNT') {
      setError('Type "DELETE MY ACCOUNT" exactly to confirm.');
      return;
    }

    setSubmitting(true);
    try {
      // 1. Re-authenticate the user before irreversible lifecycle change
      if (hasPasswordProvider && firebaseUser.email) {
        if (!password) {
          setError('Enter your current password to re-authenticate.');
          setSubmitting(false);
          return;
        }
        const cred = EmailAuthProvider.credential(firebaseUser.email, password);
        await reauthenticateWithCredential(firebaseUser, cred);
      } else {
        await reauthenticateWithPopup(firebaseUser, googleProvider);
      }

      // 2. Submit auditable deletion request on the backend
      const res = await requestAccountDeletionApi({
        confirmation: confirmation.trim(),
        reason: reason.trim(),
      });

      // 3. Record deletion request timestamp & deactivate personal workspace access
      await saveUserSettings(firebaseUser.uid, {
        profileVisibility: 'private',
        showDisplayName: false,
        showLocality: false,
        themePreference: 'system',
        colorTheme: 'aurora',
        interfaceDensity: 'comfortable',
        textScale: '100',
        highContrast: false,
        reducedMotion: false,
        language: 'en',
        dateFormat: 'DD/MM/YYYY',
        timeFormat: '12h',
        timezone: 'Asia/Kolkata',
        simpleLanguage: false,
        voiceInputEnabled: false,
        readAloudEnabled: false,
        defaultMapStyle: 'street',
        defaultMapZoom: 12,
        locationSharingEnabled: false,
        defaultSearchArea: '',
        distanceUnit: 'km',
        publicLocationPrecision: 'city_only',
        complaintVisibilityDefault: 'ward_aggregated',
        notificationPrivacy: 'hide_sensitive',
        defaultDashboardView: 'overview',
        autoSaveDrafts: false,
        showNearbyAlerts: false,
        defaultQueueSort: 'priority',
        showUnassignedFirst: true,
        autoOpenNavigation: false,
        preferLowDataUploads: false,
        requireReasonForOverrides: true,
        deletionRequestedAt: res.requestedAt,
        deletionReason: reason.trim(),
      }).catch(() => null);

      await updateProfileData({
        fullName: profile?.fullName || 'Citizen',
        phone: '',
        address: '',
        pinCode: '',
        stateUt: privateInfo?.stateUt || '',
        district: privateInfo?.district || '',
        cityTown: privateInfo?.cityTown || '',
        profileImage: '',
        isActive: false,
      });

      // 4. Backend-assisted sign-out and session invalidation
      await signOutUser();
      pushToast({
        title: 'Account deletion request recorded',
        message: res.retentionNotice,
        variant: 'info',
      });
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process deletion request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout title="Permanent Account Deletion" breadcrumb="Account / Delete">
      <div className="mx-auto max-w-2xl space-y-6">
        <Link
          to="/settings/account"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ct-muted)] hover:text-[var(--ct-ink)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Account Settings
        </Link>

        <section className="rounded-2xl border border-red-300/80 bg-red-50/40 p-6 dark:border-red-900/60 dark:bg-red-950/15">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-red-600 dark:text-red-400" />
            <div>
              <h1 className="font-display text-xl font-bold text-red-700 dark:text-red-400">
                Request Permanent Account Deletion
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ct-muted)]">
                Review what happens to your personal profile, active sessions, and submitted civic records before proceeding.
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 text-xs sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] p-3.5">
              <p className="font-semibold text-[var(--ct-ink)]">Removed / Cleared</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--ct-muted)]">
                <li>Active sessions &amp; workspace access suspended immediately</li>
                <li>Profile photograph, mobile number &amp; street address cleared</li>
                <li>Personal theme, map &amp; notification preferences archived</li>
              </ul>
            </div>
            <div className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] p-3.5">
              <p className="font-semibold text-[var(--ct-ink)]">Retained per Municipal Policy</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--ct-muted)]">
                <li>Previously submitted civic complaints &amp; evidence photos</li>
                <li>Official municipal inspection &amp; SLA audit trails</li>
                <li>Organization &amp; department records remain intact</li>
              </ul>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4 border-t border-red-200/70 pt-5 dark:border-red-900/50">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-300 bg-white px-3.5 py-2.5 text-xs text-red-700 dark:border-red-800 dark:bg-slate-950/60 dark:text-red-300"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {hasPasswordProvider ? (
              <FormField label="Re-enter Current Password" required>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Required to verify identity"
                  className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 py-2 text-sm text-[var(--ct-ink)]"
                />
              </FormField>
            ) : (
              <p className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3.5 py-2.5 text-xs text-[var(--ct-muted)]">
                You signed in with Google. Clicking Submit will prompt a quick Google re-authentication check.
              </p>
            )}

            <FormField label='Type "DELETE MY ACCOUNT" to confirm' required>
              <input
                type="text"
                required
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                placeholder="DELETE MY ACCOUNT"
                className="w-full rounded-xl border border-red-300 bg-[var(--ct-surface)] px-3 py-2 font-mono text-xs text-[var(--ct-ink)] dark:border-red-900/60"
              />
            </FormField>

            <FormField label="Reason (Optional)">
              <input
                type="text"
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Optional note for audit record"
                className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 py-2 text-xs text-[var(--ct-ink)]"
              />
            </FormField>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] p-3 text-xs text-[var(--ct-muted)]">
              <input
                type="checkbox"
                checked={acknowledgedRetention}
                onChange={(e) => setAcknowledgedRetention(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-red-600"
              />
              <span>
                I understand that my account access will be deactivated immediately and my submitted civic complaints and municipal audit trails remain preserved per CivicTrack retention policy.
              </span>
            </label>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Link
                to="/settings/account"
                className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-4 py-2 text-xs font-medium text-[var(--ct-ink)]"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-red-600 px-5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {submitting ? 'Processing Deletion Request...' : 'Confirm & Submit Deletion Request'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </DashboardLayout>
  );
}
