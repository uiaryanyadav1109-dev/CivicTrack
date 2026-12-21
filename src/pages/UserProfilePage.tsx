import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  ChevronRight,
  Database,
  Globe,
  HelpCircle,
  KeyRound,
  Lock,
  MapPin,
  Palette,
  Plug,
  RotateCcw,
  Save,
  Search,
  Sliders,
  User,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { DashboardLayout } from '../components/DashboardLayout';
import type { IndiaLocationValue } from '../components/IndiaLocationSelector';
import { ConfirmDialog } from '../components/UiPrimitives';
import { AccountSection } from '../components/settings/AccountSection';
import { AppearanceSection } from '../components/settings/AppearanceSection';
import { ConnectedServicesSection } from '../components/settings/ConnectedServicesSection';
import { DataPrivacySection } from '../components/settings/DataPrivacySection';
import { HelpSupportSection } from '../components/settings/HelpSupportSection';
import { LanguageAccessibilitySection } from '../components/settings/LanguageAccessibilitySection';
import { LocationMapsSection } from '../components/settings/LocationMapsSection';
import { NotificationsSection } from '../components/settings/NotificationsSection';
import { PreferencesSection } from '../components/settings/PreferencesSection';
import { ProfileSection } from '../components/settings/ProfileSection';
import { SecurityPrivacySection } from '../components/settings/SecurityPrivacySection';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useThemePreferences } from '../context/ThemePreferencesContext';
import { useToast } from '../context/ToastContext';
import {
  fetchUserSettingsApi,
  saveNotificationPreferencesApi,
  saveUserSettingsApi,
} from '../services/apiClient';
import {
  fetchNotificationPreferences,
  fetchUserSettings,
  saveNotificationPreferences,
  saveUserSettings,
} from '../services/civicService';
import type {
  AuthorityLevel,
  NotificationPreferences,
  UserSessionSummary,
  UserSettings,
} from '../types/civic';
import {
  isValidIndianMobile,
  isValidIndianPinCode,
  normalizeIndianMobile,
} from '../utils/indiaGeo';
import { BASEMAP_STORAGE_KEY } from '../utils/mapConfig';

type SettingsSectionId =
  | 'profile'
  | 'account'
  | 'security'
  | 'appearance'
  | 'language'
  | 'notifications'
  | 'maps'
  | 'preferences'
  | 'connected'
  | 'data'
  | 'help';

interface SectionMeta {
  id: SettingsSectionId;
  label: string;
  group: 'Personal' | 'Experience' | 'Security & Data' | 'Platform';
  keywords: string;
  icon: typeof User;
}

const SETTINGS_SECTIONS: SectionMeta[] = [
  {
    id: 'profile',
    label: 'My Profile',
    group: 'Personal',
    keywords: 'name avatar photo bio locality address pin visibility',
    icon: User,
  },
  {
    id: 'account',
    label: 'Account Settings',
    group: 'Personal',
    keywords: 'email verification phone password deactivate delete account',
    icon: KeyRound,
  },
  {
    id: 'security',
    label: 'Security & Privacy',
    group: 'Security & Data',
    keywords: 'sessions device sign out 2fa privacy attribution',
    icon: Lock,
  },
  {
    id: 'appearance',
    label: 'Appearance & Themes',
    group: 'Experience',
    keywords: 'theme palette aurora emerald sunset midnight paper dark light density contrast motion',
    icon: Palette,
  },
  {
    id: 'language',
    label: 'Language & Accessibility',
    group: 'Experience',
    keywords: 'english hindi bengali voice speech date time timezone ist simple language',
    icon: Globe,
  },
  {
    id: 'notifications',
    label: 'Notifications',
    group: 'Experience',
    keywords: 'alerts email quiet hours digest sla escalation comments',
    icon: Bell,
  },
  {
    id: 'maps',
    label: 'Location & Maps',
    group: 'Experience',
    keywords: 'basemap street satellite terrain hybrid zoom geolocation distance precision',
    icon: MapPin,
  },
  {
    id: 'preferences',
    label: 'Workspace Preferences',
    group: 'Experience',
    keywords: 'role citizen authority field officer admin dashboard queue sort',
    icon: Sliders,
  },
  {
    id: 'connected',
    label: 'Connected Services',
    group: 'Platform',
    keywords: 'firebase gemini geniffy maptiler smtp integrations status',
    icon: Plug,
  },
  {
    id: 'data',
    label: 'Data & Privacy',
    group: 'Security & Data',
    keywords: 'export json csv download retention policy deletion',
    icon: Database,
  },
  {
    id: 'help',
    label: 'Help & Support',
    group: 'Platform',
    keywords: 'support guide shortcuts keyboard accessibility faq',
    icon: HelpCircle,
  },
];

