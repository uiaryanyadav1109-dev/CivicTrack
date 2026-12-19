import React from 'react';

export function SettingsSectionHeader({
  title,
  description,
  badge,
}: {
  title: string;
  description: string;
  badge?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ct-border)] pb-4">
      <div>
        <h2 className="font-display text-lg font-semibold text-[var(--ct-ink)]">{title}</h2>
        <p className="mt-1 text-xs text-[var(--ct-muted)]">{description}</p>
      </div>
      {badge}
    </div>
  );
}

export function SettingsCard({
  title,
  description,
  children,
  danger = false,
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <section
      className={`rounded-2xl border p-5 sm:p-6 transition-colors ${
        danger
          ? 'border-red-300/80 bg-red-50/40 dark:border-red-900/60 dark:bg-red-950/15'
          : 'border-[var(--ct-border)] bg-[var(--ct-surface)] shadow-sm'
      }`}
    >
      {(title || description) && (
        <div className="mb-4">
          {title && (
            <h3
              className={`font-display text-sm font-semibold ${
                danger ? 'text-red-700 dark:text-red-400' : 'text-[var(--ct-ink)]'
              }`}
            >
              {title}
            </h3>
          )}
          {description && (
            <p className="mt-1 text-xs text-[var(--ct-muted)]">{description}</p>
          )}
        </div>
      )}
      {children}
    </section>
  );
}

export function SettingsToggle({
  label,
  description,
  checked,
  onChange,
  disabled = false,
  lockedLabel,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  lockedLabel?: string;
}) {
  return (
    <label
      className={`flex items-start justify-between gap-4 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-3.5 transition-colors ${
        disabled ? 'cursor-not-allowed opacity-75' : 'cursor-pointer hover:border-[var(--color-selection-border)]'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-[var(--ct-ink)]">{label}</span>
          {lockedLabel && (
            <span className="rounded-full border border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ct-muted)]">
              {lockedLabel}
            </span>
          )}
        </div>
        {description && <p className="mt-0.5 text-xs text-[var(--ct-muted)]">{description}</p>}
      </div>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => !disabled && onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[var(--color-control-checked)]"
      />
    </label>
  );
}
