import { Link } from 'react-router-dom';
import { ArrowUpRight, Bell, ImageIcon, MapPin, ThumbsUp } from 'lucide-react';
import type { CivicIssue } from '../types/civic';
import { PriorityIndicator, StatusBadge } from './StatusAndPriority';
import { formatIstDate } from '../utils/indiaFormat';
import { useLanguage } from '../context/LanguageContext';

export function IssueCard({ issue }: { issue: CivicIssue }) {
  const { translateCategoryName } = useLanguage();
  const previewImage = issue.afterImageUrl || issue.imageUrls?.[0];
  const createdLabel = formatIstDate(issue.createdAt);
  const categoryLabel = translateCategoryName(issue.categoryId, issue.categoryName);

  return (
    <article className="group flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-slate-300 dark:border-[#1F2E2A] dark:bg-[#111917] dark:hover:border-emerald-800/70">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#64748B] dark:text-slate-400">
            <span className="font-mono font-semibold text-[#0F172A] dark:text-slate-100">
              {issue.complaintNumber}
            </span>
            <span aria-hidden="true">·</span>
            <span>{categoryLabel}</span>
            {issue.isDemoSeed && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-amber-700 dark:text-amber-400">Sample</span>
              </>
            )}
          </div>
          <StatusBadge status={issue.status} />
        </div>

        <Link
          to={`/issues/${issue.id}`}
          className="mt-3 block font-display text-base font-semibold leading-snug text-[#0F172A] transition-colors group-hover:text-[#14532D] dark:text-slate-100 dark:group-hover:text-emerald-400"
        >
          {issue.title}
        </Link>

        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#475569] dark:text-slate-400">
          {issue.description}
        </p>

        {previewImage ? (
          <div className="mt-4 overflow-hidden rounded-lg border border-slate-100 bg-slate-50 dark:border-[#1F2E2A] dark:bg-[#0B1110]">
            <img
              src={previewImage}
              alt={issue.title}
              referrerPolicy="no-referrer"
              className="h-40 w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          </div>
        ) : (
          <div className="mt-4 flex h-24 items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 bg-[#F8FAFC] text-xs text-[#64748B] dark:border-[#243631] dark:bg-[#0B1110] dark:text-slate-400">
            <ImageIcon className="h-4 w-4 text-slate-400" />
            <span>
              {issue.areaWard}
              {issue.cityTown ? `, ${issue.cityTown}` : ''}
            </span>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5 text-xs text-[#64748B] dark:border-[#1F2E2A] dark:text-slate-400">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex min-w-0 max-w-[190px] items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#14532D] dark:text-emerald-400" />
            <span className="truncate">
              {issue.cityTown ? `${issue.areaWard}, ${issue.cityTown}` : issue.areaWard}
            </span>
          </span>
          <PriorityIndicator priority={issue.priority} />
        </div>

        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
            <ThumbsUp className="h-3.5 w-3.5 text-slate-400" />
            {issue.supportCount}
          </span>
          {(issue.followerCount ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 font-mono tabular-nums" title="Followers">
              <Bell className="h-3.5 w-3.5 text-slate-400" />
              {issue.followerCount}
            </span>
          )}
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{createdLabel}</span>
          <Link
            to={`/issues/${issue.id}`}
            aria-label={`View details for ${issue.complaintNumber}`}
            className="inline-flex items-center gap-0.5 font-semibold text-[#14532D] hover:text-[#10B981] dark:text-emerald-400"
          >
            <span>Inspect</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
