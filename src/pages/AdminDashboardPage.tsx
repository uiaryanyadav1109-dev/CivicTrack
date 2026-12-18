import React, { useEffect, useState } from 'react';
import { Database, Shield, Users, Building2, Tag, FileText, Settings } from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { StatCard } from '../components/StatCard';
import { FormField, TableSkeleton } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { checkBackendHealth } from '../services/apiClient';
import {
  adminCreateCategory,
  adminCreateDepartment,
  adminUpdateUserRole,
  fetchAllUsersForAdmin,
  fetchAuditLogs,
  fetchCategories,
  fetchDepartments,
  fetchIssuesWithSource,
  seedDemonstrationDataToFirestore,
} from '../services/civicService';
import { computeCivicAnalytics } from '../utils/civicLogic';
import type {
  AuditLogEntry,
  CivicIssue,
  Department,
  IssueCategory,
  UserProfile,
  UserRole,
} from '../types/civic';

type AdminTab = 'users' | 'departments' | 'categories' | 'audit' | 'settings';

export default function AdminDashboardPage() {
  const { firebaseUser, profile } = useAuth();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<AdminTab>('users');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [categories, setCategories] = useState<IssueCategory[]>([]);
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [health, setHealth] = useState<{
    status: string;
    firebaseProjectId: string | null;
    geminiConfigured: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  // New department form
  const [deptName, setDeptName] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [deptEmail, setDeptEmail] = useState('');

  // New category form
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catDeptId, setCatDeptId] = useState('');

  const loadAll = async () => {
    setLoading(true);
    const [u, d, c, iss, logs, h] = await Promise.all([
      fetchAllUsersForAdmin().catch(() => []),
      fetchDepartments(),
      fetchCategories(),
      fetchIssuesWithSource(),
      fetchAuditLogs().catch(() => []),
      checkBackendHealth().catch(() => null),
    ]);
    setUsers(u);
    setDepartments(d);
    setCategories(c);
    setIssues(iss.issues);
    setAuditLogs(logs);
    setHealth(h);
    setLoading(false);
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const summary = computeCivicAnalytics(issues);

  const handleRoleChange = async (
    target: UserProfile,
    newRole: UserRole,
    departmentId?: string
  ) => {
    if (!firebaseUser || !profile) return;
    try {
      await adminUpdateUserRole({
        targetUser: target,
        newRole,
        departmentId: newRole === 'authority' ? departmentId || departments[0]?.id : undefined,
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
      });
      pushToast({
        title: `Updated ${target.fullName} to ${newRole}`,
        variant: 'success',
      });
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Role update failed',
        message: err instanceof Error ? err.message : 'Admin permission required.',
        variant: 'error',
      });
    }
  };

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile || !deptName.trim() || !deptEmail.trim()) return;
    try {
      await adminCreateDepartment({
        departmentName: deptName,
        description: deptDesc,
        contactEmail: deptEmail,
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
      });
      setDeptName('');
      setDeptDesc('');
      setDeptEmail('');
      pushToast({ title: 'Department created', variant: 'success' });
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Failed to create department',
        message: err instanceof Error ? err.message : 'Error saving department.',
        variant: 'error',
      });
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    try {
      await adminCreateCategory({
        name: catName,
        description: catDesc,
        icon: 'Construction',
        defaultDepartmentId: catDeptId || undefined,
      });
      setCatName('');
      setCatDesc('');
      pushToast({ title: 'Category created', variant: 'success' });
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Failed to create category',
        message: err instanceof Error ? err.message : 'Error saving category.',
        variant: 'error',
      });
    }
  };

  const handleSeedDemo = async () => {
    if (!firebaseUser || !profile) return;
    setSeeding(true);
    try {
      const count = await seedDemonstrationDataToFirestore({
        actorUid: firebaseUser.uid,
        actorName: profile.fullName,
      });
      pushToast({
        title: `Seeded ${count} demonstration records to Firestore`,
        variant: 'success',
      });
      await loadAll();
    } catch (err) {
      pushToast({
        title: 'Seeding failed',
        message: err instanceof Error ? err.message : 'Unable to seed Firestore.',
        variant: 'error',
      });
    } finally {
      setSeeding(false);
    }
  };

  return (
    <DashboardLayout
      title="Platform Governance & Administration"
      breadcrumb="CivicTrack / Admin / Control Plane"
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Registered Accounts" value={users.length} icon={Users} />
          <StatCard label="Municipal Departments" value={departments.length} icon={Building2} />
          <StatCard label="Active Categories" value={categories.length} icon={Tag} />
          <StatCard
            label="Platform Resolution Rate"
            value={`${summary.resolutionRatePercent}%`}
            icon={Shield}
            tone="emerald"
          />
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1.5">
          {[
            { id: 'users' as const, label: 'Users & Authorities', icon: Users },
            { id: 'departments' as const, label: 'Departments', icon: Building2 },
            { id: 'categories' as const, label: 'Issue Categories', icon: Tag },
            { id: 'audit' as const, label: 'Audit Logs', icon: FileText },
            { id: 'settings' as const, label: 'System & Seeding', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  tab === item.id
                    ? 'bg-[#14532D] text-white'
                    : 'text-[#64748B] hover:bg-slate-50 hover:text-[#111827]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <TableSkeleton rows={5} />
        ) : (
          <>
            {tab === 'users' && (
              <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h2 className="font-display text-base font-semibold text-[#111827]">
                    User & Authority Role Management
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                        <th className="px-4 py-3">User</th>
                        <th className="px-4 py-3">Current Role</th>
                        <th className="px-4 py-3">Department</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Assign Role</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {users.map((u) => (
                        <tr key={u.uid}>
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#111827]">{u.fullName}</p>
                            <p className="font-mono text-xs text-[#64748B]">{u.uid.slice(0, 14)}...</p>
                          </td>
                          <td className="px-4 py-3 capitalize font-medium text-[#14532D]">
                            {u.role}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#64748B]">
                            {departments.find((d) => d.id === u.departmentId)?.departmentName ||
                              '—'}
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {u.isActive ? 'Active' : 'Deactivated'}
                          </td>
                          <td className="px-4 py-3">
                            <select
                              aria-label={`Change role for ${u.fullName}`}
                              value={u.role}
                              onChange={(e) =>
                                handleRoleChange(u, e.target.value as UserRole, u.departmentId)
                              }
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium"
                            >
                              <option value="citizen">Citizen</option>
                              <option value="authority">Authority</option>
                              <option value="admin">Admin</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {tab === 'departments' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-5">
                  <h2 className="font-display text-base font-semibold text-[#111827]">
                    Add Municipal Department
                  </h2>
                  <form onSubmit={handleCreateDept} className="mt-4 space-y-3.5">
                    <FormField label="Department Name" htmlFor="dept-name" required>
                      <input
                        id="dept-name"
                        value={deptName}
                        onChange={(e) => setDeptName(e.target.value)}
                        required
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </FormField>
                    <FormField label="Contact Email" htmlFor="dept-email" required>
                      <input
                        id="dept-email"
                        type="email"
                        value={deptEmail}
                        onChange={(e) => setDeptEmail(e.target.value)}
                        required
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </FormField>
                    <FormField label="Scope Description" htmlFor="dept-desc">
                      <textarea
                        id="dept-desc"
                        rows={2}
                        value={deptDesc}
                        onChange={(e) => setDeptDesc(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </FormField>
                    <button
                      type="submit"
                      className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534]"
                    >
                      Create Department
                    </button>
                  </form>
                </section>

                <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
                  <h2 className="font-display text-base font-semibold text-[#111827]">
                    Active Departments ({departments.length})
                  </h2>
                  <div className="mt-4 divide-y divide-slate-100">
                    {departments.map((d) => (
                      <div key={d.id} className="py-3">
                        <div className="flex items-center justify-between">
                          <p className="font-semibold text-[#111827]">{d.departmentName}</p>
                          <span className="font-mono text-xs text-[#64748B]">{d.contactEmail}</span>
                        </div>
                        <p className="mt-1 text-xs text-[#64748B]">{d.description}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {tab === 'categories' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-5">
                  <h2 className="font-display text-base font-semibold text-[#111827]">
                    Add Issue Category
                  </h2>
                  <form onSubmit={handleCreateCategory} className="mt-4 space-y-3.5">
                    <FormField label="Category Name" htmlFor="cat-name" required>
                      <input
                        id="cat-name"
                        value={catName}
                        onChange={(e) => setCatName(e.target.value)}
                        required
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </FormField>
                    <FormField label="Default Department" htmlFor="cat-dept">
                      <select
                        id="cat-dept"
                        value={catDeptId}
                        onChange={(e) => setCatDeptId(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="">None</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.departmentName}
                          </option>
                        ))}
                      </select>
                    </FormField>
                    <FormField label="Description" htmlFor="cat-desc">
                      <textarea
                        id="cat-desc"
                        rows={2}
                        value={catDesc}
                        onChange={(e) => setCatDesc(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </FormField>
                    <button
                      type="submit"
                      className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534]"
                    >
                      Add Category
                    </button>
                  </form>
                </section>

                <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 lg:col-span-7">
                  <h2 className="font-display text-base font-semibold text-[#111827]">
                    Issue Taxonomy ({categories.length})
                  </h2>
                  <div className="mt-4 divide-y divide-slate-100">
                    {categories.map((c) => (
                      <div key={c.id} className="py-3">
                        <p className="font-semibold text-[#111827]">{c.name}</p>
                        <p className="mt-0.5 text-xs text-[#64748B]">{c.description}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {tab === 'audit' && (
              <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
                <div className="border-b border-slate-200 px-5 py-4">
                  <h2 className="font-display text-base font-semibold text-[#111827]">
                    Immutable Security & Governance Audit Trail
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                        <th className="px-4 py-3">Timestamp</th>
                        <th className="px-4 py-3">Actor</th>
                        <th className="px-4 py-3">Action</th>
                        <th className="px-4 py-3">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {auditLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="px-4 py-3 font-mono text-xs text-[#64748B] tabular-nums">
                            {new Date(log.createdAt).toLocaleString()}
                          </td>
                          <td className="px-4 py-3 font-medium text-[#111827]">{log.actorName}</td>
                          <td className="px-4 py-3 font-mono text-xs text-[#14532D]">
                            {log.action}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#64748B]">
                            {log.details || `${log.entityType} (${log.entityId})`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {tab === 'settings' && (
              <section className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-6">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#111827]">
                    Backend Integrations & Demonstration Seed
                  </h2>
                  <p className="mt-1 text-sm text-[#64748B]">
                    Inspect live Firebase/Gemini environment readiness and populate Firestore with
                    initial municipal departments, categories, and sample civic issues.
                  </p>
                </div>

                <dl className="grid gap-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 sm:grid-cols-3 text-sm">
                  <div>
                    <dt className="text-xs text-[#64748B]">Firebase Project ID</dt>
                    <dd className="mt-1 font-mono font-semibold text-[#111827]">
                      {health?.firebaseProjectId || 'Not configured'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B]">Gemini Server Integration</dt>
                    <dd className="mt-1 font-semibold text-[#14532D]">
                      {health?.geminiConfigured ? 'Configured (Server-side)' : 'Missing GEMINI_API_KEY'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#64748B]">API Documentation</dt>
                    <dd className="mt-1">
                      <a
                        href="/api/docs"
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-[#14532D] hover:underline"
                      >
                        Open Swagger / OpenAPI Explorer →
                      </a>
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">
                      Seed Demonstration Civic Dataset
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Writes default municipal departments, categories, and 6 sample issues into
                      Firestore.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedDemo}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#166534] disabled:opacity-50"
                  >
                    <Database className="h-4 w-4" />
                    <span>{seeding ? 'Seeding Firestore...' : 'Seed Demonstration Data'}</span>
                  </button>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
