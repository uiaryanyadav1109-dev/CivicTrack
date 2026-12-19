import React, { useEffect, useState } from 'react';
import { CheckCircle2, Info, Plug, RefreshCw, AlertCircle } from 'lucide-react';
import { fetchConnectedServicesApi } from '../../services/apiClient';
import { SettingsCard, SettingsSectionHeader } from './SettingsPrimitives';
import type { ConnectedServiceStatus } from '../../types/civic';

export function ConnectedServicesSection() {
  const [services, setServices] = useState<ConnectedServiceStatus[]>([]);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadServices = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchConnectedServicesApi();
      setServices(res.services);
      setCheckedAt(res.checkedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check connected services.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadServices();
  }, []);

  return (
    <div className="space-y-6">
      <SettingsSectionHeader
        title="Connected Services"
        description="Live status of platform integrations configured on the CivicTrack server. No API keys or secrets are ever exposed."
        badge={
          <button
            type="button"
            onClick={loadServices}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ct-ink)] hover:border-[var(--color-selection-border)] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Status
          </button>
        }
      />

      {error && (
        <SettingsCard>
          <p className="flex items-center gap-2 text-xs text-red-600 dark:text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </p>
        </SettingsCard>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {services.map((svc) => (
          <SettingsCard key={svc.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-2 text-[var(--color-selection-icon)]">
                  <Plug className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[var(--ct-ink)]">{svc.name}</h3>
                  <p className="mt-0.5 text-[11px] uppercase tracking-wider text-[var(--ct-muted)]">
                    {svc.category}
                  </p>
                </div>
              </div>

              {svc.status === 'connected' ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  Connected
                </span>
              ) : svc.status === 'fallback' ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  <Info className="h-3 w-3" />
                  Public Fallback
                </span>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ct-muted)]">
                  Not Configured
                </span>
              )}
            </div>

            <p className="mt-3 text-xs text-[var(--ct-ink)]">{svc.purpose}</p>
            <p className="mt-1.5 text-[11px] text-[var(--ct-muted)]">{svc.detail}</p>
          </SettingsCard>
        ))}
      </div>

      {checkedAt && (
        <p className="text-right font-mono text-[11px] text-[var(--ct-muted)]">
          Last verified: {new Date(checkedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
        </p>
      )}
    </div>
  );
}