const DEFAULT_NOTIF_PREFS: Omit<NotificationPreferences, 'uid' | 'updatedAt'> = {
  issueStatusUpdates: true,
  assignmentUpdates: true,
  commentsAndReplies: true,
  resolutionUpdates: true,
  departmentAnnouncements: true,
  systemNotifications: true,
  emailNotifications: false,
  securityAlerts: true,
  communityActivity: true,
  slaWarnings: true,
  escalationAlerts: true,
  quietHoursEnabled: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  digestFrequency: 'instant',
};

function createDefaultSettings(uid: string): UserSettings {
  return {
    uid,
    displayName: '',
    bio: '',
    locality: '',
    dateOfBirth: '',
    profileVisibility: 'authority_only',
    showDisplayName: true,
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
    voiceInputEnabled: true,
    readAloudEnabled: true,
    defaultMapStyle: 'street',
    defaultMapZoom: 12,
    locationSharingEnabled: true,
    defaultSearchArea: '',
    distanceUnit: 'km',
    publicLocationPrecision: 'ward_area',
    complaintVisibilityDefault: 'public_anonymized',
    notificationPrivacy: 'full_preview',
    defaultDashboardView: 'overview',
    autoSaveDrafts: true,
    showNearbyAlerts: true,
    defaultQueueSort: 'priority',
    showUnassignedFirst: true,
    autoOpenNavigation: true,
    preferLowDataUploads: false,
    requireReasonForOverrides: true,
  };
}

