import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ImageIcon, Maximize2, X } from 'lucide-react';
import { CivicImage } from './CivicImage';

export interface EvidenceGalleryItem {
  url: string;
  caption?: string;
  sublabel?: string;
}

export function CivicEvidenceGallery({
  items,
  emptyLabel = 'No photographic evidence attached to this report.',
}: {
  items: EvidenceGalleryItem[];
  emptyLabel?: string;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIndex(null);
      if (e.key === 'ArrowRight') {
        setActiveIndex((idx) => (idx === null ? null : (idx + 1) % items.length));
      }
      if (e.key === 'ArrowLeft') {
        setActiveIndex((idx) =>
          idx === null ? null : (idx - 1 + items.length) % items.length
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, items.length]);

  if (items.length === 0) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--ct-border)] bg-[var(--ct-canvas)] px-4 py-6 text-xs text-[var(--ct-muted)]">
        <ImageIcon className="h-4 w-4 opacity-70" />
        <span>{emptyLabel}</span>
      </div>
    );
  }

  const activeItem = activeIndex !== null ? items[activeIndex] : null;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {items.map((item, idx) => (
          <button
            key={`${item.url}-${idx}`}
            type="button"
            onClick={() => setActiveIndex(idx)}
            className="group relative overflow-hidden rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ct-ring)]"
          >
            <CivicImage
              src={item.url}
              alt={item.caption || `Evidence photograph ${idx + 1}`}
              wrapperClassName="aspect-[4/3] w-full overflow-hidden"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <span className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-950/60 text-white opacity-0 transition-opacity group-hover:opacity-100">
              <Maximize2 className="h-3.5 w-3.5" />
            </span>
            {item.caption && (
              <p className="truncate border-t border-[var(--ct-border)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ct-ink)]">
                {item.caption}
              </p>
            )}
          </button>
        ))}
      </div>

      {activeItem && activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Evidence photograph preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
          onClick={() => setActiveIndex(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-surface)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--ct-border)] px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--ct-ink)]">
                  {activeItem.caption || `Evidence ${activeIndex + 1} of ${items.length}`}
                </p>
                {activeItem.sublabel && (
                  <p className="truncate text-xs text-[var(--ct-muted)]">{activeItem.sublabel}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-[var(--ct-muted)]">
                  {activeIndex + 1} / {items.length}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveIndex(null)}
                  aria-label="Close preview"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ct-muted)] hover:bg-[var(--ct-surface-subtle)] hover:text-[var(--ct-ink)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="relative flex max-h-[75vh] items-center justify-center bg-slate-950/90 p-3">
              <CivicImage
                src={activeItem.url}
                alt={activeItem.caption || `Evidence photograph ${activeIndex + 1}`}
                loading="eager"
                wrapperClassName="max-h-[70vh] w-full flex items-center justify-center"
                className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain"
              />
              {items.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous photograph"
                    onClick={() =>
                      setActiveIndex((activeIndex - 1 + items.length) % items.length)
                    }
                    className="absolute left-3 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-slate-900"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photograph"
                    onClick={() => setActiveIndex((activeIndex + 1) % items.length)}
                    className="absolute right-3 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-slate-900"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
