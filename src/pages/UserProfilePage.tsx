import React, { useEffect, useState } from 'react';
import { Lock, MailCheck, ShieldCheck } from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { IndiaLocationSelector, type IndiaLocationValue } from '../components/IndiaLocationSelector';
import { ConfirmDialog, FormField } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import {
  isValidIndianMobile,
  isValidIndianPinCode,
  normalizeIndianMobile,
} from '../utils/indiaGeo';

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
  const { t } = useLanguage();
  const { pushToast } = useToast();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [indiaLoc, setIndiaLoc] = useState<IndiaLocationValue>({
    stateUt: '',
    district: '',
    cityTown: '',
    municipalityType: '',
    areaWard: '',
    pinCode: '',
    houseNumber: '',
    locationAddress: '',
    landmark: '',
  });
  const [saving, setSaving] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);

  useEffect(() => {
    if (profile) setFullName(profile.fullName);
    if (privateInfo) {
      setPhone(privateInfo.phone || '');
      setAddress(privateInfo.address || '');
      setIndiaLoc((prev) => ({
        ...prev,
        stateUt: privateInfo.stateUt || '',
        district: privateInfo.district || '',
        cityTown: privateInfo.cityTown || '',
        pinCode: privateInfo.pinCode || '',
      }));
    }
  }, [profile, privateInfo]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;

    const cleanPhone = phone.trim();
    if (cleanPhone && !isValidIndianMobile(cleanPhone)) {
      pushToast({
        title: 'Invalid Indian mobile number',
        message: 'Enter a valid 10-digit Indian mobile number starting with 6–9 (e.g. +91 98765 43210).',
        variant: 'error',
      });
      return;
    }

    const cleanPin = indiaLoc.pinCode.trim();
    if (cleanPin && !isValidIndianPinCode(cleanPin)) {
      pushToast({
        title: 'Invalid PIN Code',
        message: 'Enter a valid 6-digit Indian PIN code starting with 1–9.',
        variant: 'error',
      });
      return;
    }

    setSaving(true);
    try {
      await updateProfileData({
        fullName,
        phone: cleanPhone ? normalizeIndianMobile(cleanPhone) : '',
        address,
        pinCode: cleanPin,
        stateUt: indiaLoc.stateUt,
        district: indiaLoc.district,
        cityTown: indiaLoc.cityTown,
      });
      pushToast({ title: 'Profile saved to private record', variant: 'success' });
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
        pinCode: indiaLoc.pinCode,
        stateUt: indiaLoc.stateUt,
        district: indiaLoc.district,
        cityTown: indiaLoc.cityTown,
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
      title="User Profile & Privacy (India)"
      breadcrumb="CivicTrack India / Account / Profile"
    >
      <div className="max-w-3xl space-y-6">
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-white px-5 py-4 text-xs text-[#64748B]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#14532D]" />
          <div>
            <p className="font-semibold text-[#14532D]">{t.dpdpNoticeTitle}</p>
            <p className="mt-0.5 leading-relaxed">{t.dpdpNoticeBody}</p>
          </div>
        </div>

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

          <form onSubmit={handleSave} className="mt-5 space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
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
                label="Indian Mobile Number (Private)"
                htmlFor="prof-phone"
                hint="Validated +91 10-digit Indian mobile; stored strictly in your private record."
              >
                <input
                  id="prof-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm focus:border-[#14532D] focus:outline-none"
                />
              </FormField>
            </div>

            <IndiaLocationSelector
              value={indiaLoc}
              onChange={setIndiaLoc}
              showHouseAndStreet={false}
            />

            <FormField
              label="Private Residential Street / House Address (Optional)"
              htmlFor="prof-addr"
              hint="Excluded from public civic maps, transparency dashboards, and CSV exports."
            >
              <input
                id="prof-addr"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. Flat 204, Sector 18, Indiranagar / Koramangala"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#14532D] focus:outline-none"
              />
            </FormField>

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
              >
                {saving ? 'Saving Changes...' : 'Save Private Profile'}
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