export default function UserProfilePage() {
  const { section } = useParams<{ section?: string }>();
  const {
    firebaseUser,
    profile,
    privateInfo,
    authorityMember,
    updateProfileData,
    resendVerification,
    refreshSession,
    sendResetEmail,
    signOutUser,
  } = useAuth();
  const { setLanguage, setSimpleLanguage } = useLanguage();
  const {
    setThemePreference,
    setColorTheme,
    setInterfaceDensity,
    setTextScale,
    setHighContrast,
    setReducedMotion,
  } = useThemePreferences();
  const { pushToast } = useToast();

  const initialSection: SettingsSectionId = SETTINGS_SECTIONS.some((s) => s.id === section)
    ? (section as SettingsSectionId)
    : 'profile';

  const [activeSection, setActiveSection] = useState<SettingsSectionId>(initialSection);
  const [searchQuery, setSearchQuery] = useState('');

  // Profile fields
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

  // Unified Settings & Session state
  const [settings, setSettings] = useState<UserSettings>(() =>
    createDefaultSettings(firebaseUser?.uid || 'guest')
  );
  const [savedSettingsSnapshot, setSavedSettingsSnapshot] = useState<string>('');
  const [sessionSummary, setSessionSummary] = useState<UserSessionSummary | null>(null);
  const [actorLevel, setActorLevel] = useState<AuthorityLevel | null>(null);

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);

  const [notifPrefs, setNotifPrefs] =
    useState<Omit<NotificationPreferences, 'uid' | 'updatedAt'>>(DEFAULT_NOTIF_PREFS);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifSaving, setNotifSaving] = useState(false);

  useEffect(() => {
    if (section && SETTINGS_SECTIONS.some((s) => s.id === section)) {
      setActiveSection(section as SettingsSectionId);
    }
  }, [section]);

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

  // Hydrate unified settings & notification preferences from Firestore + Backend
  useEffect(() => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    let active = true;

    setNotifLoading(true);
    fetchNotificationPreferences(uid)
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
          securityAlerts: true,
          communityActivity: prefs.communityActivity !== false,
          slaWarnings: prefs.slaWarnings !== false,
          escalationAlerts: prefs.escalationAlerts !== false,
          quietHoursEnabled: Boolean(prefs.quietHoursEnabled),
          quietHoursStart: prefs.quietHoursStart || '22:00',
          quietHoursEnd: prefs.quietHoursEnd || '07:00',
          digestFrequency: prefs.digestFrequency || 'instant',
        });
      })
      .finally(() => {
        if (active) setNotifLoading(false);
      });

    Promise.all([
      fetchUserSettings(uid).catch(() => null),
      fetchUserSettingsApi().catch(() => null),
    ]).then(([firestoreSettings, apiRes]) => {
      if (!active) return;
      const merged: UserSettings = {
        ...createDefaultSettings(uid),
        ...(apiRes?.settings || {}),
        ...(firestoreSettings || {}),
        uid,
      };
      setSettings(merged);
      setSavedSettingsSnapshot(JSON.stringify(merged));
      if (apiRes?.session) setSessionSummary(apiRes.session);
      if (apiRes?.actor?.authorityLevel) {
        setActorLevel(apiRes.actor.authorityLevel as AuthorityLevel);
      }
      try {
        window.localStorage.setItem(BASEMAP_STORAGE_KEY, merged.defaultMapStyle);
      } catch {
        // Ignore storage error
      }
    });

    return () => {
      active = false;
    };
  }, [firebaseUser?.uid]);

  const settingsDirty = useMemo(() => {
    if (!savedSettingsSnapshot) return false;
    return JSON.stringify(settings) !== savedSettingsSnapshot;
  }, [settings, savedSettingsSnapshot]);

  useEffect(() => {
    if (!settingsDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [settingsDirty]);

  const patchSettings = (patch: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const persistSettings = async (override?: UserSettings) => {
    const uid = firebaseUser?.uid;
    if (!uid) return;
    const target = override || settings;
    setSavingSettings(true);
    try {
      const apiRes = await saveUserSettingsApi(target).catch(() => null);
      const normalized = apiRes?.settings ?? target;
      const { uid: _u, updatedAt: _t, ...rest } = normalized;
      await saveUserSettings(uid, rest);
      setSettings(normalized);
      setSavedSettingsSnapshot(JSON.stringify(normalized));
      pushToast({ title: 'Settings saved & synchronized', variant: 'success' });
    } catch (err) {
      if (savedSettingsSnapshot) {
        try {
          const previous = JSON.parse(savedSettingsSnapshot) as UserSettings;
          setSettings(previous);
          setColorTheme(previous.colorTheme);
          setThemePreference(previous.themePreference);
        } catch {
          // Ignore snapshot parse error
        }
      }
      pushToast({
        title: 'Could not save settings',
        message: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;

    const cleanPhone = phone.trim();
    if (cleanPhone && !isValidIndianMobile(cleanPhone)) {
      pushToast({
        title: 'Invalid Indian mobile number',
        message: 'Enter a valid 10-digit Indian mobile number starting with 6–9.',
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

    setSavingProfile(true);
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
      await persistSettings();
    } catch (err) {
      pushToast({
        title: 'Profile update failed',
        message: err instanceof Error ? err.message : 'Unable to save profile.',
        variant: 'error',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpdateAvatar = async (nextUrl: string) => {
    await updateProfileData({
      fullName: fullName || profile?.fullName || 'Citizen',
      phone,
      address,
      pinCode: indiaLoc.pinCode,
      stateUt: indiaLoc.stateUt,
      district: indiaLoc.district,
      cityTown: indiaLoc.cityTown,
      profileImage: nextUrl,
    });
    pushToast({
      title: nextUrl ? 'Profile photo updated' : 'Profile photo removed',
      variant: 'success',
    });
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
    setSavingProfile(true);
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
      setSavingProfile(false);
    }
  };

  const handleResetDefaults = () => {
    const uid = firebaseUser?.uid || 'guest';
    const defaults = createDefaultSettings(uid);
    setSettings(defaults);
    setThemePreference(defaults.themePreference);
    setColorTheme(defaults.colorTheme);
    setInterfaceDensity(defaults.interfaceDensity);
    setTextScale(defaults.textScale);
    setHighContrast(defaults.highContrast);
    setReducedMotion(defaults.reducedMotion);
    setLanguage(defaults.language);
    setSimpleLanguage(defaults.simpleLanguage);
    try {
      window.localStorage.setItem(BASEMAP_STORAGE_KEY, defaults.defaultMapStyle);
    } catch {
      // Ignore
    }
    pushToast({
      title: 'Reset to default preferences',
      message: 'Click Save Changes to sync defaults to your account.',
      variant: 'info',
    });
  };

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SETTINGS_SECTIONS;
    return SETTINGS_SECTIONS.filter(
      (s) =>
        s.label.toLowerCase().includes(q) ||
        s.keywords.toLowerCase().includes(q) ||
        s.group.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const activeMeta = SETTINGS_SECTIONS.find((s) => s.id === activeSection) || SETTINGS_SECTIONS[0];

  return (
    <DashboardLayout title="Profile, Account & Settings" breadcrumb="Settings">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Top Header + Breadcrumbs */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ct-border)] pb-5">
          <div>
            <nav aria-label="Breadcrumb" className="mb-1.5 flex items-center gap-1.5 text-xs text-[var(--ct-muted)]">
              <Link to="/dashboard" className="hover:text-[var(--ct-ink)]">
                Dashboard
              </Link>
              <ChevronRight className="h-3.5 w-3.5" />
              <span>Settings</span>
              <ChevronRight className="h-3.5 w-3.5" />
              <span className="font-semibold text-[var(--ct-ink)]">{activeMeta.label}</span>
            </nav>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--ct-ink)]">
              Profile, Account &amp; Settings
            </h1>
            <p className="mt-1 text-sm text-[var(--ct-muted)]">
              Manage your personal profile, security, theme, language, maps, and privacy controls.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3.5 py-2 text-xs font-medium text-[var(--ct-muted)] hover:border-[var(--color-selection-border)] hover:text-[var(--ct-ink)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Defaults
            </button>
          </div>
        </div>

        {/* Unsaved Changes Banner */}
        {settingsDirty && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-selection-border)] bg-[var(--color-selection-background)] px-4 py-3 text-xs">
            <span className="inline-flex items-center gap-2 font-medium text-[var(--color-selection-text)]">
              <AlertCircle className="h-4 w-4" />
              You have unsaved preference changes.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (savedSettingsSnapshot) {
                    setSettings(JSON.parse(savedSettingsSnapshot) as UserSettings);
                  }
                }}
                className="rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 py-1.5 font-medium text-[var(--ct-ink)]"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => persistSettings()}
                disabled={savingSettings}
                className="ct-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 font-semibold disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                {savingSettings ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        )}

        {/* Responsive Shell: Sidebar (Desktop) + Pill Nav (Mobile) */}
        <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="space-y-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--ct-muted)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search settings..."
                aria-label="Search settings"
                className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] py-2 pl-9 pr-3 text-xs text-[var(--ct-ink)] placeholder:text-[var(--ct-muted)]"
              />
            </div>

            {/* Mobile horizontal nav */}
            <nav
              aria-label="Settings sections"
              className="flex gap-1.5 overflow-x-auto pb-2 lg:hidden"
            >
              {filteredSections.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveSection(item.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                      active
                        ? 'ct-selected'
                        : 'border-[var(--ct-border)] bg-[var(--ct-surface)] text-[var(--ct-muted)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </nav>

            {/* Desktop grouped sidebar */}
            <nav
              aria-label="Settings categories"
              className="hidden space-y-4 rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-surface)] p-3 lg:block"
            >
              {(['Personal', 'Experience', 'Security & Data', 'Platform'] as const).map((group) => {
                const groupItems = filteredSections.filter((s) => s.group === group);
                if (groupItems.length === 0) return null;
                return (
                  <div key={group} className="space-y-1">
                    <p className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ct-muted)]">
                      {group}
                    </p>
                    {groupItems.map((item) => {
                      const Icon = item.icon;
                      const active = activeSection === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveSection(item.id)}
                          className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                            active
                              ? 'ct-selected'
                              : 'text-[var(--ct-muted)] hover:bg-[var(--ct-surface-subtle)] hover:text-[var(--ct-ink)]'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
              {filteredSections.length === 0 && (
                <p className="px-2 py-3 text-xs text-[var(--ct-muted)]">
                  No matching settings found.
                </p>
              )}
            </nav>
          </aside>

          {/* Active Section Content */}
          <div className="min-w-0">
            {activeSection === 'profile' && (
              <ProfileSection
                profile={profile}
                privateInfo={privateInfo}
                email={privateInfo?.email || firebaseUser?.email || ''}
                fullName={fullName}
                setFullName={setFullName}
                phone={phone}
                setPhone={setPhone}
                address={address}
                setAddress={setAddress}
                indiaLoc={indiaLoc}
                setIndiaLoc={setIndiaLoc}
                settings={settings}
                onPatchSettings={patchSettings}
                onSaveProfile={handleSaveProfile}
                onUpdateAvatar={handleUpdateAvatar}
                saving={savingProfile || savingSettings}
              />
            )}

            {activeSection === 'account' && (
              <AccountSection
                firebaseUser={firebaseUser}
                profile={profile}
                privateInfo={privateInfo}
                onResendVerification={resendVerification}
                onRefreshSession={refreshSession}
                onSendResetEmail={sendResetEmail}
                onOpenDeactivate={() => setDeactivateOpen(true)}
                onDeactivateAfterDeleteRequest={handleDeactivate}
              />
            )}

            {activeSection === 'security' && (
              <SecurityPrivacySection
                session={sessionSummary}
                settings={settings}
                onPatchSettings={patchSettings}
                onSaveSettings={() => persistSettings()}
                onSignOut={signOutUser}
                saving={savingSettings}
              />
            )}

            {activeSection === 'appearance' && (
              <AppearanceSection
                settings={settings}
                onPatchSettings={patchSettings}
                onSaveSettings={() => persistSettings()}
                saving={savingSettings}
              />
            )}

            {activeSection === 'language' && (
              <LanguageAccessibilitySection
                settings={settings}
                onPatchSettings={patchSettings}
                onSaveSettings={() => persistSettings()}
                saving={savingSettings}
              />
            )}

            {activeSection === 'notifications' && (
              <NotificationsSection
                role={profile?.role || 'citizen'}
                notifPrefs={notifPrefs}
                setNotifPrefs={setNotifPrefs}
                loading={notifLoading}
                saving={notifSaving}
                onSave={handleSaveNotificationPrefs}
              />
            )}

            {activeSection === 'maps' && (
              <LocationMapsSection
                settings={settings}
                onPatchSettings={patchSettings}
                onSaveSettings={() => persistSettings()}
                saving={savingSettings}
              />
            )}

            {activeSection === 'preferences' && (
              <PreferencesSection
                profile={profile}
                authorityLevel={authorityMember?.authorityLevel || actorLevel}
                settings={settings}
                onPatchSettings={patchSettings}
                onSaveSettings={() => persistSettings()}
                saving={savingSettings}
              />
            )}

            {activeSection === 'connected' && <ConnectedServicesSection />}

            {activeSection === 'data' && (
              <DataPrivacySection
                onGoToAccountDeletion={() => setActiveSection('account')}
              />
            )}

            {activeSection === 'help' && <HelpSupportSection />}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={deactivateOpen}
        onClose={() => setDeactivateOpen(false)}
        onConfirm={handleDeactivate}
        title="Confirm Account Deactivation"
        message="Are you sure you want to deactivate your CivicTrack account? You will be signed out immediately."
        confirmLabel="Deactivate Account"
        destructive
        loading={savingProfile}
      />
    </DashboardLayout>
  );
}
