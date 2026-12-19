import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
  Wrench,
} from 'lucide-react';

const LIFECYCLE_STAGES = [
  {
    id: 'report',
    label: '1. Report',
    statusBadge: 'Submitted',
    icon: Camera,
    headline: 'Citizen submits a geo-tagged report',
    detail:
      'Select category, attach clear photos (EXIF metadata stripped on upload), and confirm ward/PIN location.',
    sampleNote:
      '[Demonstration] CT-2026-DEMO: Deep pothole near Sony World Junction, Ward 151 Koramangala, Bengaluru (PIN 560034).',
    image: '/src/assets/images/road_repair_before_1797565661616.jpg',
    imageAlt: 'Demonstration road pothole before municipal repair',
  },
  {
    id: 'review',
    label: '2. Review',
    statusBadge: 'Under Review',
    icon: ClipboardCheck,
    headline: 'Verified authority validates the report',
    detail:
      'Where verified jurisdiction rules exist, the report routes to the matching municipal department for officer review.',
    sampleNote:
      '[Demonstration] Roads & Infrastructure Department verified photo evidence and marked priority High.',
    image: '/src/assets/images/indian_civic_avenue_1797571626952.jpg',
    imageAlt: 'Indian urban civic avenue infrastructure',
  },
  {
    id: 'assign',
    label: '3. Assign',
    statusBadge: 'Assigned / In Progress',
    icon: Wrench,
    headline: 'Field officer inspects and repairs',
    detail:
      'Assigned field staff visit the site, record inspection notes, and begin repair work with SLA tracking.',
    sampleNote:
      '[Demonstration] Field Officer logged site check-in and scheduled hot-mix asphalt resurfacing.',
    image: '/src/assets/images/road_repair_before_1797565661616.jpg',
    imageAlt: 'Field inspection of carriageway defect',
  },
  {
    id: 'resolve',
    label: '4. Resolve',
    statusBadge: 'Resolved',
    icon: ShieldCheck,
    headline: 'After-repair evidence is uploaded',
    detail:
      'Officers upload after-repair photographs and resolution notes, notifying the reporting citizen.',
    sampleNote:
      '[Demonstration] 14 sq m carriageway resurfaced and thermoplastic crosswalk restored.',
    image: '/src/assets/images/road_repair_after_1797565659263.jpg',
    imageAlt: 'Resurfaced Indian road after municipal repair',
  },
  {
    id: 'confirm',
    label: '5. Confirm',
    statusBadge: 'Verified',
    icon: CheckCircle2,
    headline: 'Citizen confirms or disputes closure',
    detail:
      'The reporting citizen compares before-and-after evidence to confirm closure (Verified), reopen, or file an appeal.',
    sampleNote:
      '[Demonstration] Citizen rated repair 5/5 and confirmed closure.',
    image: '/src/assets/images/road_repair_after_1797565659263.jpg',
    imageAlt: 'Completed municipal road repair verified by citizen',
  },
];

export function InteractiveHowItWorks() {
  const [stageIdx, setStageIdx] = useState(0);
  const stage = LIFECYCLE_STAGES[stageIdx];
  const Icon = stage.icon;
  const percent = Math.round(((stageIdx + 1) / LIFECYCLE_STAGES.length) * 100);

  return (
    <section
      id="interactive-lifecycle"
      aria-label="Interactive complaint lifecycle demonstration"
      className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8"
    >
      <div className="ct-paper rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--ct-border)] pb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-selection-border)] bg-[var(--color-selection-background)] px-3 py-1 text-[11px] font-semibold text-[var(--color-selection-text)]">
              Interactive Walkthrough · Demonstration Sample
            </span>
            <h2 className="mt-2 font-display text-2xl font-bold text-[var(--ct-ink)]">
              How CivicTrack Works: Report &rarr; Review &rarr; Assign &rarr; Resolve &rarr; Confirm
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={stageIdx === 0}
              onClick={() => setStageIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--ct-border)] px-3 py-1.5 text-xs font-semibold text-[var(--ct-ink)] disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Previous
            </button>
            <button
              type="button"
              disabled={stageIdx === LIFECYCLE_STAGES.length - 1}
              onClick={() => setStageIdx((i) => Math.min(LIFECYCLE_STAGES.length - 1, i + 1))}
              className="ct-btn-primary inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-semibold disabled:opacity-40"
            >
              Next
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Connected Progress Timeline */}
        <div className="mt-5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--ct-surface-subtle)]">
            <div
              className="h-full rounded-full bg-[var(--color-selection-border)] transition-all duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {LIFECYCLE_STAGES.map((item, idx) => {
              const StepIcon = item.icon;
              const active = idx === stageIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStageIdx(idx)}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                    active
                      ? 'ct-selected'
                      : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] text-[var(--ct-muted)] hover:text-[var(--ct-ink)]'
                  }`}
                >
                  <StepIcon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Stage Content */}
        <div className="mt-6 grid items-center gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div key={stage.id} className="ct-animate-fade-in space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-1 text-xs font-semibold text-[var(--ct-ink)]">
              <Icon className="h-3.5 w-3.5 text-[var(--color-selection-icon)]" />
              <span>Status: {stage.statusBadge}</span>
            </div>
            <h3 className="font-display text-xl font-bold text-[var(--ct-ink)]">{stage.headline}</h3>
            <p className="text-sm leading-relaxed text-[var(--ct-muted)]">{stage.detail}</p>
            <div className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-3.5 text-xs text-[var(--ct-ink)]">
              {stage.sampleNote}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-canvas)]">
            <img
              src={stage.image}
              alt={stage.imageAlt}
              loading="lazy"
              className="h-56 w-full object-cover transition-transform duration-300"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
