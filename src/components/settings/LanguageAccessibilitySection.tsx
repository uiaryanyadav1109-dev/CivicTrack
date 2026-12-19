import React from 'react';
import { Globe, Mic, Volume2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { SettingsCard, SettingsSectionHeader, SettingsToggle } from './SettingsPrimitives';
import type { DateFormatPreference, TimeFormatPreference, UserSettings } from '../../types/civic';

interface LanguageAccessibilitySectionProps {
  settings: UserSettings;
  onPatchSettings: (patch: Partial<UserSettings>) => void;
  onSaveSettings: () => Promise<void>;
  saving: boolean;
}

export function LanguageAccessibilitySection({
  settings,
  onPatchSettings,
  onSaveSettings,
  saving,
}: LanguageAccessibilitySectionProps) {
  const { language, setLanguage, simpleLanguage, setSimpleLanguage } = useLanguage();

  const languages: Array<{
    id: 'en' | 'hi' | 'bn';
    title: string;
    subtitle: string;
  }> = [
    {
      id: 'en',
      title: 'English (India)',
      subtitle: 'Standard English navigation, complaint categories, and official status labels',
    },
    {
      id: 'hi',
      title: 'हिन्दी (Hindi)',
      subtitle: 'देवनागरी नेविगेशन, शिकायत श्रेणियां और नागरिक सहायता',
    },
    {
      id: 'bn',
      title: 'বাংলা (Bengali)',
      subtitle: 'বাংলা নেভিগেশন, বিভাগ এবং নাগরিক অভিযোগ ফর্ম',
    },
  ];

  return (
    <div className="space-y-6">
      <SettingsSectionHeader
        title="Language &amp; Accessibility"
        description="Choose your interface language, regional date/time formatting, simple-language guidance, and voice controls."
      />

      <SettingsCard
        title="Interface Language"
        description="Only languages with verified UI translations are active. Additional Indian languages are staged in the registry."
      >
        <div className="grid gap-3 sm:grid-cols-3">
          {languages.map((lang) => (
            <button
              key={lang.id}
              type="button"
              onClick={() => {
                setLanguage(lang.id);
                onPatchSettings({ language: lang.id });
              }}
              className={`rounded-xl border p-4 text-left transition ${
                language === lang.id
                  ? 'ct-selected'
                  : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] hover:border-[var(--color-selection-border)]'
              }`}
            >
              <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ct-ink)]">
                <Globe className="h-3.5 w-3.5 text-[var(--color-selection-icon)]" />
                {lang.title}
              </p>
              <p className="mt-1 text-xs text-[var(--ct-muted)]">{lang.subtitle}</p>
            </button>
          ))}
        </div>
      </SettingsCard>

      <SettingsCard
        title="Accessibility &amp; Voice Assistance"
        description="Improve readability and control browser speech-to-text and read-aloud helpers."
      >
        <div className="space-y-3">
          <SettingsToggle
            label="Simple Language Guidance"
            description="Prefer shorter, plain-language prompts and status explanations where available."
            checked={simpleLanguage}
            onChange={(v) => {
              setSimpleLanguage(v);
              onPatchSettings({ simpleLanguage: v });
            }}
          />
          <SettingsToggle
            label="Voice-Assisted Reporting (Speech-to-Text)"
            description="Show the microphone dictation button in the complaint reporting wizard (requires browser permission)."
            checked={settings.voiceInputEnabled}
            onChange={(v) => onPatchSettings({ voiceInputEnabled: v })}
          />
          <SettingsToggle
            label="Read-Aloud Complaint Status (Text-to-Speech)"
            description="Enable browser speech synthesis controls on complaint details pages."
            checked={settings.readAloudEnabled}
            onChange={(v) => onPatchSettings({ readAloudEnabled: v })}
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-4 text-xs text-[var(--ct-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <Mic className="h-3.5 w-3.5" /> Microphone is only requested when you click Dictate.
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Volume2 className="h-3.5 w-3.5" /> Read-Aloud uses your browser&apos;s built-in speech engine.
          </span>
        </div>
      </SettingsCard>

      <SettingsCard title="Regional Formatting &amp; Timezone">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--ct-ink)]">
              Date Format
            </label>
            <select
              value={settings.dateFormat}
              onChange={(e) =>
                onPatchSettings({ dateFormat: e.target.value as DateFormatPreference })
              }
              className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-xs text-[var(--ct-ink)]"
            >
              <option value="DD/MM/YYYY">DD/MM/YYYY (19/12/2026)</option>
              <option value="DD MMM YYYY">DD MMM YYYY (19 Dec 2026)</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD (2026-12-19)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--ct-ink)]">
              Time Format
            </label>
            <select
              value={settings.timeFormat}
              onChange={(e) =>
                onPatchSettings({ timeFormat: e.target.value as TimeFormatPreference })
              }
              className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-xs text-[var(--ct-ink)]"
            >
              <option value="12h">12-hour (6:30 PM)</option>
              <option value="24h">24-hour (18:30)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[var(--ct-ink)]">
              Timezone
            </label>
            <select
              value={settings.timezone}
              onChange={(e) => onPatchSettings({ timezone: e.target.value })}
              className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-2 text-xs text-[var(--ct-ink)]"
            >
              <option value="Asia/Kolkata">Asia/Kolkata (IST, UTC+05:30)</option>
              <option value="UTC">UTC</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onSaveSettings}
            disabled={saving}
            className="ct-btn-primary rounded-xl px-5 py-2 text-xs font-semibold disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Language &amp; Region'}
          </button>
        </div>
      </SettingsCard>
    </div>
  );
}
