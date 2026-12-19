import React from 'react';
import { BarChart3, BookOpen, FileText, HelpCircle, Keyboard, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SettingsCard, SettingsSectionHeader } from './SettingsPrimitives';

export function HelpSupportSection() {
  const quickLinks = [
    {
      title: 'Civic Help & AI Assistant',
      desc: 'Ask questions about complaint workflows, routing, and escalation.',
      to: '/help',
      icon: HelpCircle,
    },
    {
      title: 'Report a Civic Issue',
      desc: 'Open the guided complaint submission wizard.',
      to: '/report',
      icon: FileText,
    },
    {
      title: 'Public Transparency Portal',
      desc: 'View aggregated civic resolution metrics and SLA performance.',
      to: '/transparency',
      icon: BarChart3,
    },
    {
      title: 'Interactive Civic Map',
      desc: 'Explore public civic complaints across wards and cities.',
      to: '/map',
      icon: MapPin,
    },
  ];

  return (
    <div className="space-y-6">
      <SettingsSectionHeader
        title="Help &amp; Support"
        description="Guides, accessibility shortcuts, and direct navigation to CivicTrack support tools."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        {quickLinks.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className="group rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-surface)] p-5 transition hover:border-[var(--color-selection-border)]"
            >
              <div className="flex items-start gap-3">
                <div className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-2.5 text-[var(--color-selection-icon)]">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[var(--ct-ink)] group-hover:text-[var(--color-selection-text)]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--ct-muted)]">{item.desc}</p>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <SettingsCard title="Keyboard &amp; Accessibility Tips">
        <div className="space-y-2 text-xs text-[var(--ct-muted)]">
          <p className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 shrink-0 text-[var(--color-selection-icon)]" />
            <span>
              Use <kbd className="rounded border border-[var(--ct-border)] px-1.5 py-0.5 font-mono text-[10px]">Tab</kbd> and{' '}
              <kbd className="rounded border border-[var(--ct-border)] px-1.5 py-0.5 font-mono text-[10px]">Shift+Tab</kbd> to navigate all settings controls, category cards, and dialogs.
            </span>
          </p>
          <p className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 shrink-0 text-[var(--color-selection-icon)]" />
            <span>
              Enable <strong>Simple Language Guidance</strong> or <strong>High Contrast Mode</strong> under Language &amp; Accessibility for clearer labels and stronger borders.
            </span>
          </p>
        </div>
      </SettingsCard>
    </div>
  );
}
