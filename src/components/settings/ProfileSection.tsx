import React, { useRef, useState } from 'react';
import { Camera, Calendar, Save, Shield, Trash2, User } from 'lucide-react';
import { IndiaLocationSelector, type IndiaLocationValue } from '../IndiaLocationSelector';
import { FormField } from '../UiPrimitives';
import { AvatarCropModal } from './AvatarCropModal';
import { SettingsCard, SettingsSectionHeader, SettingsToggle } from './SettingsPrimitives';
import { uploadIssueImage } from '../../services/apiClient';
import type { ProfileVisibilityLevel, UserPrivateInfo, UserProfile, UserSettings } from '../../types/civic';
import { formatIstDate } from '../../utils/indiaFormat';

interface ProfileSectionProps {
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  email: string;
  fullName: string;
  setFullName: (v: string) => void;
  phone: string;
  setPhone: (v: string) => void;
  address: string;
  setAddress: (v: string) => void;
  indiaLoc: IndiaLocationValue;
  setIndiaLoc: React.Dispatch<React.SetStateAction<IndiaLocationValue>>;
  settings: UserSettings;
  onPatchSettings: (patch: Partial<UserSettings>) => void;
  onSaveProfile: (e: React.FormEvent) => Promise<void>;
  onUpdateAvatar: (nextUrl: string) => Promise<void>;
  saving: boolean;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export function ProfileSection({
  profile,
  email,
  fullName,
  setFullName,
  phone,
  setPhone,
  address,
  setAddress,
  indiaLoc,
  setIndiaLoc,
  settings,
  onPatchSettings,
  onSaveProfile,
  onUpdateAvatar,
  saving,
}: ProfileSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [removingAvatar, setRemovingAvatar] = useState(false);

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setAvatarError('Only JPEG, PNG, or WebP images are supported.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError('Image size must be 5 MB or less.');
      return;
    }
    setAvatarError(null);
    setCropFile(file);
  };

  const handleCroppedConfirm = async (croppedFile: File) => {
    const res = await uploadIssueImage(croppedFile);
    await onUpdateAvatar(res.url);
  };

  const handleRemoveAvatar = async () => {
    setRemovingAvatar(true);
    try {
      await onUpdateAvatar('');
    } finally {
      setRemovingAvatar(false);
    }
  };

  const roleLabel =
    profile?.role === 'admin'
      ? 'Platform Administrator'
      : profile?.role === 'authority'
        ? profile.authorityLevel === 'field_officer'
          ? 'Field Officer'
          : profile.authorityLevel === 'department_head'
            ? 'Department Head'
            : 'Authority Officer'
        : 'Citizen';

