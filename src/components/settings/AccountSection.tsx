import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  verifyBeforeUpdateEmail,
  type User,
} from 'firebase/auth';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  MailCheck,
  Phone,
  Shield,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { FormField } from '../UiPrimitives';
import { SettingsCard, SettingsSectionHeader } from './SettingsPrimitives';
import { requestAccountDeletionApi, requestRoleChangeApi } from '../../services/apiClient';
import { useToast } from '../../context/ToastContext';
import type { UserPrivateInfo, UserProfile } from '../../types/civic';
import { formatIstDate } from '../../utils/indiaFormat';

interface AccountSectionProps {
  firebaseUser: User | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  onResendVerification: () => Promise<void>;
  onRefreshSession: () => Promise<void>;
  onSendResetEmail: (email: string) => Promise<void>;
  onOpenDeactivate: () => void;
  onDeactivateAfterDeleteRequest: () => Promise<void>;
}

function getPasswordStrength(pw: string): { score: number; label: string; colorClass: string } {
  if (!pw) return { score: 0, label: 'Enter a password', colorClass: 'bg-slate-300' };
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { score: 1, label: 'Weak', colorClass: 'bg-red-500' };
  if (score === 2) return { score: 2, label: 'Fair', colorClass: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Strong', colorClass: 'bg-blue-500' };
  return { score: 4, label: 'Very Strong', colorClass: 'bg-emerald-500' };
}

export function AccountSection({
  firebaseUser,
  profile,
  privateInfo,
  onResendVerification,
  onRefreshSession,
  onSendResetEmail,
  onOpenDeactivate,
  onDeactivateAfterDeleteRequest,
}: AccountSectionProps) {
  const { pushToast } = useToast();
  const hasPasswordProvider = Boolean(
    firebaseUser?.providerData.some((p) => p.providerId === 'password')
  );

  // Email change state
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);

  // Deletion request state
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Role change request state
  const [roleJustification, setRoleJustification] = useState('');
  const [roleBusy, setRoleBusy] = useState(false);
  const [roleNotice, setRoleNotice] = useState<string | null>(null);

  const strength = getPasswordStrength(newPassword);

  const handleRoleChangeRequest = async () => {
    setRoleBusy(true);
    setRoleNotice(null);
    try {
      const res = await requestRoleChangeApi({
        requestedRole: 'authority_onboarding',
        justification: roleJustification.trim(),
      });
      setRoleNotice(res.message);
      pushToast({ title: 'Authority onboarding request logged', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Role request rejected',
        message: err instanceof Error ? err.message : 'Unable to process request.',
        variant: 'error',
      });
    } finally {
      setRoleBusy(false);
    }
  };

  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !newEmail.trim()) return;
    if (newEmail.trim().toLowerCase() === (firebaseUser.email || '').toLowerCase()) {
      pushToast({ title: 'Enter a different email address', variant: 'error' });
      return;
    }
    setEmailBusy(true);
    try {
      if (hasPasswordProvider && firebaseUser.email) {
        if (!emailPassword) {
          pushToast({ title: 'Enter your current password to verify email change', variant: 'error' });
          setEmailBusy(false);
          return;
        }
        const cred = EmailAuthProvider.credential(firebaseUser.email, emailPassword);
        await reauthenticateWithCredential(firebaseUser, cred);
      }
      await verifyBeforeUpdateEmail(firebaseUser, newEmail.trim());
      setNewEmail('');
      setEmailPassword('');
      pushToast({
        title: 'Verification email sent to new address',
        message: 'Confirm the link in your new inbox to complete the email update.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Email update failed',
        message: err instanceof Error ? err.message : 'Re-authentication may be required.',
        variant: 'error',
      });
    } finally {
      setEmailBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !firebaseUser.email) return;
    if (newPassword.length < 8) {
      pushToast({ title: 'New password must be at least 8 characters', variant: 'error' });
      return;
    }
    if (newPassword !== confirmPassword) {
      pushToast({ title: 'New passwords do not match', variant: 'error' });
      return;
    }
    setPwBusy(true);
    try {
      const cred = EmailAuthProvider.credential(firebaseUser.email, currentPassword);
      await reauthenticateWithCredential(firebaseUser, cred);
      await updatePassword(firebaseUser, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      pushToast({ title: 'Password updated successfully', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Password update failed',
        message: err instanceof Error ? err.message : 'Verify your current password and try again.',
        variant: 'error',
      });
    } finally {
      setPwBusy(false);
    }
  };

  const handleDeletionRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteConfirm.trim() !== 'DELETE MY ACCOUNT') {
      pushToast({ title: 'Type DELETE MY ACCOUNT to confirm', variant: 'error' });
      return;
    }
    setDeleteBusy(true);
    try {
      const res = await requestAccountDeletionApi({
        confirmation: deleteConfirm.trim(),
        reason: deleteReason.trim(),
      });
      pushToast({
        title: 'Account deletion request recorded',
        message: res.retentionNotice,
        variant: 'info',
      });
      await onDeactivateAfterDeleteRequest();
    } catch (err) {
      pushToast({
        title: 'Could not submit deletion request',
        message: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <SettingsSectionHeader
        title="Account Settings"
        description="Manage your account role, verified email, mobile contact, password credentials, and account lifecycle."
      />

      {/* Account Type & Role */}
      <SettingsCard
        title="Account Type &amp; Role"
        description="Roles and organization permissions are enforced on the backend and cannot be self-elevated."
      >
        <div className="grid gap-3 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-4 text-xs sm:grid-cols-3">
          <div>
            <p className="text-[var(--ct-muted)]">Current Role</p>
            <p className="mt-1 inline-flex items-center gap-1.5 font-semibold capitalize text-[var(--ct-ink)]">
              <Shield className="h-3.5 w-3.5 text-[var(--color-selection-icon)]" />
              {profile?.role || 'citizen'}
              {profile?.authorityLevel ? ` (${profile.authorityLevel.replace('_', ' ')})` : ''}
            </p>
          </div>
          <div>
            <p className="text-[var(--ct-muted)]">Organization / Dept</p>
            <p className="mt-1 font-medium text-[var(--ct-ink)]">
              {profile?.organizationName || profile?.departmentId || 'Citizen Workspace'}
            </p>
          </div>
          <div>
            <p className="text-[var(--ct-muted)]">Permissions Summary</p>
            <p className="mt-1 text-[var(--ct-ink)]">
              {profile?.role === 'admin'
                ? 'Platform governance, org verification & audit logs'
                : profile?.role === 'authority'
                  ? 'Department complaint review, assignment & resolution'
                  : 'Report civic issues, track status & verify repairs'}
            </p>
          </div>
        </div>

        {(!profile || profile.role === 'citizen') && (
          <div className="mt-4 space-y-3 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] p-4 text-xs">
            <p className="font-semibold text-[var(--ct-ink)]">Role-Change Eligibility</p>
            <p className="text-[var(--ct-muted)]">
              Citizens may request Municipal Authority onboarding (subject to administrator verification). Field Officer and Department Head roles require an organization invitation; Platform Administrator roles are provisioned internally.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                maxLength={500}
                value={roleJustification}
                onChange={(e) => setRoleJustification(e.target.value)}
                placeholder="Organization / ULB name & official designation (optional)"
                className="min-w-[220px] flex-1 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-xs text-[var(--ct-ink)]"
              />
              <button
                type="button"
                onClick={handleRoleChangeRequest}
                disabled={roleBusy}
                className="ct-btn-primary rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
              >
                {roleBusy ? 'Submitting...' : 'Request Authority Onboarding'}
              </button>
            </div>
            {roleNotice && (
              <p className="font-medium text-emerald-700 dark:text-emerald-300">{roleNotice}</p>
            )}
          </div>
        )}
      </SettingsCard>

      {/* Email Management */}
      <SettingsCard
        title="Email Management"
        description="Your email is used for sign-in, verification, and critical account notices."
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-3.5">
          <div className="flex items-center gap-2.5">
            <Mail className="h-4 w-4 text-[var(--ct-muted)]" />
            <div>
              <p className="font-mono text-sm font-medium text-[var(--ct-ink)]">
                {privateInfo?.email || firebaseUser?.email}
              </p>
              <p className="text-[11px] text-[var(--ct-muted)]">
                {firebaseUser?.emailVerified
                  ? 'Verified via Firebase Authentication'
                  : 'Pending email verification'}
              </p>
            </div>
          </div>

          {firebaseUser?.emailVerified ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/60 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Verified
            </span>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onResendVerification();
                  pushToast({ title: 'Verification email sent', variant: 'success' });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200"
              >
                <MailCheck className="h-3.5 w-3.5" />
                Resend Verification
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onRefreshSession();
                  pushToast({ title: 'Session refreshed', variant: 'info' });
                }}
                className="rounded-lg border border-[var(--ct-border)] px-3 py-1.5 text-xs font-medium text-[var(--ct-ink)]"
              >
                Refresh Status
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleChangeEmail} className="mt-4 grid gap-3 sm:grid-cols-2">
          <FormField label="New Email Address">
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="new-email@example.com"
              className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-sm text-[var(--ct-ink)]"
            />
          </FormField>
          {hasPasswordProvider && (
            <FormField label="Current Password (for verification)">
              <input
                type="password"
                value={emailPassword}
                onChange={(e) => setEmailPassword(e.target.value)}
                placeholder="Enter current password"
                className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-sm text-[var(--ct-ink)]"
              />
            </FormField>
          )}
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={emailBusy || !newEmail.trim()}
              className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--ct-ink)] hover:border-[var(--color-selection-border)] disabled:opacity-50"
            >
              {emailBusy ? 'Sending Verification...' : 'Send Email Change Verification'}
            </button>
          </div>
        </form>
      </SettingsCard>

      {/* Phone Management */}
      <SettingsCard
        title="Phone Management"
        description="Your mobile number is stored in your private profile and validated for Indian 10-digit numbering."
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-3.5">
          <div className="flex items-center gap-2.5">
            <Phone className="h-4 w-4 text-[var(--ct-muted)]" />
            <div>
              <p className="font-mono text-sm font-medium text-[var(--ct-ink)]">
                {privateInfo?.phone || 'No mobile number saved'}
              </p>
              <p className="text-[11px] text-[var(--ct-muted)]">
                Edit your mobile number in the My Profile section.
              </p>
            </div>
          </div>
          <span className="rounded-full border border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--ct-muted)]">
            SMS OTP provider not configured
          </span>
        </div>
      </SettingsCard>

      {/* Password Management */}
      <SettingsCard
        title="Password Management"
        description={
          hasPasswordProvider
            ? 'Update your password after confirming your current password.'
            : 'Your account uses Google Sign-In. You can still send a password-setup/reset link to your verified email.'
        }
      >
        {hasPasswordProvider ? (
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField label="Current Password" required>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-sm text-[var(--ct-ink)]"
                />
              </FormField>
              <FormField label="New Password" required>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-sm text-[var(--ct-ink)]"
                />
              </FormField>
              <FormField label="Confirm New Password" required>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-sm text-[var(--ct-ink)]"
                />
              </FormField>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  {[1, 2, 3, 4].map((n) => (
                    <span
                      key={n}
                      className={`h-1.5 w-8 rounded-full ${
                        strength.score >= n ? strength.colorClass : 'bg-[var(--ct-border)]'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs text-[var(--ct-muted)]">{strength.label}</span>
              </div>

              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ct-muted)] hover:text-[var(--ct-ink)]"
              >
                {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showPasswords ? 'Hide passwords' : 'Show passwords'}
              </button>
            </div>

            <button
              type="submit"
              disabled={pwBusy}
              className="ct-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {pwBusy ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={async () => {
              const target = privateInfo?.email || firebaseUser?.email;
              if (!target) return;
              await onSendResetEmail(target);
              pushToast({ title: 'Password setup/reset email sent', variant: 'success' });
            }}
            className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--ct-ink)]"
          >
            Send Password Reset / Setup Email
          </button>
        )}
      </SettingsCard>

      {/* Account Lifecycle & Deletion Request */}
      <SettingsCard
        danger
        title="Account Deactivation &amp; Deletion Request"
        description={`Account created ${profile?.createdAt ? formatIstDate(profile.createdAt) : 'recently'} · Role: ${profile?.role ?? 'citizen'}. Public complaint evidence and municipal audit records are retained per civic accountability policy.`}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200/70 bg-white/70 p-3.5 dark:border-red-900/50 dark:bg-slate-950/30">
            <div>
              <p className="text-xs font-semibold text-[var(--ct-ink)]">Temporary Deactivation</p>
              <p className="text-[11px] text-[var(--ct-muted)]">
                Suspends workspace access immediately while preserving your historical records.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenDeactivate}
              className="rounded-lg border border-red-300 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              Deactivate Account
            </button>
          </div>

          <form onSubmit={handleDeletionRequest} className="space-y-3 border-t border-red-200/60 pt-4 dark:border-red-900/40">
            <div className="flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Submitting a deletion request suspends your account and logs an auditable removal request.
                Submitted civic complaints and official inspection logs remain preserved in anonymized/archived form.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label='Type "DELETE MY ACCOUNT" to confirm'>
                <input
                  type="text"
                  value={deleteConfirm}
                  onChange={(e) => setDeleteConfirm(e.target.value)}
                  placeholder="DELETE MY ACCOUNT"
                  className="w-full rounded-xl border border-red-200 bg-white px-3 py-2 font-mono text-xs text-[var(--ct-ink)] dark:border-red-900/60 dark:bg-slate-950/50"
                />
              </FormField>
              <FormField label="Reason (Optional)">
                <input
                  type="text"
                  maxLength={500}
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="Optional reason for audit log"
                  className="w-full rounded-xl border border-red-200 bg-white px-3 py-2 text-xs text-[var(--ct-ink)] dark:border-red-900/60 dark:bg-slate-950/50"
                />
              </FormField>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                disabled={deleteBusy || deleteConfirm.trim() !== 'DELETE MY ACCOUNT'}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                {deleteBusy ? 'Submitting Request...' : 'Request Account Deletion'}
              </button>
              <Link
                to="/account/delete"
                className="text-xs font-semibold text-red-700 hover:underline dark:text-red-400"
              >
                Open Full Re-authenticated Deletion Workflow &rarr;
              </Link>
            </div>
          </form>
        </div>
      </SettingsCard>
    </div>
  );
}
