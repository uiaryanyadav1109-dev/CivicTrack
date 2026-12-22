import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Loader2,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  createReportExportJobApi,
  downloadAuthenticatedReportBlob,
  fetchUserReportExportsApi,
  previewReportBuilderApi,
  revokeReportJobApi,
  type ReportExportJobItem,
} from '../services/apiClient';
import { fetchCategories, fetchDepartments } from '../services/civicService';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_DEPARTMENTS,
  ISSUE_PRIORITIES,
  ISSUE_STATUS_PIPELINE,
} from '../utils/civicLogic';
import { formatIstDateTime } from '../utils/slaLogic';
import type { Department, IssueCategory } from '../types/civic';

export default function ReportsCentrePage() {
  const { profile, authorityMember } = useAuth();
  const { pushToast } = useToast();
  const role = profile?.role ?? 'citizen';
  const authLevel = authorityMember?.authorityLevel;

  const rolePresets = useMemo(() => {
    if (role === 'admin') {
      return [
        { id: 'platform_summary', label: 'Platform-Wide Aggregated Report' },
        { id: 'department_comparison', label: 'Department Comparison Report' },
        { id: 'category_stats', label: 'Category Statistics Report' },
        { id: 'sla_breach_audit', label: 'SLA Breach & Escalation Report' },
      ];
    }
    if (role === 'authority' && authLevel === 'department_head') {
      return [
        { id: 'department_performance', label: 'Department Performance Report' },
        { id: 'sla_breach_report', label: 'SLA Breach Report' },
        { id: 'escalation_report', label: 'Escalation & Backlog Report' },
        { id: 'officer_workload', label: 'Officer Workload Report' },
      ];
    }
    if (role === 'authority' && (authLevel === 'field_officer' || authLevel === 'officer')) {
      return [
        { id: 'assigned_work', label: 'Assigned Work Report' },
        { id: 'completed_work', label: 'Completed Work & Evidence Summary' },
        { id: 'daily_activity', label: 'Daily Activity Report' },
      ];
    }
    if (role === 'authority') {
      return [
        { id: 'department_complaints', label: 'Department Complaint Report' },
        { id: 'pending_complaints', label: 'Pending Complaint Report' },
        { id: 'resolution_report', label: 'Resolution & SLA Report' },
      ];
    }
    return [
      { id: 'my_complaints', label: 'My Complaints Summary' },
      { id: 'my_evidence_summary', label: 'Date-Filtered Complaint & Evidence Report' },
    ];
  }, [role, authLevel]);

  const [reportType, setReportType] = useState(rolePresets[0]?.id || 'my_complaints');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [departmentId, setDepartmentId] = useState('all');
  const [priority, setPriority] = useState('all');
  const [status, setStatus] = useState('all');
  const [slaStatus, setSlaStatus] = useState('all');
  const [outputFormat, setOutputFormat] = useState<'pdf' | 'csv' | 'xlsx'>('pdf');
  const [selectedFields, setSelectedFields] = useState<string[]>([]);

  const [categories, setCategories] = useState<IssueCategory[]>(DEFAULT_CATEGORIES);
  const [departments, setDepartments] = useState<Department[]>(DEFAULT_DEPARTMENTS);
  const [permittedFields, setPermittedFields] = useState<string[]>([]);
  const [estimatedCount, setEstimatedCount] = useState(0);
  const [sampleRows, setSampleRows] = useState<Array<Record<string, string | number>>>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [exportsList, setExportsList] = useState<ReportExportJobItem[]>([]);

  useEffect(() => {
    setReportType(rolePresets[0]?.id || 'my_complaints');
  }, [rolePresets]);

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => {});
    fetchDepartments().then(setDepartments).catch(() => {});
  }, []);

  const loadExports = async () => {
    try {
      const res = await fetchUserReportExportsApi();
      setExportsList(res.exports || []);
    } catch {
      // Non-blocking when Admin SDK not configured
    }
  };

  const runPreview = async () => {
    setPreviewLoading(true);
    try {
      const res = await previewReportBuilderApi({
        reportType,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        categoryId,
        departmentId,
        priority,
        status,
        slaStatus,
        fields: selectedFields.length > 0 ? selectedFields : undefined,
      });
      setEstimatedCount(res.estimatedCount);
      setPermittedFields(res.permittedFields);
      if (selectedFields.length === 0) {
        setSelectedFields(res.selectedFields);
      }
      setSampleRows(res.sampleRows);
    } catch (err) {
      pushToast({
        title: 'Preview unavailable',
        message: err instanceof Error ? err.message : 'Unable to preview report.',
        variant: 'error',
      });
    } finally {
      setPreviewLoading(false);
    }
  };

  useEffect(() => {
    void runPreview();
    void loadExports();
  }, [reportType, dateFrom, dateTo, categoryId, departmentId, priority, status, slaStatus]);

  const handleToggleField = (field: string) => {
    setSelectedFields((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]
    );
  };

  const handleClearFilters = () => {
    setDateFrom('');
    setDateTo('');
    setCategoryId('all');
    setDepartmentId('all');
    setPriority('all');
    setStatus('all');
    setSlaStatus('all');
  };

  const handleGenerateReport = async () => {
    setGenerating(true);
    try {
      const job = await createReportExportJobApi({
        reportType,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        categoryId,
        departmentId,
        priority,
        status,
        slaStatus,
        outputFormat,
        fields: selectedFields.length > 0 ? selectedFields : undefined,
      });
      pushToast({
        title: 'Report generated',
        message: `${job.filename} (${job.recordCount} records) is ready for download.`,
        variant: 'success',
      });
      await loadExports();
      await downloadAuthenticatedReportBlob(job.downloadUrl, job.filename);
    } catch (err) {
      pushToast({
        title: 'Report generation failed',
        message: err instanceof Error ? err.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleRevoke = async (jobId: string) => {
    try {
      await revokeReportJobApi(jobId);
      pushToast({ title: 'Export download revoked', variant: 'info' });
      void loadExports();
    } catch (err) {
      pushToast({
        title: 'Could not revoke export',
        message: err instanceof Error ? err.message : 'Error revoking export.',
        variant: 'error',
      });
    }
  };

  return (
    <DashboardLayout
      title="Reports Centre & Export Builder"
      breadcrumb="Analytics & Reports / Report Builder"
      actions={
        <button
          type="button"
          onClick={() => void loadExports()}
          className="ct-btn-outline inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh Exports</span>
        </button>
      }
    >
      <div className="space-y-6">
        {/* Role Presets */}
        <section className="ct-paper rounded-2xl p-5">
          <h2 className="font-display text-base font-semibold text-[var(--ct-ink)]">
            Role-Based Report Presets ({role.toUpperCase()})
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {rolePresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setReportType(preset.id)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  reportType === preset.id
                    ? 'ct-selected'
                    : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] text-[var(--ct-ink)] hover:border-[var(--color-selection-border)]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </section>

        {/* Report Builder Filters & Fields */}
        <section className="ct-paper rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-[var(--ct-accent)]" />
              <h2 className="font-display text-base font-semibold text-[var(--ct-ink)]">
                Advanced Report Builder
              </h2>
            </div>
            <button
              type="button"
              onClick={handleClearFilters}
              className="ct-btn-tertiary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear Filters</span>
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-xs">
              <span className="text-[var(--ct-muted)]">From Date</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-[var(--ct-ink)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-[var(--ct-muted)]">To Date</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-[var(--ct-ink)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-[var(--ct-muted)]">Category</span>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-[var(--ct-ink)]"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            {role === 'admin' && (
              <label className="space-y-1 text-xs">
                <span className="text-[var(--ct-muted)]">Department</span>
                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-[var(--ct-ink)]"
                >
                  <option value="all">All Departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.departmentName}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="space-y-1 text-xs">
              <span className="text-[var(--ct-muted)]">Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-[var(--ct-ink)]"
              >
                <option value="all">All Priorities</option>
                {ISSUE_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-[var(--ct-muted)]">Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-[var(--ct-ink)]"
              >
                <option value="all">All Statuses</option>
                {ISSUE_STATUS_PIPELINE.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-[var(--ct-muted)]">SLA Status</span>
              <select
                value={slaStatus}
                onChange={(e) => setSlaStatus(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-[var(--ct-ink)]"
              >
                <option value="all">All SLA States</option>
                <option value="on_track">On Track</option>
                <option value="approaching">Approaching Deadline</option>
                <option value="breached">Breached / Overdue</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-[var(--ct-muted)]">Output Format</span>
              <select
                value={outputFormat}
                onChange={(e) => setOutputFormat(e.target.value as 'pdf' | 'csv' | 'xlsx')}
                className="h-10 w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] px-3 text-[var(--ct-ink)]"
              >
                <option value="pdf">PDF Document (.pdf)</option>
                <option value="xlsx">Excel Workbook (.xlsx)</option>
                <option value="csv">Spreadsheet CSV (.csv)</option>
              </select>
            </label>
          </div>

          {permittedFields.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold text-[var(--ct-ink)]">
                Included Fields (Role-Permitted)
              </p>
              <div className="flex flex-wrap gap-2">
                {permittedFields.map((field) => {
                  const checked = selectedFields.includes(field);
                  return (
                    <label
                      key={field}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs ${
                        checked
                          ? 'ct-selected'
                          : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] text-[var(--ct-muted)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleField(field)}
                      />
                      <span>{field}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ct-border)] pt-4">
            <div className="text-xs text-[var(--ct-muted)]">
              Estimated matching records:{' '}
              <strong className="font-mono text-sm text-[var(--ct-ink)]">
                {previewLoading ? '...' : estimatedCount}
              </strong>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void runPreview()}
                disabled={previewLoading}
                className="ct-btn-outline inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                <span>{previewLoading ? 'Refreshing...' : 'Refresh Preview'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleGenerateReport()}
                disabled={generating}
                className="ct-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                {generating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : outputFormat === 'xlsx' ? (
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                ) : (
                  <FileText className="h-3.5 w-3.5" />
                )}
                <span>
                  {generating ? 'Generating...' : `Generate & Download ${outputFormat.toUpperCase()}`}
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* Live Preview */}
        <section className="ct-paper overflow-hidden rounded-2xl">
          <div className="border-b border-[var(--ct-border)] px-5 py-3.5">
            <h2 className="font-display text-sm font-semibold text-[var(--ct-ink)]">
              Live Report Preview (First {sampleRows.length} of {estimatedCount} records)
            </h2>
          </div>
          {sampleRows.length === 0 ? (
            <p className="p-6 text-center text-xs text-[var(--ct-muted)]">
              No records match the current filter selection.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--ct-border)] bg-[var(--ct-surface-subtle)] text-[var(--ct-muted)]">
                  <tr>
                    {Object.keys(sampleRows[0]).map((col) => (
                      <th key={col} className="px-3.5 py-2.5 font-semibold whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ct-border)]">
                  {sampleRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-[var(--color-hover-background)]">
                      {Object.values(row).map((val, cIdx) => (
                        <td key={cIdx} className="px-3.5 py-2.5 text-[var(--ct-ink)]">
                          {String(val)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Export Job History */}
        <section className="ct-paper rounded-2xl p-5">
          <h2 className="font-display text-base font-semibold text-[var(--ct-ink)]">
            Recent Generated Exports ({exportsList.length})
          </h2>
          {exportsList.length === 0 ? (
            <p className="mt-2 text-xs text-[var(--ct-muted)]">
              Generated PDF, XLSX, and CSV reports will appear here with 24-hour secure download links.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {exportsList.map((job) => (
                <div
                  key={job.jobId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[var(--ct-ink)]">{job.filename}</p>
                    <p className="text-[11px] text-[var(--ct-muted)]">
                      {job.format.toUpperCase()} · {job.recordCount} records · Expires{' '}
                      {formatIstDateTime(job.expiresAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void downloadAuthenticatedReportBlob(job.downloadUrl, job.filename)
                      }
                      className="ct-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRevoke(job.jobId)}
                      aria-label={`Revoke ${job.filename}`}
                      className="ct-btn-outline inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-red-600 dark:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
