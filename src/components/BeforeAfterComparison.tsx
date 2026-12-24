import { useState } from 'react';
import { Columns2, SlidersHorizontal } from 'lucide-react';
import { CivicImage } from './CivicImage';

export function BeforeAfterComparison({
  beforeUrl,
  afterUrl,
  beforeLabel = 'Before Repair (Original Complaint)',
  afterLabel = 'After Repair (Resolution Evidence)',
}: {
  beforeUrl?: string;
  afterUrl?: string;
  beforeLabel?: string;
  afterLabel?: string;
}) {
  const [viewMode, setViewMode] = useState<'side-by-side' | 'slider'>('side-by-side');
  const [sliderPct, setSliderPct] = useState(50);

  if (!beforeUrl && !afterUrl) return null;

  const canSlide = Boolean(beforeUrl && afterUrl);

  return (
    <div className="space-y-3">
      {canSlide && (
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode('side-by-side')}
            aria-pressed={viewMode === 'side-by-side'}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
              viewMode === 'side-by-side'
                ? 'border-[var(--color-selection-border)] bg-[var(--color-selection-background)] font-semibold text-[var(--ct-ink)]'
                : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] text-[var(--ct-muted)] hover:text-[var(--ct-ink)]'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            <span>Side-by-Side</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('slider')}
            aria-pressed={viewMode === 'slider'}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
              viewMode === 'slider'
                ? 'border-[var(--color-selection-border)] bg-[var(--color-selection-background)] font-semibold text-[var(--ct-ink)]'
                : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] text-[var(--ct-muted)] hover:text-[var(--ct-ink)]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Comparison Slider</span>
          </button>
        </div>
      )}

      {viewMode === 'slider' && canSlide ? (
        <div className="space-y-2">
          <div className="relative h-64 w-full overflow-hidden rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] sm:h-80">
            <CivicImage
              src={beforeUrl}
              alt="Before municipal repair"
              fallbackLabel="Before-repair image unavailable"
              wrapperClassName="absolute inset-0 h-full w-full"
              className="h-full w-full object-cover"
            />
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 0 0 ${sliderPct}%)` }}
            >
              <CivicImage
                src={afterUrl}
                alt="After municipal repair"
                fallbackLabel="After-repair image unavailable"
                wrapperClassName="h-full w-full"
                className="h-full w-full object-cover"
              />
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-md"
              style={{ left: `${sliderPct}%` }}
            />
            <span className="pointer-events-none absolute left-3 top-3 rounded-md bg-slate-950/70 px-2 py-0.5 text-[11px] font-semibold text-white">
              Before
            </span>
            <span className="pointer-events-none absolute right-3 top-3 rounded-md bg-emerald-700/85 px-2 py-0.5 text-[11px] font-semibold text-white">
              After
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={sliderPct}
            onChange={(e) => setSliderPct(Number(e.target.value))}
            aria-label="Before and after comparison slider"
            className="w-full accent-[var(--ct-accent)]"
          />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {beforeUrl && (
            <div>
              <p className="mb-1.5 text-xs font-semibold text-[var(--ct-muted)]">{beforeLabel}</p>
              <CivicImage
                src={beforeUrl}
                alt="Before municipal repair"
                fallbackLabel="Before-repair image unavailable"
                wrapperClassName="h-52 overflow-hidden rounded-lg border border-[var(--ct-border)]"
                className="h-52 w-full object-cover"
              />
            </div>
          )}
          {afterUrl && (
            <div>
              <p className="mb-1.5 text-xs font-semibold text-[var(--ct-accent)]">{afterLabel}</p>
              <CivicImage
                src={afterUrl}
                alt="After municipal repair"
                fallbackLabel="After-repair image unavailable"
                wrapperClassName="h-52 overflow-hidden rounded-lg border border-[var(--color-selection-border)]"
                className="h-52 w-full object-cover"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
