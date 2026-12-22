import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ClipboardList, FilePlus2, FileSpreadsheet } from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { IssueCard } from '../components/IssueCard';
import {
  EmptyState,
  Pagination,
  SearchFilterBar,
  TableSkeleton,
} from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { fetchCategories, fetchDepartments, subscribeCitizenIssues } from '../services/civicService';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_DEPARTMENTS,
  ISSUE_PRIORITIES,
  ISSUE_STATUS_PIPELINE,
} from '../utils/civicLogic';
import { evaluateIssueSlaLifecycle } from '../utils/slaLogic';
import type { CivicIssue, Department, IssueCategory } from '../types/civic';

const PAGE_SIZE = 6;
type SortOrder = 'newest' | 'oldest' | 'priority' | 'support';
const PRIORITY_RANK: Record<string, number> = { Critical: 4, High: 3, Medium: 2, Low: 1 };

export default function MyReportsPage() {
  const { firebaseUser } = useAuth();
  const { t } = useLanguage();
  const [searchParams] = useSearchParams();
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [categories, setCategories] = useState<IssueCategory[]>(DEFAULT_CATEGORIES);
  const [departments, setDepartments] = useState<Department[]>(DEFAULT_DEPARTMENTS);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [slaFilter, setSlaFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam !== null) {
      setSearch(qParam);
      setPage(1);
    }
  }, [searchParams]);

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => setCategories(DEFAULT_CATEGORIES));
    fetchDepartments().then(setDepartments).catch(() => setDepartments(DEFAULT_DEPARTMENTS));
  }, []);

  useEffect(() => {
    if (!firebaseUser) return;
    setLoading(true);
    const unsub = subscribeCitizenIssues(
      firebaseUser.uid,
      (res) => {
        setIssues(res);
        setLoading(false);
      },
      () => {
        setIssues([]);
        setLoading(false);
      }
    );
    return unsub;
  }, [firebaseUser]);

  const filtered = useMemo(() => {
    const list = issues.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && item.categoryId !== categoryFilter) return false;
      if (priorityFilter !== 'all' && item.priority !== priorityFilter) return false;
      if (departmentFilter !== 'all' && item.assignedDepartmentId !== departmentFilter) return false;
      if (dateFrom && item.createdAt.slice(0, 10) < dateFrom) return false;
      if (dateTo && item.createdAt.slice(0, 10) > dateTo) return false;
      if (slaFilter !== 'all') {
        const sla = evaluateIssueSlaLifecycle(item);
        if (sla.breachStatus !== slaFilter) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.complaintNumber.toLowerCase().includes(q) ||
          item.title.toLowerCase().includes(q) ||
          item.locationAddress.toLowerCase().includes(q) ||
          item.areaWard.toLowerCase().includes(q) ||
          (item.pinCode || '').includes(q) ||
          (item.cityTown || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortOrder === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortOrder === 'priority') {
        return (PRIORITY_RANK[b.priority] ?? 0) - (PRIORITY_RANK[a.priority] ?? 0);
      }
      if (sortOrder === 'support') {
        return (b.supportCount ?? 0) - (a.supportCount ?? 0);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [
    issues,
    search,
    statusFilter,
    categoryFilter,
    priorityFilter,
    departmentFilter,
    slaFilter,
    dateFrom,
    dateTo,
    sortOrder,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <DashboardLayout
      title={t.navMyReports}
      breadcrumb={`CivicTrack ${t.brandCountry} / Citizen / My Reports`}
      actions={
        <div className="flex items-center gap-2">
          <Link
            to="/reports"
            className="ct-btn-outline inline-flex h-[38px] items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--ct-accent)]" />
            <span>Export / Reports</span>
          </Link>
          <Link
            to="/report"
            className="inline-flex h-[38px] items-center gap-1.5 rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
          >
            <FilePlus2 className="h-4 w-4" />
            {t.navReportIssue}
          </Link>
        </div>
      }
    >
      <div className="space-y-5">
        <SearchFilterBar
          search={search}
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search CT-ID, ward, PIN code, city, or title..."
        >
          <select
            aria-label="Filter reports by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter reports by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100"
          >
            <option value="all">All Statuses</option>
            {ISSUE_STATUS_PIPELINE.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter reports by priority"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100"
          >
            <option value="all">All Priorities</option>
            {ISSUE_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter reports by department"
            value={departmentFilter}
            onChange={(e) => {
              setDepartmentFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.departmentName}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter reports by SLA status"
            value={slaFilter}
            onChange={(e) => {
              setSlaFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100"
          >
            <option value="all">All SLA States</option>
            <option value="on_track">SLA On Track</option>
            <option value="approaching">SLA Approaching</option>
            <option value="breached">SLA Breached</option>
            <option value="paused">SLA Paused</option>
            <option value="completed">SLA Completed</option>
          </select>
          <input
            type="date"
            aria-label="From date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-2.5 py-1 text-xs text-[var(--ct-ink)]"
          />
          <input
            type="date"
            aria-label="To date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-2.5 py-1 text-xs text-[var(--ct-ink)]"
          />
          <select
            aria-label="Sort reports"
            value={sortOrder}
            onChange={(e) => {
              setSortOrder(e.target.value as SortOrder);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[var(--ct-accent)] focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-slate-100"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="priority">Highest Priority</option>
            <option value="support">Most Supported</option>
          </select>
        </SearchFilterBar>

        {loading ? (
          <TableSkeleton rows={4} />
        ) : paged.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No reports found"
            description="Submit a civic issue or clear your filters to view your complaint history."
            action={
              <Link
                to="/report"
                className="rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
              >
                {t.navReportIssue}
              </Link>
            }
          />
        ) : (
          <>
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {paged.map((issue) => (
                <IssueCard key={issue.id} issue={issue} />
              ))}
            </div>
            <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
