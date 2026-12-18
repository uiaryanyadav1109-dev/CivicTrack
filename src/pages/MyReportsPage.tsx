import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, FilePlus2 } from 'lucide-react';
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
import { subscribeCitizenIssues } from '../services/civicService';
import { ISSUE_STATUS_PIPELINE } from '../utils/civicLogic';
import type { CivicIssue } from '../types/civic';

const PAGE_SIZE = 6;

export default function MyReportsPage() {
  const { firebaseUser } = useAuth();
  const { t } = useLanguage();
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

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
    return issues.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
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
  }, [issues, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <DashboardLayout
      title={t.navMyReports}
      breadcrumb={`CivicTrack ${t.brandCountry} / Citizen / My Reports`}
      actions={
        <Link
          to="/report"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap hover:bg-[#166534]"
        >
          <FilePlus2 className="h-4 w-4" />
          {t.navReportIssue}
        </Link>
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
            aria-label="Filter reports by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#14532D] focus:outline-none"
          >
            <option value="all">All Statuses</option>
            {ISSUE_STATUS_PIPELINE.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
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
                className="rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white"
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
