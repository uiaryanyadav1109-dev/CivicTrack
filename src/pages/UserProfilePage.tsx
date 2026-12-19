import React, { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Eye,
  Globe,
  Lock,
  MailCheck,
  Monitor,
  Moon,
  Palette,
  Save,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { IndiaLocationSelector, type IndiaLocationValue } from '../components/IndiaLocationSelector';
import { ConfirmDialog, FormField } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  COLOR_THEMES,
  type TextScale,
  type ThemePreference,
  useThemePreferences,
} from '../context/ThemePreferencesContext';
import { useToast } from '../context/ToastContext';
import { saveNotificationPreferencesApi } from '../services/apiClient';
import {
  fetchNotificationPreferences,
  saveNotificationPreferences,
} from '../services/civicService';
import type { NotificationPreferences } from '../types/civic';
import {
  isValidIndianMobile,
  isValidIndianPinCode,
  normalizeIndianMobile,
} from '../utils/indiaGeo';

type ProfileTab = 'profile' | 'appearance' | 'notifications' | 'language' | 'security';

const DEFAULT_NOTIF_PREFS: Omit<NotificationPreferences, 'uid' | 'updatedAt'> = {
  issueStatusUpdates: true,
  assignmentUpdates: true,
  commentsAndReplies: true,
  resolutionUpdates: true,
  departmentAnnouncements: true,
  systemNotifications: true,
  emailNotifications: false,
};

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
  const { language, setLanguage, simpleLanguage, setSimpleLanguage, t } = useLanguage();
  const {
    themePreference,
    resolvedTheme,
    setThemePreference,
    colorTheme,
    setColorTheme,
    textScale,
    setTextScale,
    highContrast,
    setHighContrast,
    reducedMotion,
    setReducedMotion,
  } = useThemePreferences();
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = useState<ProfileTab>('profile');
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

  const [notifPrefs, setNotifPrefs] =
    useState<Omit<NotificationPreferences, 'uid' | 'updatedAt'>>(DEFAULT_NOTIF_PREFS);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifSaving, setNotifSaving] = useState(false);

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

  useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    setNotifLoading(true);
    fetchNotificationPreferences(firebaseUser.uid)
      .then((prefs) => {
        if (!active) return;
        setNotifPrefs({
          issueStatusUpdates: prefs.issueStatusUpdates,
          assignmentUpdates: prefs.assignmentUpdates,
          commentsAndReplies: prefs.commentsAndReplies,
          resolutionUpdates: prefs.resolutionUpdates,
          departmentAnnouncements: prefs.departmentAnnouncements,
          systemNotifications: prefs.systemNotifications,
          emailNotifications: prefs.emailNotifications,
        });
      })
      .finally(() => {
        if (active) setNotifLoading(false);
      });
    return () => {
      active = false;
    };
  }, [firebaseUser?.uid]);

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

  const handleSaveNotificationPrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setNotifSaving(true);
    try {
      await saveNotificationPreferences(firebaseUser.uid, notifPrefs);
      await saveNotificationPreferencesApi(notifPrefs).catch(() => null);
      pushToast({ title: 'Notification preferences saved', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Could not save notification preferences',
        message: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setNotifSaving(false);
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

  const tabs: Array<{ id: ProfileTab; label: string; icon: typeof User }> = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'appearance', label: 'Appearance & Accessibility', icon: Palette },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'language', label: 'Language & Region', icon: Globe },
    { id: 'security', label: 'Account & Security', icon: Lock },
  ];

  return (
    <DashboardLayout
      title="Profile, Preferences & Privacy (India)"
      breadcrumb="CivicTrack India / Account / Settings"
    >
      <div className="max-w-4xl space-y-6">
        <div className="flex items-start gap-3 rounded-xl border border-[var(--color-selection-border)] bg-white px-5 py-4 text-xs text-[#475569] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-400">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
          <div>
            <p className="font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">{t.dpdpNoticeTitle}</p>
            <p className="mt-0.5 leading-relaxed">{t.dpdpNoticeBody}</p>
          </div>
        </div>

        {/* Workspace Tab Switcher */}
        <div className="flex flex-wrap gap-1 rounded-xl border border-[var(--ct-border)] bg-white p-1.5 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
          {tabs.map((tabItem) => {
            const Icon = tabItem.icon;
            const active = activeTab === tabItem.id;
            return (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setActiveTab(tabItem.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--ct-brand)] text-white dark:bg-[var(--ct-brand)]'
                    : 'text-[#475569] hover:bg-slate-50 hover:text-[#0F172A] dark:text-slate-400 dark:hover:bg-[var(--ct-surface-subtle)] dark:hover:text-[#F1F5F9]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tabItem.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Private Profile */}
        {activeTab === 'profile' && (
          <section className="rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-[var(--ct-border)]">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  {profile?.fullName}
                </h2>
                <p className="text-xs text-[#475569] dark:text-slate-400">
                  {privateInfo?.email || firebaseUser?.email} ·{' '}
                  <span className="capitalize font-medium text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                    {profile?.role}
                  </span>
                </p>
              </div>
              {firebaseUser?.emailVerified ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                  <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                  Verified Email
                </span>
              ) : (
                <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  Email verification pending (see Account &amp; Security)
                </span>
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
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-[#F1F5F9]"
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
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-[#F1F5F9]"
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
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-[#F1F5F9]"
                />
              </FormField>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-[var(--ct-brand)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50 dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
                >
                  <Save className="h-4 w-4" />
                  <span>{saving ? 'Saving Changes...' : 'Save Private Profile'}</span>
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Tab 2: Appearance & Accessibility */}
        {activeTab === 'appearance' && (
          <section className="ct-paper space-y-6 rounded-2xl p-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--ct-ink)]">
                Theme &amp; Visual Accessibility
              </h2>
              <p className="mt-1 text-xs text-[var(--ct-muted)]">
                Preferences take effect immediately across all dashboards, maps, and forms, and are
                saved to your browser. Active resolved theme:{' '}
                <strong className="capitalize text-[var(--ct-accent)]">
                  {colorTheme} · {resolvedTheme}
                </strong>
                .
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold text-[var(--ct-muted)]">
                Visual Palette Theme
              </p>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {COLOR_THEMES.map((theme) => {
                  const active = colorTheme === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => setColorTheme(theme.id)}
                      className={`ct-card-hover flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-all ${
                        active
                          ? 'border-[var(--ct-accent)] bg-[var(--ct-surface-subtle)] shadow-sm'
                          : 'border-[var(--ct-border)] bg-[var(--ct-surface)] hover:bg-[var(--ct-surface-subtle)]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="flex -space-x-1.5">
                          {theme.swatches.map((hex) => (
                            <span
                              key={hex}
                              className="h-4 w-4 rounded-full ring-2 ring-[var(--ct-surface)]"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                        {active && <CheckCircle2 className="h-4 w-4 text-[var(--ct-accent)]" />}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[var(--ct-ink)]">{theme.name}</p>
                        <p className="mt-0.5 text-xs text-[var(--ct-muted)]">{theme.tagline}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[var(--ct-border)] pt-5">
              <p className="text-xs font-semibold text-[var(--ct-muted)]">
                Color Theme Mode
              </p>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-3">
                {(
                  [
                    {
                      id: 'light' as ThemePreference,
                      label: 'Light',
                      desc: 'Clean civic slate & deep forest contrast',
                      icon: Sun,
                    },
                    {
                      id: 'dark' as ThemePreference,
                      label: 'Dark',
                      desc: 'Low-glare charcoal & pine surfaces',
                      icon: Moon,
                    },
                    {
                      id: 'system' as ThemePreference,
                      label: 'System Default',
                      desc: 'Follows your OS display preference',
                      icon: Monitor,
                    },
                  ] as const
                ).map((mode) => {
                  const Icon = mode.icon;
                  const active = themePreference === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setThemePreference(mode.id)}
                      className={`flex flex-col items-start gap-1.5 rounded-xl border p-4 text-left transition-colors ${
                        active
                          ? 'border-[var(--color-selection-border)] bg-[var(--color-selection-background)] dark:border-[var(--color-selection-border)] dark:bg-[var(--color-selection-background)]'
                          : 'border-slate-200 bg-[var(--ct-canvas)] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:hover:bg-[var(--color-hover-background)]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <Icon
                          className={`h-4 w-4 ${
                            active
                              ? 'text-[var(--ct-accent)] dark:text-[var(--ct-accent)]'
                              : 'text-[#475569] dark:text-slate-400'
                          }`}
                        />
                        {active && (
                          <CheckCircle2 className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                        )}
                      </div>
                      <span className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        {mode.label}
                      </span>
                      <span className="text-xs text-[#475569] dark:text-slate-400">{mode.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5 dark:border-[var(--ct-border)]">
              <p className="text-xs font-semibold text-[#475569] dark:text-slate-400">
                Interface Text Size
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {(
                  [
                    { id: '100' as TextScale, label: 'Standard (100%)' },
                    { id: '112' as TextScale, label: 'Comfortable (112%)' },
                    { id: '125' as TextScale, label: 'Large (125%)' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTextScale(opt.id)}
                    className={`rounded-lg border px-4 py-2 text-xs font-semibold transition-colors ${
                      textScale === opt.id
                        ? 'border-[var(--color-selection-border)] bg-[var(--ct-brand)] text-white dark:border-[var(--color-selection-border)] dark:bg-[var(--ct-brand)]'
                        : 'border-slate-200 bg-white text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-[#F1F5F9] dark:hover:bg-[var(--color-hover-background)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-5 dark:border-[var(--ct-border)]">
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 bg-[var(--ct-canvas)] p-4 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]">
                <div className="flex items-start gap-3">
                  <Eye className="mt-0.5 h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                  <div>
                    <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      High Contrast Mode
                    </p>
                    <p className="text-xs text-[#475569] dark:text-slate-400">
                      Strengthens foreground-to-background contrast across controls, forms, and focus outlines.
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={highContrast}
                  onChange={(e) => setHighContrast(e.target.checked)}
                  className="h-4 w-4 accent-[var(--color-control-checked)]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 bg-[var(--ct-canvas)] p-4 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]">
                <div>
                  <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                    Reduce Motion &amp; Transitions
                  </p>
                  <p className="text-xs text-[#475569] dark:text-slate-400">
                    Minimizes CSS transitions and animated scroll behavior across dialogs and views.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={reducedMotion}
                  onChange={(e) => setReducedMotion(e.target.checked)}
                  className="h-4 w-4 accent-[var(--color-control-checked)]"
                />
              </label>
            </div>
          </section>
        )}

        {/* Tab 3: Notification Preferences */}
        {activeTab === 'notifications' && (
          <section className="rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
            <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Civic Alert &amp; Notification Subscriptions
            </h2>
            <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
              Control which complaint lifecycle notifications are saved to your account feed.
            </p>

            {notifLoading ? (
              <p className="mt-6 text-xs text-[#475569] dark:text-slate-400">
                Loading notification settings...
              </p>
            ) : (
              <form onSubmit={handleSaveNotificationPrefs} className="mt-5 space-y-3">
                {(
                  [
                    {
                      key: 'issueStatusUpdates' as const,
                      title: 'Issue Status Transitions',
                      desc: 'Alert me when a reported or followed issue moves between Under Review, Assigned, or In Progress.',
                    },
                    {
                      key: 'assignmentUpdates' as const,
                      title: 'Officer & Department Dispatches',
                      desc: 'Notify when municipal departments or field officers accept or inspect a complaint.',
                    },
                    {
                      key: 'commentsAndReplies' as const,
                      title: 'Official Remarks & Public Comments',
                      desc: 'Notify when officers request clarification or community members respond.',
                    },
                    {
                      key: 'resolutionUpdates' as const,
                      title: 'Resolution & Verification Requests',
                      desc: 'Prompt me when after-repair photos are uploaded and citizen verification is ready.',
                    },
                    {
                      key: 'departmentAnnouncements' as const,
                      title: 'Department & Escalation Alerts',
                      desc: 'SLA escalation notifications and ward-level municipal advisories.',
                    },
                    {
                      key: 'systemNotifications' as const,
                      title: 'System & Account Security Notices',
                      desc: 'Platform updates, verification reminders, and account changes.',
                    },
                    {
                      key: 'emailNotifications' as const,
                      title: 'Email Digest Preference',
                      desc: 'Opt-in preference for future municipal email digests when configured by administrators.',
                    },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 bg-[var(--ct-canvas)] p-4 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#475569] dark:text-slate-400">{item.desc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={notifPrefs[item.key]}
                      onChange={(e) =>
                        setNotifPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[var(--color-control-checked)]"
                    />
                  </label>
                ))}

                <div className="pt-3">
                  <button
                    type="submit"
                    disabled={notifSaving}
                    className="inline-flex items-center gap-2 rounded-lg bg-[var(--ct-brand)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--ct-brand-strong)] disabled:opacity-50 dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
                  >
                    <Save className="h-4 w-4" />
                    <span>{notifSaving ? 'Saving Preferences...' : 'Save Notification Settings'}</span>
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        {/* Tab 4: Language & Region */}
        {activeTab === 'language' && (
          <section className="space-y-5 rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                Language &amp; Indian Regional Formatting
              </h2>
              <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                CivicTrack India displays timestamps in Indian Standard Time (IST, Asia/Kolkata),
                metrics in Indian number formatting, and supports bilingual English / Hindi labels.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  language === 'en'
                    ? 'ct-selected'
                    : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)]'
                }`}
              >
                <p className="text-sm font-semibold text-[var(--ct-ink)]">
                  English (India)
                </p>
                <p className="mt-1 text-xs text-[var(--ct-muted)]">
                  Default civic taxonomy &amp; SLA administrative terminology
                </p>
              </button>

              <button
                type="button"
                onClick={() => setLanguage('hi')}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  language === 'hi'
                    ? 'ct-selected'
                    : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)]'
                }`}
              >
                <p className="text-sm font-semibold text-[var(--ct-ink)]">
                  हिन्दी (Hindi)
                </p>
                <p className="mt-1 text-xs text-[var(--ct-muted)]">
                  द्विभाषी नेविगेशन, शिकायत प्रपत्र और नागरिक सहायता मार्गदर्शिका
                </p>
              </button>

              <button
                type="button"
                onClick={() => setLanguage('bn')}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  language === 'bn'
                    ? 'ct-selected'
                    : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] dark:bg-[var(--ct-surface-subtle)]'
                }`}
              >
                <p className="text-sm font-semibold text-[var(--ct-ink)]">
                  বাংলা (Bengali)
                </p>
                <p className="mt-1 text-xs text-[var(--ct-muted)]">
                  বাংলা নেভিগেশন, বিভাগ এবং নাগরিক অভিযোগ ফর্ম
                </p>
              </button>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-4 dark:bg-[var(--ct-surface-subtle)]">
              <div>
                <p className="text-sm font-semibold text-[var(--ct-ink)]">
                  Simple Language Guidance
                </p>
                <p className="text-xs text-[var(--ct-muted)]">
                  Prefer shorter, plain-language prompts and status explanations where available.
                </p>
              </div>
              <input
                type="checkbox"
                checked={simpleLanguage}
                onChange={(e) => setSimpleLanguage(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-control-checked)]"
              />
            </label>

            <dl className="grid gap-4 rounded-xl border border-slate-200 bg-[var(--ct-canvas)] p-4 text-xs dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] sm:grid-cols-3">
              <div>
                <dt className="text-[#475569] dark:text-slate-400">Timezone Standard</dt>
                <dd className="mt-1 font-mono font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  IST (UTC+05:30)
                </dd>
              </div>
              <div>
                <dt className="text-[#475569] dark:text-slate-400">Mobile Validation</dt>
                <dd className="mt-1 font-mono font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  +91 [6-9]XXXXXXXXX
                </dd>
              </div>
              <div>
                <dt className="text-[#475569] dark:text-slate-400">Postal Jurisdiction</dt>
                <dd className="mt-1 font-mono font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                  6-digit PIN · 28 States &amp; 8 UTs
                </dd>
              </div>
            </dl>
          </section>
        )}

        {/* Tab 5: Account & Security */}
        {activeTab === 'security' && (
          <div className="space-y-6">
            <section className="rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
              <h2 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                Email Verification &amp; Session Status
              </h2>
              <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                Signed in as{' '}
                <strong className="font-mono text-[#0F172A] dark:text-[#F1F5F9]">
                  {privateInfo?.email || firebaseUser?.email}
                </strong>{' '}
                · Account ID:{' '}
                <span className="font-mono">{firebaseUser?.uid.slice(0, 12)}...</span>
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                {firebaseUser?.emailVerified ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                    <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                    Email Verified via Firebase Authentication
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        await resendVerification();
                        pushToast({ title: 'Verification link sent', variant: 'success' });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-300"
                    >
                      <MailCheck className="h-3.5 w-3.5" />
                      Resend Verification Email
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await refreshSession();
                        pushToast({ title: 'Session refreshed', variant: 'info' });
                      }}
                      className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-[#0F172A] dark:border-[var(--ct-border)] dark:text-[#F1F5F9]"
                    >
                      Refresh Verification Status
                    </button>
                  </>
                )}
              </div>
            </section>

            <section className="rounded-xl border border-red-200 bg-white p-6 dark:border-red-900/60 dark:bg-[var(--ct-surface)]">
              <h2 className="font-display text-base font-semibold text-[#DC2626] dark:text-red-400">
                Account Deactivation
              </h2>
              <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
                Deactivating your account suspends access to your workspace while preserving historical
                municipal audit records.
              </p>
              <button
                type="button"
                onClick={() => setDeactivateOpen(true)}
                className="mt-4 rounded-lg border border-red-200 px-4 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30"
              >
                Deactivate My Account
              </button>
            </section>
          </div>
        )}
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
