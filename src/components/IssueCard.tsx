import { Link } from 'react-router-dom';
import { ArrowUpRight, Bell, ImageIcon, MapPin, ThumbsUp } from 'lucide-react';
import type { CivicIssue } from '../types/civic';
import { CategoryBadge } from './CategoryVisuals';
import { PriorityIndicator, StatusBadge } from './StatusAndPriority';
import { formatIstDate } from '../utils/indiaFormat';
import { useLanguage } from '../context/LanguageContext';

export function IssueCard({ issue }: { issue: CivicIssue }) {
  const { translateCategoryName } = useLanguage();
  const previewImage = issue.afterImageUrl || issue.imageUrls?.[0];
  const createdLabel = formatIstDate(issue.createdAt);
  const categoryLabel = translateCategoryName(issue.categoryId, issue.categoryName);

  return (
    <article className="ct-paper ct-card-hover group flex flex-col justify-between rounded-2xl p-5">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#64748B] dark:text-slate-400">
            <span className="font-mono font-semibold text-[#0F172A] dark:text-slate-100">
              {issue.complaintNumber}
            </span>
            <CategoryBadge categoryId={issue.categoryId} categoryName={categoryLabel} size="sm" />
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
          className="mt-3 block font-display text-base font-semibold leading-snug text-[var(--ct-ink)] transition-colors group-hover:text-[var(--ct-accent)]"
        >
          {issue.title}
        </Link>

        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#475569] dark:text-slate-400">
          {issue.description}
        </p>

        {previewImage ? (
          <div className="mt-4 overflow-hidden rounded-lg border border-slate-100 bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)]">
            <img
              src={previewImage}
              alt={issue.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="h-40 w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          </div>
        ) : (
          <div className="mt-4 flex h-24 items-center justify-center gap-2 rounded-lg border border-dashed border-slate-200 bg-[var(--ct-canvas)] text-xs text-[#64748B] dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-slate-400">
            <ImageIcon className="h-4 w-4 text-slate-400" />
            <span>
              {issue.areaWard}
              {issue.cityTown ? `, ${issue.cityTown}` : ''}
            </span>
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5 text-xs text-[#64748B] dark:border-[var(--ct-border)] dark:text-slate-400">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex min-w-0 max-w-[190px] items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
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
            className="inline-flex items-center gap-0.5 font-semibold text-[var(--ct-accent)] hover:text-[#10B981] dark:text-[var(--ct-accent)]"
          >
            <span>Inspect</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
