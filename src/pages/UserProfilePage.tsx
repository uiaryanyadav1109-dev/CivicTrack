import React, { useEffect, useState } from 'react';
import { MailCheck, ShieldCheck } from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { ConfirmDialog, FormField } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function UserProfilePage() {
  const {
    firebaseUser,
    profile,
    privateInfo,
    updateProfileData,
    resendVerification,
    refreshSession,
    signOutUser,
  } = useAuth();
  const { pushToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);

  useEffect(() => {
    if (profile) setFullName(profile.fullName);
    if (privateInfo) {
      setPhone(privateInfo.phone || '');
      setAddress(privateInfo.address || '');
    }
  }, [profile, privateInfo]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSaving(true);
    try {
      await updateProfileData({
        fullName,
        phone,
        address,
      });
      pushToast({ title: 'Profile updated', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Profile update failed',
        message: err instanceof Error ? err.message : 'Unable to save profile.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async () => {
    setSaving(true);
    try {
      await updateProfileData({
        fullName: fullName || profile?.fullName || 'Citizen',
        phone,
        address,
        isActive: false,
      });
      setDeactivateOpen(false);
      await signOutUser();
      pushToast({ title: 'Account deactivated', variant: 'info' });
    } catch (err) {
      pushToast({
        title: 'Could not deactivate account',
        message: err instanceof Error ? err.message : 'Try again later.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="User Profile & Privacy"
      breadcrumb="CivicTrack / Account / Profile"
    >
      <div className="max-w-2xl space-y-6">
        <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#111827]">
                {profile?.fullName}
              </h2>
              <p className="text-xs text-[#64748B]">
                {privateInfo?.email || firebaseUser?.email} ·{' '}
                <span className="capitalize font-medium text-[#14532D]">{profile?.role}</span>
              </p>
            </div>
            {firebaseUser?.emailVerified ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14532D]">
                <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                Verified Email
              </span>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await resendVerification();
                    pushToast({ title: 'Verification link sent', variant: 'success' });
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900"
                >
                  <MailCheck className="h-3.5 w-3.5" />
                  Resend Verification
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await refreshSession();
                    pushToast({ title: 'Session refreshed', variant: 'info' });
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-[#111827]"
                >
                  Refresh
                </button>
              </div>
            )}
          </div>

          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <FormField label="Full Name" htmlFor="prof-name" required>
              <input
                id="prof-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#14532D] focus:outline-none"
              />
            </FormField>

            <FormField
              label="Phone Number (Private)"
              htmlFor="prof-phone"
              hint="Stored exclusively in your isolated private record; never displayed on public maps."
            >
              <input
                id="prof-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 014-2280"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#14532D] focus:outline-none"
              />
            </FormField>

            <FormField label="Neighborhood / Street Address (Private)" htmlFor="prof-addr">
              <input
                id="prof-addr"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Ward 3 — Central"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#14532D] focus:outline-none"
              />
            </FormField>

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
              >
                {saving ? 'Saving Changes...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-xl border border-red-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-[#DC2626]">
            Account Deactivation
          </h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Deactivating your account suspends access to your workspace while preserving historical
            municipal audit records.
          </p>
          <button
            type="button"
            onClick={() => setDeactivateOpen(true)}
            className="mt-4 rounded-lg border border-red-200 px-4 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
          >
            Deactivate My Account
          </button>
        </section>
      </div>

      <ConfirmDialog
        open={deactivateOpen}
        onClose={() => setDeactivateOpen(false)}
        onConfirm={handleDeactivate}
        title="Confirm Account Deactivation"
        message="Are you sure you want to deactivate your CivicTrack account? You will be signed out immediately."
        confirmLabel="Deactivate Account"
        destructive
        loading={saving}
      />
    </DashboardLayout>
  );
}
