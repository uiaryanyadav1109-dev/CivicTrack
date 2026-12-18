import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Upload, Loader2 } from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import {
  DataSourceNotice,
  PriorityIndicator,
  StatusBadge,
} from '../components/StatusAndPriority';
import {
  EmptyState,
  FormField,
  Pagination,
  SearchFilterBar,
  TableSkeleton,
} from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { uploadIssueImage } from '../services/apiClient';
import {
  authorityUpdateIssue,
  fetchDepartments,
  fetchIssuesWithSource,
} from '../services/civicService';
import {
  ISSUE_PRIORITIES,
  ISSUE_STATUS_PIPELINE,
  isIssueOverdue,
} from '../utils/civicLogic';
import type {
  CivicIssue,
  Department,
  IssuePriority,
  IssueStatus,
} from '../types/civic';

const PAGE_SIZE = 10;

export default function IssueManagementPage() {
  const { firebaseUser, profile } = useAuth();
  const { pushToast } = useToast();

  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [source, setSource] = useState<'firestore' | 'demonstration'>('demonstration');
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<CivicIssue | null>(null);
  const [nextStatus, setNextStatus] = useState<IssueStatus>('Under Review');
  const [nextPriority, setNextPriority] = useState<IssuePriority>('Medium');
  const [deptId, setDeptId] = useState('');
  const [remarks, setRemarks] = useState('');
  const [resolutionDesc, setResolutionDesc] = useState('');
  const [beforeUrl, setBeforeUrl] = useState('');
  const [afterUrl, setAfterUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<'before' | 'after' | null>(null);

  const loadData = async () => {
    setLoading(true);
    const [res, depts] = await Promise.all([fetchIssuesWithSource(), fetchDepartments()]);
    setIssues(res.issues);
    setSource(res.source);
    setDepartments(depts);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  const openPanel = (issue: CivicIssue) => {
    setSelected(issue);
    setNextStatus(issue.status);
    setNextPriority(issue.priority);
    setDeptId(issue.assignedDepartmentId || departments[0]?.id || '');
    setRemarks(issue.officialRemarks || '');
    setResolutionDesc(issue.resolutionDescription || '');
    setBeforeUrl(issue.beforeImageUrl || issue.imageUrls?.[0] || '');
    setAfterUrl(issue.afterImageUrl || '');
  };

  const handleEvidenceUpload = async (
    slot: 'before' | 'after',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSlot(slot);
    try {
      const uploaded = await uploadIssueImage(file);
      if (slot === 'before') setBeforeUrl(uploaded.url);
      else setAfterUrl(uploaded.url);
      pushToast({ title: `${slot === 'before' ? 'Before' : 'After'} image uploaded`, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Evidence upload failed',
        message: err instanceof Error ? err.message : 'Invalid image.',
        variant: 'error',
      });
    } finally {
      setUploadingSlot(null);
      e.target.value = '';
    }
  };

  const handleSaveUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !firebaseUser || !profile) return;

    if (source === 'demonstration' && selected.id.startsWith('demo-')) {
      pushToast({
        title: 'Seed Firestore first',
        message: 'Demonstration fallback records are read-only until seeded into Firestore via Admin.',
        variant: 'info',
      });
      return;
    }

    setSaving(true);
    try {
      const deptObj = departments.find((d) => d.id === deptId);
      await authorityUpdateIssue({
        issue: selected,
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
        actorRole: profile.role,
        nextStatus,
        priority: nextPriority,
        departmentId: deptId || undefined,
        departmentName: deptObj?.departmentName,
        officialRemarks: remarks,
        beforeImageUrl: beforeUrl || undefined,
        afterImageUrl: afterUrl || undefined,
        resolutionDescription: resolutionDesc || undefined,
      });
      pushToast({
        title: `${selected.complaintNumber} updated`,
        message: `Status is now ${nextStatus}.`,
        variant: 'success',
      });
      setSelected(null);
      await loadData();
    } catch (err) {
      pushToast({
        title: 'Update rejected',
        message: err instanceof Error ? err.message : 'Ensure authority role is active.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    return issues.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (overdueOnly && !isIssueOverdue(item)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.complaintNumber.toLowerCase().includes(q) ||
          item.title.toLowerCase().includes(q) ||
          item.areaWard.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [issues, search, statusFilter, overdueOnly]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <DashboardLayout
      title="Issue Dispatch & Resolution Management"
      breadcrumb="CivicTrack / Authority / Issue Management"
    >
      <div className="space-y-5">
        <DataSourceNotice source={source} compact />

        <SearchFilterBar search={search} onSearchChange={(v) => { setSearch(v); setPage(1); }}>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111827]"
          >
            <option value="all">All Statuses</option>
            {ISSUE_STATUS_PIPELINE.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setOverdueOnly((p) => !p);
              setPage(1);
            }}
            className={`rounded-lg border px-3 py-2 text-xs font-medium ${
              overdueOnly
                ? 'border-[#DC2626] bg-red-50 text-[#DC2626]'
                : 'border-slate-200 bg-white text-[#64748B]'
            }`}
          >
            Overdue Only
          </button>
        </SearchFilterBar>

        {loading ? (
          <TableSkeleton rows={6} />
        ) : paged.length === 0 ? (
          <EmptyState
            title="No complaints match these criteria"
            description="Adjust your search or status filters to inspect other municipal tickets."
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Title & Ward</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paged.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#111827]">
                        <Link to={`/issues/${item.id}`} className="hover:underline">
                          {item.complaintNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#111827]">{item.title}</p>
                        <p className="text-xs text-[#64748B]">
                          {item.categoryName} · {item.areaWard}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">
                        {item.assignedDepartmentName || 'Unassigned'}
                      </td>
                      <td className="px-4 py-3">
                        <PriorityIndicator priority={item.priority} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openPanel(item)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#14532D] hover:bg-emerald-50"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-4">
              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
            </div>
          </div>
        )}
      </div>

      {/* Issue Detail & Resolution Side Panel */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
          role="dialog"
          aria-modal="true"
          aria-label={`Manage ${selected.complaintNumber}`}
        >
          <div className="h-full w-full max-w-lg overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <p className="font-mono text-xs font-semibold text-[#64748B]">
                  {selected.complaintNumber}
                </p>
                <h2 className="mt-1 font-display text-lg font-semibold text-[#111827]">
                  {selected.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close issue management panel"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUpdate} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Workflow Status" htmlFor="mgmt-status">
                  <select
                    id="mgmt-status"
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as IssueStatus)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved'].map(
                      (s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      )
                    )}
                  </select>
                </FormField>

                <FormField label="Priority Level" htmlFor="mgmt-priority">
                  <select
                    id="mgmt-priority"
                    value={nextPriority}
                    onChange={(e) => setNextPriority(e.target.value as IssuePriority)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {ISSUE_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <FormField label="Assign Municipal Department" htmlFor="mgmt-dept">
                <select
                  id="mgmt-dept"
                  value={deptId}
                  onChange={(e) => setDeptId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Select Department</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.departmentName}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Official Remarks" htmlFor="mgmt-remarks">
                <textarea
                  id="mgmt-remarks"
                  rows={3}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Enter crew dispatch notes or inspection findings..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </FormField>

              {nextStatus === 'Resolved' && (
                <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                  <h3 className="text-xs font-semibold text-[#14532D]">
                    Resolution Evidence (Shown to Citizen for Verification)
                  </h3>
                  <FormField label="Resolution Summary" htmlFor="mgmt-res-desc">
                    <textarea
                      id="mgmt-res-desc"
                      rows={2}
                      value={resolutionDesc}
                      onChange={(e) => setResolutionDesc(e.target.value)}
                      placeholder="Describe repair work completed..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </FormField>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="mb-1 text-xs font-medium text-[#64748B]">Before Photo</p>
                      <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#111827] hover:border-[#14532D]">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{uploadingSlot === 'before' ? 'Uploading...' : 'Upload Before'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => handleEvidenceUpload('before', e)}
                          className="sr-only"
                        />
                      </label>
                      {beforeUrl && (
                        <img
                          src={beforeUrl}
                          alt="Before preview"
                          className="mt-2 h-20 w-full rounded object-cover"
                        />
                      )}
                    </div>

                    <div>
                      <p className="mb-1 text-xs font-medium text-[#14532D]">After Photo</p>
                      <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-emerald-300 bg-white px-3 py-2 text-xs font-medium text-[#14532D] hover:border-[#14532D]">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{uploadingSlot === 'after' ? 'Uploading...' : 'Upload After'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => handleEvidenceUpload('after', e)}
                          className="sr-only"
                        />
                      </label>
                      {afterUrl && (
                        <img
                          src={afterUrl}
                          alt="After preview"
                          className="mt-2 h-20 w-full rounded object-cover"
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-[#111827]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{saving ? 'Saving...' : 'Save Official Update'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
