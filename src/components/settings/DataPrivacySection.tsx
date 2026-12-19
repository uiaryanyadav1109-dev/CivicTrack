import React, { useState } from 'react';
import { Database, Download, FileSpreadsheet, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { exportUserDataApi } from '../../services/apiClient';
import { useToast } from '../../context/ToastContext';
import { SettingsCard, SettingsSectionHeader } from './SettingsPrimitives';

interface DataPrivacySectionProps {
  onGoToAccountDeletion: () => void;
}

export function DataPrivacySection({ onGoToAccountDeletion }: DataPrivacySectionProps) {
  const { pushToast } = useToast();
  const [exporting, setExporting] = useState<'json' | 'csv' | null>(null);

  const handleDownload = async (format: 'json' | 'csv') => {
    setExporting(format);
    try {
      const blob = await exportUserDataApi(format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        format === 'csv'
          ? 'civictrack-my-complaints.csv'
          : 'civictrack-personal-data.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      pushToast({
        title: `Exported ${format.toUpperCase()} archive`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Export failed',
        message: err instanceof Error ? err.message : 'Unable to generate export.',
        variant: 'error',
      });
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      <SettingsSectionHeader
        title="Data &amp; Privacy Management"
        description="Export your personal records, review what CivicTrack stores, and understand our civic retention policy."
      />

      <SettingsCard
        title="Download Your Data"
        description="Exports include only records belonging to your authenticated account."
      >
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => handleDownload('json')}
            disabled={exporting !== null}
            className="ct-btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            {exporting === 'json' ? 'Preparing JSON...' : 'Download Personal Data (JSON)'}
          </button>

          <button
            type="button"
            onClick={() => handleDownload('csv')}
            disabled={exporting !== null}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-4 py-2.5 text-xs font-semibold text-[var(--ct-ink)] hover:border-[var(--color-selection-border)] disabled:opacity-60"
          >
            <FileSpreadsheet className="h-4 w-4" />
            {exporting === 'csv' ? 'Preparing CSV...' : 'Export My Complaints (CSV)'}
          </button>
        </div>
      </SettingsCard>

      <SettingsCard
        title="Data Categories Held by CivicTrack"
        description="Summary of personal and operational data stored for your account."
      >
        <dl className="grid gap-3 text-xs sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-3.5">
            <dt className="inline-flex items-center gap-1.5 font-semibold text-[var(--ct-ink)]">
              <Database className="h-3.5 w-3.5 text-[var(--color-selection-icon)]" />
              Identity &amp; Private Contact
            </dt>
            <dd className="mt-1 text-[var(--ct-muted)]">
              Full name, verified email, optional mobile number, and private address/PIN stored under owner-only Firestore rules.
            </dd>
          </div>
          <div className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-3.5">
            <dt className="inline-flex items-center gap-1.5 font-semibold text-[var(--ct-ink)]">
              <Database className="h-3.5 w-3.5 text-[var(--color-selection-icon)]" />
              Civic Complaints &amp; Evidence
            </dt>
            <dd className="mt-1 text-[var(--ct-muted)]">
              Issue descriptions, EXIF-stripped photos, ward coordinates, status history, and resolution feedback.
            </dd>
          </div>
        </dl>

        <div className="mt-4 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] p-4 text-xs text-[var(--ct-muted)]">
          <p className="font-semibold text-[var(--ct-ink)]">Retention &amp; Municipal Accountability Policy</p>
          <p className="mt-1">
            Personal preferences and private contact details can be updated or removed. Submitted civic complaints, inspection logs, and official resolution evidence remain preserved in anonymized/archived form to maintain municipal audit integrity.
          </p>
          <div className="mt-3 flex flex-wrap gap-4">
            <Link to="/transparency" className="font-semibold text-[var(--color-selection-text)] hover:underline">
              Public Transparency Portal &rarr;
            </Link>
            <button
              type="button"
              onClick={onGoToAccountDeletion}
              className="inline-flex items-center gap-1 font-semibold text-red-600 hover:underline dark:text-red-400"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Go to Account Deletion Request
            </button>
          </div>
        </div>
      </SettingsCard>
    </div>
  );
}
