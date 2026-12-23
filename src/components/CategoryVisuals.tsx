import { Check } from 'lucide-react';
import { getCategoryVisual, type CategoryIllustrationKind } from '../utils/categoryVisuals';

export function CategoryBadge({
  categoryId,
  categoryName,
  size = 'sm',
}: {
  categoryId?: string;
  categoryName: string;
  size?: 'sm' | 'md';
}) {
  const visual = getCategoryVisual(categoryId);
  const Icon = visual.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border font-medium ${
        size === 'md' ? 'px-2.5 py-1 text-xs' : 'px-2 py-0.5 text-[11px]'
      } ${visual.badgeClass}`}
    >
      <Icon className={size === 'md' ? 'h-3.5 w-3.5 shrink-0' : 'h-3 w-3 shrink-0'} />
      <span className="truncate">{categoryName}</span>
    </span>
  );
}

function IllustrationGlyph({ kind, accent }: { kind: CategoryIllustrationKind; accent: string }) {
  switch (kind) {
    case 'road':
      return (
        <>
          <path d="M12 58 L28 22 H52 L68 58 Z" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <line x1="40" y1="26" x2="40" y2="34" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="40" cy="48" rx="11" ry="5" fill={accent} fillOpacity="0.32" stroke={accent} strokeWidth="1.8" />
        </>
      );
    case 'waste':
      return (
        <>
          <rect x="24" y="24" width="32" height="36" rx="4" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="2" />
          <path d="M20 24 H60 M33 18 H47" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="34" y1="33" x2="34" y2="51" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="46" y1="33" x2="46" y2="51" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        </>
      );
    case 'water':
      return (
        <>
          <path d="M18 32 H46 C50 32 52 35 52 39 V43" fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
          <line x1="30" y1="22" x2="30" y2="32" stroke={accent} strokeWidth="2.2" />
          <line x1="24" y1="22" x2="36" y2="22" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M52 47 C52 47 58 55 58 59 A6 6 0 0 1 46 59 C46 55 52 47 52 47 Z" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="1.8" />
        </>
      );
    case 'drainage':
      return (
        <>
          <rect x="18" y="24" width="44" height="16" rx="3" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="2" />
          <line x1="28" y1="24" x2="28" y2="40" stroke={accent} strokeWidth="1.8" />
          <line x1="40" y1="24" x2="40" y2="40" stroke={accent} strokeWidth="1.8" />
          <line x1="52" y1="24" x2="52" y2="40" stroke={accent} strokeWidth="1.8" />
          <path d="M16 50 Q28 44 40 50 T64 50" stroke={accent} strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M16 58 Q28 52 40 58 T64 58" stroke={accent} strokeWidth="1.8" strokeOpacity="0.65" strokeLinecap="round" fill="none" />
        </>
      );
    case 'streetlight':
    case 'electricity':
      return (
        <>
          <path d="M26 60 V22 C26 17 30 15 36 15 H48" stroke={accent} strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <rect x="44" y="13" width="12" height="6" rx="3" fill={accent} fillOpacity="0.3" stroke={accent} strokeWidth="1.8" />
          <path d="M44 22 L38 42 H60 L54 22 Z" fill={accent} fillOpacity="0.16" />
        </>
      );
    case 'park':
      return (
        <>
          <circle cx="34" cy="30" r="13" fill={accent} fillOpacity="0.18" stroke={accent} strokeWidth="2" />
          <line x1="34" y1="43" x2="34" y2="58" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <rect x="44" y="46" width="20" height="5" rx="1.5" fill={accent} fillOpacity="0.24" stroke={accent} strokeWidth="1.6" />
          <line x1="47" y1="51" x2="47" y2="58" stroke={accent} strokeWidth="1.8" />
          <line x1="61" y1="51" x2="61" y2="58" stroke={accent} strokeWidth="1.8" />
        </>
      );
    case 'traffic':
      return (
        <>
          <rect x="30" y="14" width="20" height="38" rx="5" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="2" />
          <circle cx="40" cy="24" r="3.5" fill="#DC2626" fillOpacity="0.8" />
          <circle cx="40" cy="33" r="3.5" fill="#D97706" fillOpacity="0.8" />
          <circle cx="40" cy="42" r="3.5" fill="#16A34A" fillOpacity="0.8" />
          <line x1="40" y1="52" x2="40" y2="64" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
        </>
      );
    case 'footpath':
    case 'encroachment':
      return (
        <>
          <rect x="16" y="42" width="48" height="14" rx="2" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="2" />
          <line x1="32" y1="42" x2="32" y2="56" stroke={accent} strokeWidth="1.6" />
          <line x1="48" y1="42" x2="48" y2="56" stroke={accent} strokeWidth="1.6" />
          <circle cx="40" cy="23" r="4" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="1.8" />
          <path d="M34 38 L39 29 L45 38" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </>
      );
    case 'infrastructure':
      return (
        <>
          <rect x="20" y="22" width="40" height="36" rx="3" fill={accent} fillOpacity="0.14" stroke={accent} strokeWidth="2" />
          <path d="M16 22 L40 12 L64 22" stroke={accent} strokeWidth="2" strokeLinejoin="round" fill="none" />
          <rect x="35" y="42" width="10" height="16" rx="1.5" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="1.6" />
        </>
      );
    case 'animal':
      return (
        <>
          <ellipse cx="40" cy="46" rx="10" ry="8" fill={accent} fillOpacity="0.22" stroke={accent} strokeWidth="2" />
          <circle cx="27" cy="34" r="3.5" fill={accent} fillOpacity="0.24" stroke={accent} strokeWidth="1.8" />
          <circle cx="35" cy="27" r="3.5" fill={accent} fillOpacity="0.24" stroke={accent} strokeWidth="1.8" />
          <circle cx="45" cy="27" r="3.5" fill={accent} fillOpacity="0.24" stroke={accent} strokeWidth="1.8" />
          <circle cx="53" cy="34" r="3.5" fill={accent} fillOpacity="0.24" stroke={accent} strokeWidth="1.8" />
        </>
      );
    default:
      return (
        <>
          <path
            d="M40 14 L58 22 V38 C58 49 50 57 40 62 C30 57 22 49 22 38 V22 Z"
            fill={accent}
            fillOpacity="0.15"
            stroke={accent}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="40" y1="29" x2="40" y2="41" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="40" cy="48" r="1.8" fill={accent} />
        </>
      );
  }
}

export function CategoryIllustration({
  categoryId,
  className = 'h-16 w-16',
}: {
  categoryId?: string;
  className?: string;
}) {
  const visual = getCategoryVisual(categoryId);

  return (
    <svg
      viewBox="0 0 80 80"
      aria-hidden="true"
      className={`shrink-0 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] p-1.5 ${className}`}
      fill="none"
    >
      <circle cx="40" cy="40" r="34" fill={visual.accentHex} fillOpacity="0.06" />
      <IllustrationGlyph kind={visual.illustration} accent={visual.accentHex} />
    </svg>
  );
}

export function CategorySelectionCard({
  categoryId,
  name,
  description,
  active,
  onSelect,
}: {
  categoryId: string;
  name: string;
  description: string;
  active: boolean;
  onSelect: () => void;
}) {
  const visual = getCategoryVisual(categoryId);
  const Icon = visual.icon;

  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onSelect}
      className={`group relative flex flex-col items-start rounded-xl border p-4 text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ct-ring)] ${
        active
          ? `${visual.selectedBorderClass} shadow-xs`
          : 'border-[var(--ct-border)] bg-[var(--ct-surface)] hover:-translate-y-0.5 hover:border-[var(--color-selection-border)] hover:shadow-xs dark:bg-[var(--ct-surface-subtle)]'
      }`}
    >
      <div className="flex w-full items-start justify-between gap-2">
        <div
          className={`mb-2.5 flex h-9 w-9 items-center justify-center rounded-lg border transition-transform duration-200 group-hover:scale-105 ${visual.iconSurfaceClass}`}
        >
          <Icon className="h-4.5 w-4.5" />
        </div>
        {active && (
          <span
            className="inline-flex h-5 w-5 items-center justify-center rounded-full text-white"
            style={{ backgroundColor: visual.accentHex }}
          >
            <Check className="h-3 w-3" />
          </span>
        )}
      </div>

      <span className="text-sm font-semibold text-[var(--ct-ink)]">{name}</span>
      <span className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--ct-muted)]">
        {description}
      </span>
    </button>
  );
}
