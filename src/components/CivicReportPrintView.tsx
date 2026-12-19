import React from 'react';
import { Printer } from 'lucide-react';
import type {
  AdminAnalyticsPayload,
  PublicTransparencyPayload,
} from '../types/civic';
import { formatIstDate } from '../utils/indiaFormat';

export function CivicComplaintReceiptButton({
  label = 'Download / Print Receipt',
}: {
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="print:hidden ct-neu ct-btn-press inline-flex h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[var(--ct-ink)] hover:bg-[var(--ct-surface-subtle)]"
    >
      <Printer className="h-3.5 w-3.5 text-[var(--ct-accent)]" />
      <span>{label}</span>
    </button>
  );
}

export function CivicPrintReportButton({
  label = 'Print / Save PDF Report',
}: {
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="print:hidden inline-flex h-[38px] items-center gap-1.5 rounded-lg border border-[var(--ct-border)] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-slate-100 dark:hover:bg-[var(--ct-surface-subtle)]"
    >
      <Printer className="h-3.5 w-3.5 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
      <span>{label}</span>
    </button>
  );
}

/**
 * Clean printable summary block rendered primarily for @media print / Save as PDF,
 * while remaining invisible or compact on screen unless printed.
 */
export function CivicReportPrintView({
  title,
  scopeLabel,
  payload,
}: {
  title: string;
  scopeLabel: string;
  payload: PublicTransparencyPayload | AdminAnalyticsPayload;
}) {
  const isExecutive = 'officerPerformance' in payload && payload.officerPerformance.length > 0;

  return (
    <div className="hidden print:block print:bg-white print:text-black">
      <div className="border-b-2 border-[var(--color-selection-border)] pb-4 mb-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ct-accent)]">
          CivicTrack India · Smart Public Issue Reporting &amp; Resolution Platform
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[#111827]">{title}</h1>
        <p className="mt-1 text-xs text-[#64748B]">
          Scope: {scopeLabel} · Period: {payload.methodology.periodWindow} · Data Source:{' '}
          {payload.source === 'firestore' ? 'Live Cloud Firestore' : 'Sample Demonstration Dataset'} ·
          Generated {formatIstDate(payload.generatedAt, true)}
        </p>
      </div>

      <section className="mb-6">
        <h2 className="font-display text-base font-semibold text-[#111827] mb-2">
          Executive KPI Snapshot
        </h2>
        <div className="grid grid-cols-4 gap-3 text-xs">
          <div className="border border-slate-300 rounded p-2.5">
            <p className="text-[#64748B]">Total Complaints</p>
            <p className="text-lg font-bold">{payload.kpis.totalComplaints}</p>
          </div>
          <div className="border border-slate-300 rounded p-2.5">
            <p className="text-[#64748B]">Resolved &amp; Verified</p>
            <p className="text-lg font-bold">{payload.kpis.resolvedComplaints}</p>
          </div>
          <div className="border border-slate-300 rounded p-2.5">
            <p className="text-[#64748B]">Avg Resolution Time</p>
            <p className="text-lg font-bold">{payload.kpis.avgResolutionHours} hrs</p>
          </div>
          <div className="border border-slate-300 rounded p-2.5">
            <p className="text-[#64748B]">Resolution Rate</p>
            <p className="text-lg font-bold">{payload.kpis.resolutionSuccessRatePercent}%</p>
          </div>
        </div>
      </section>

      <section className="mb-6">
        <h2 className="font-display text-base font-semibold text-[#111827] mb-2">
          Departmental Summary (Severity-Weighted Context)
        </h2>
        <table className="w-full text-left text-xs border-collapse border border-slate-300">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-2.5 py-1.5">Department</th>
              <th className="border border-slate-300 px-2.5 py-1.5 text-right">Assigned</th>
              <th className="border border-slate-300 px-2.5 py-1.5 text-right">Resolved</th>
              <th className="border border-slate-300 px-2.5 py-1.5 text-right">Avg (h)</th>
              <th className="border border-slate-300 px-2.5 py-1.5 text-right">Severity Score</th>
            </tr>
          </thead>
          <tbody>
            {payload.departmentAggregates.map((dept) => (
              <tr key={dept.departmentId}>
                <td className="border border-slate-300 px-2.5 py-1.5 font-medium">
                  {dept.departmentName}
                </td>
                <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                  {dept.totalAssigned}
                </td>
                <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                  {dept.resolvedCount}
                </td>
                <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                  {dept.avgResolutionHours}
                </td>
                <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                  {dept.severityWeightedLoad}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {isExecutive && (
        <section className="mb-6">
          <h2 className="font-display text-base font-semibold text-[#111827] mb-2">
            Officer Handling Breakdown
          </h2>
          <table className="w-full text-left text-xs border-collapse border border-slate-300">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2.5 py-1.5">Officer</th>
                <th className="border border-slate-300 px-2.5 py-1.5">Department</th>
                <th className="border border-slate-300 px-2.5 py-1.5 text-right">Assigned</th>
                <th className="border border-slate-300 px-2.5 py-1.5 text-right">Completed</th>
                <th className="border border-slate-300 px-2.5 py-1.5 text-right">Avg (h)</th>
              </tr>
            </thead>
            <tbody>
              {payload.officerPerformance.map((off) => (
                <tr key={off.officerId}>
                  <td className="border border-slate-300 px-2.5 py-1.5">{off.officerName}</td>
                  <td className="border border-slate-300 px-2.5 py-1.5">{off.departmentName}</td>
                  <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                    {off.assignedCount}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                    {off.completedCount}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-1.5 text-right">
                    {off.avgHandlingHours}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className="border-t border-slate-300 pt-3 text-[11px] text-[#64748B]">
        <p className="font-semibold text-[#111827]">Methodology &amp; Limitations</p>
        <ul className="mt-1 list-disc pl-4 space-y-0.5">
          {[...payload.methodology.calculationNotes, ...payload.methodology.limitations].map(
            (note) => (
              <li key={note}>{note}</li>
            )
          )}
        </ul>
      </section>
    </div>
  );
}
