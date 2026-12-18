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
    <article className="group flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-5 transition-colors hover:border-slate-300">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-[#64748B]">
            <span className="font-mono font-medium text-[#111827]">{issue.complaintNumber}</span>
            <span aria-hidden="true">·</span>
            <span>{categoryLabel}</span>
            {issue.isDemoSeed && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-amber-700">Sample Data</span>
              </>
            )}
          </div>
          <StatusBadge status={issue.status} />
        </div>

        <Link
          to={`/issues/${issue.id}`}
          className="mt-3 block text-base font-semibold leading-snug text-[#111827] group-hover:text-[#14532D]"
        >
          {issue.title}
        </Link>

        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#64748B]">
          {issue.description}
        </p>

        {previewImage ? (
          <div className="mt-4 overflow-hidden rounded-lg border border-slate-100 bg-slate-50">
            <img
              src={previewImage}
              alt={issue.title}
              referrerPolicy="no-referrer"
              className="h-40 w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          </div>
        ) : (
          <div className="mt-4 flex h-24 items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 bg-slate-50 text-xs text-[#64748B]">
            <ImageIcon className="h-4 w-4 text-slate-400" />
            <span>
              {issue.areaWard}
              {issue.cityTown ? `, ${issue.cityTown}` : ''}
            </span>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5 text-xs text-[#64748B]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1 truncate max-w-[200px]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">
              {issue.cityTown ? `${issue.areaWard}, ${issue.cityTown}` : issue.areaWard}
            </span>
          </span>
          <PriorityIndicator priority={issue.priority} />
        </div>

        <div className="flex items-center gap-3">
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
            className="inline-flex items-center gap-0.5 font-medium text-[#14532D] hover:text-[#10B981]"
          >
            <span>Inspect</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