  const initials = (fullName || profile?.fullName || 'CT')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="space-y-6">
      <SettingsSectionHeader
        title="My Profile"
        description="Manage your personal identity, profile photograph, locality details, and public visibility."
        badge={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-selection-border)] bg-[var(--color-selection-background)] px-3 py-1 text-xs font-semibold text-[var(--color-selection-text)]">
            <Shield className="h-3.5 w-3.5" />
            {roleLabel}
          </span>
        }
      />

      {/* Profile Photograph Card */}
      <SettingsCard
        title="Profile Photograph"
        description="Upload a clear photo (JPEG, PNG, or WebP, max 5 MB). EXIF metadata is stripped automatically on upload."
      >
        <div className="flex flex-wrap items-center gap-5">
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[var(--color-selection-border)] bg-[var(--ct-surface-subtle)] text-xl font-bold text-[var(--ct-ink)]">
            {profile?.profileImage ? (
              <img
                src={profile.profileImage}
                alt={fullName || 'Profile avatar'}
                className="h-full w-full object-cover"
              />
            ) : (
              <span>{initials || <User className="h-7 w-7" />}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="ct-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <Camera className="h-3.5 w-3.5" />
              {profile?.profileImage ? 'Replace Photo' : 'Upload Photo'}
            </button>
            {profile?.profileImage && (
              <button
                type="button"
                onClick={handleRemoveAvatar}
                disabled={removingAvatar}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ct-border)] px-3.5 py-2 text-xs font-medium text-[var(--ct-muted)] hover:border-red-300 hover:text-red-600 dark:hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {removingAvatar ? 'Removing...' : 'Remove'}
              </button>
            )}
          </div>
        </div>
        {avatarError && (
          <p className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">{avatarError}</p>
        )}
      </SettingsCard>

      {/* Personal Information Form */}
      <form onSubmit={onSaveProfile} className="space-y-6">
        <SettingsCard
          title="Personal &amp; Contact Information"
          description="Your email, mobile number, and residential address remain in your private record and are never published."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Full Name" required>
              <input
                type="text"
                required
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-sm text-[var(--ct-ink)]"
              />
            </FormField>

            <FormField label="Public Display Name" hint="Optional alias shown if enabled">
              <input
                type="text"
                maxLength={80}
                value={settings.displayName || ''}
                onChange={(e) => onPatchSettings({ displayName: e.target.value })}
                placeholder={fullName || 'Display name'}
                className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-sm text-[var(--ct-ink)]"
              />
            </FormField>

            <FormField label="Email Address" hint="Manage changes in Account Settings">
              <input
                type="email"
                value={email}
                disabled
                className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] px-3 py-2 text-sm text-[var(--ct-muted)]"
              />
            </FormField>

            <FormField label="Mobile Number" hint="10-digit Indian mobile (+91)">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-sm text-[var(--ct-ink)]"
              />
            </FormField>

            <FormField label="Locality / Ward" hint="Neighbourhood or municipal ward">
              <input
                type="text"
                maxLength={120}
                value={settings.locality || ''}
                onChange={(e) => onPatchSettings({ locality: e.target.value })}
                placeholder="e.g. Indiranagar Ward 82"
                className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-sm text-[var(--ct-ink)]"
              />
            </FormField>

            <FormField label="Date of Birth (Optional)" hint="Used only if needed for verification">
              <input
                type="date"
                value={settings.dateOfBirth || ''}
                onChange={(e) => onPatchSettings({ dateOfBirth: e.target.value })}
                className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-sm text-[var(--ct-ink)]"
              />
            </FormField>
          </div>

          <div className="mt-4">
            <FormField label="Bio / About (Optional)" hint="Up to 400 characters">
              <textarea
                rows={2}
                maxLength={400}
                value={settings.bio || ''}
                onChange={(e) => onPatchSettings({ bio: e.target.value })}
                placeholder="Brief civic bio or department role summary..."
                className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-sm text-[var(--ct-ink)]"
              />
            </FormField>
          </div>

          <div className="mt-5 border-t border-[var(--ct-border)] pt-5">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--ct-muted)]">
              Private Jurisdiction &amp; Address
            </p>
            <IndiaLocationSelector
              value={indiaLoc}
              onChange={(next) => setIndiaLoc(next)}
              showAddressDetails={false}
              pinOptional
            />
            <div className="mt-4">
              <FormField label="Street Address / House Details">
                <input
                  type="text"
                  maxLength={240}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House/Flat, Street, Landmark"
                  className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-sm text-[var(--ct-ink)]"
                />
              </FormField>
            </div>
          </div>

          {/* Read-only account metadata */}
          <dl className="mt-5 grid gap-3 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-4 text-xs sm:grid-cols-3">
            <div>
              <dt className="text-[var(--ct-muted)]">Account Role</dt>
              <dd className="mt-1 font-semibold text-[var(--ct-ink)]">{roleLabel}</dd>
            </div>
            <div>
              <dt className="text-[var(--ct-muted)]">Account Created</dt>
              <dd className="mt-1 inline-flex items-center gap-1 font-mono font-medium text-[var(--ct-ink)]">
                <Calendar className="h-3.5 w-3.5 text-[var(--ct-muted)]" />
                {profile?.createdAt ? formatIstDate(profile.createdAt) : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--ct-muted)]">Organization / Dept</dt>
              <dd className="mt-1 font-medium text-[var(--ct-ink)]">
                {profile?.organizationName || profile?.departmentId || 'Citizen Workspace'}
              </dd>
            </div>
          </dl>
        </SettingsCard>

        <SettingsCard
          title="Profile Visibility"
          description="Control what appears on public complaint threads. Authority officers still see required civic records."
        >
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-3">
              {(
                [
                  { id: 'public_minimal', label: 'Public Minimal', desc: 'Display name on public issues' },
                  { id: 'authority_only', label: 'Authority Only', desc: 'Masked as Citizen on public views' },
                  { id: 'private', label: 'Strict Private', desc: 'Minimal attribution everywhere' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onPatchSettings({ profileVisibility: opt.id as ProfileVisibilityLevel })
                  }
                  className={`rounded-xl border p-3 text-left transition ${
                    settings.profileVisibility === opt.id
                      ? 'ct-selected'
                      : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] hover:border-[var(--color-selection-border)]'
                  }`}
                >
                  <p className="text-xs font-semibold text-[var(--ct-ink)]">{opt.label}</p>
                  <p className="mt-0.5 text-[11px] text-[var(--ct-muted)]">{opt.desc}</p>
                </button>
              ))}
            </div>

            <SettingsToggle
              label="Show Display Name on Public Comments"
              description="When disabled, public comments show an anonymized CivicTrack label."
              checked={settings.showDisplayName}
              onChange={(v) => onPatchSettings({ showDisplayName: v })}
            />
            <SettingsToggle
              label="Show Ward / Locality Badge"
              description="Display only your general ward/locality (never your street address)."
              checked={settings.showLocality}
              onChange={(v) => onPatchSettings({ showLocality: v })}
            />
          </div>
        </SettingsCard>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="ct-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving Profile...' : 'Save Profile & Visibility'}
          </button>
        </div>
      </form>

      <AvatarCropModal
        file={cropFile}
        onClose={() => setCropFile(null)}
        onConfirm={handleCroppedConfirm}
      />
    </div>
  );
}
