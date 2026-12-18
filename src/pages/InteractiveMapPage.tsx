import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { List, Map as MapIcon, MapPin, ArrowUpRight } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { CivicMap } from '../components/CivicMap';
import { IssueCard } from '../components/IssueCard';
import { DataSourceNotice, PriorityIndicator, StatusBadge } from '../components/StatusAndPriority';
import { EmptyState, SearchFilterBar } from '../components/UiPrimitives';
import { fetchCategories, fetchIssuesWithSource } from '../services/civicService';
import { DEFAULT_CATEGORIES, ISSUE_STATUS_PIPELINE } from '../utils/civicLogic';
import type { CivicIssue, IssueCategory } from '../types/civic';

export default function InteractiveMapPage() {
  const [searchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || 'all';

  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [categories, setCategories] = useState<IssueCategory[]>(DEFAULT_CATEGORIES);
  const [source, setSource] = useState<'firestore' | 'demonstration'>('demonstration');
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [markerMode, setMarkerMode] = useState<'status' | 'category'>('status');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedIssue, setSelectedIssue] = useState<CivicIssue | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([fetchIssuesWithSource(), fetchCategories()]).then(([res, cats]) => {
      if (!active) return;
      setIssues(res.issues);
      setSource(res.source);
      setCategories(cats);
      setSelectedIssue(res.issues[0] ?? null);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const filteredIssues = useMemo(() => {
    return issues.filter((issue) => {
      if (categoryFilter !== 'all' && issue.categoryId !== categoryFilter) return false;
      if (statusFilter !== 'all' && issue.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          issue.complaintNumber.toLowerCase().includes(q) ||
          issue.title.toLowerCase().includes(q) ||
          issue.locationAddress.toLowerCase().includes(q) ||
          issue.areaWard.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [issues, categoryFilter, statusFilter, search]);

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#111827] sm:text-3xl">
              Public Civic Issue Map
            </h1>
            <p className="mt-1 text-sm text-[#64748B]">
              Inspect reported municipal issues by location, category, and current resolution status.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'map'
                    ? 'bg-[#14532D] text-white'
                    : 'text-[#64748B] hover:text-[#111827]'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                Map View
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[#14532D] text-white'
                    : 'text-[#64748B] hover:text-[#111827]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                List View
              </button>
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          <DataSourceNotice source={source} compact />

          <SearchFilterBar search={search} onSearchChange={setSearch}>
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#14532D] focus:outline-none"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#14532D] focus:outline-none"
            >
              <option value="all">All Statuses</option>
              {ISSUE_STATUS_PIPELINE.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              aria-label="Marker color coding"
              value={markerMode}
              onChange={(e) => setMarkerMode(e.target.value as 'status' | 'category')}
              className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#111827] focus:border-[#14532D] focus:outline-none"
            >
              <option value="status">Markers by Status</option>
              <option value="category">Markers by Category</option>
            </select>
          </SearchFilterBar>
        </div>

        {loading ? (
          <div className="mt-6 h-[480px] animate-pulse rounded-xl border border-slate-200 bg-white" />
        ) : filteredIssues.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              icon={MapPin}
              title="No matching civic issues"
              description="Adjust your search query, category, or status filter to inspect other reports."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCategoryFilter('all');
                    setStatusFilter('all');
                  }}
                  className="rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white"
                >
                  Reset Filters
                </button>
              }
            />
          </div>
        ) : viewMode === 'map' ? (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-8">
              <CivicMap
                issues={filteredIssues}
                selectedIssueId={selectedIssue?.id}
                onSelectIssue={setSelectedIssue}
                markerColorMode={markerMode}
                heightClass="h-[520px]"
              />
            </div>

            <aside className="flex min-w-0 flex-col gap-4 lg:col-span-4">
              {selectedIssue ? (
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#64748B]">
                      {selectedIssue.complaintNumber}
                    </span>
                    <StatusBadge status={selectedIssue.status} />
                  </div>
                  <h2 className="mt-3 font-display text-lg font-semibold text-[#111827]">
                    {selectedIssue.title}
                  </h2>
                  <p className="mt-1.5 text-xs text-[#64748B]">
                    {selectedIssue.categoryName} · {selectedIssue.areaWard}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
                    {selectedIssue.description}
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-[#64748B]">
                    <span>{selectedIssue.locationAddress}</span>
                    <PriorityIndicator priority={selectedIssue.priority} />
                  </div>
                  <Link
                    to={`/issues/${selectedIssue.id}`}
                    className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#166534]"
                  >
                    <span>Open Full Issue Page</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : null}

              <div className="max-h-[290px] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white">
                {filteredIssues.map((issue) => (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => setSelectedIssue(issue)}
                    className={`flex w-full flex-col items-start gap-1 px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                      selectedIssue?.id === issue.id ? 'bg-emerald-50/60' : ''
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="font-mono text-xs text-[#64748B]">
                        {issue.complaintNumber}
                      </span>
                      <span className="text-xs font-medium text-[#14532D]">{issue.status}</span>
                    </div>
                    <span className="line-clamp-1 text-sm font-medium text-[#111827]">
                      {issue.title}
                    </span>
                  </button>
                ))}
              </div>
            </aside>
          </div>
        ) : (
          <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredIssues.map((issue) => (
              <IssueCard key={issue.id} issue={issue} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
