import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Construction,
  Droplets,
  Footprints,
  Lightbulb,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  TrafficCone,
  Trash2,
  Trees,
} from 'lucide-react';
import { Navbar, CivicTrackMark } from '../components/Navbar';
import { CivicMap } from '../components/CivicMap';
import { StatCard } from '../components/StatCard';
import { DataSourceNotice, StatusBadge } from '../components/StatusAndPriority';
import { fetchCategories, fetchIssuesWithSource } from '../services/civicService';
import { computeCivicAnalytics, DEFAULT_CATEGORIES } from '../utils/civicLogic';
import type { CivicIssue, IssueCategory } from '../types/civic';

const CATEGORY_ICONS: Record<string, typeof Construction> = {
  Construction,
  Lightbulb,
  Droplets,
  Trash2,
  Trees,
  TrafficCone,
  Footprints,
  ShieldAlert,
};

const FAQS = [
  {
    q: 'How is my complaint routed to the right municipal department?',
    a: 'Every report receives a unique tracking ID (CT-YYYY-XXXXXX) and is categorized using your selected taxonomy—with optional explainable Gemini AI intake suggestions—before dispatchers assign it to the responsible city department.',
  },
  {
    q: 'Can citizens verify whether a repair was actually completed?',
    a: 'Yes. Once an authority marks an issue Resolved and uploads after-repair evidence, the reporting citizen can inspect the before-and-after photos and either confirm closure (Verified) or reopen the ticket if the problem persists.',
  },
  {
    q: 'Does AI automatically approve or close civic reports?',
    a: 'No. Gemini AI provides explainable recommendations for category, severity, and potential duplicate reports, as well as recurring issue summaries. Municipal officers and citizens retain final decision authority.',
  },
  {
    q: 'How is personal contact information protected?',
    a: 'Your email, phone number, and home address are stored in an isolated private record accessible only to you and authorized administrators. Public maps and transparency analytics display only infrastructure location and status.',
  },
];

export default function LandingPage() {
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [categories, setCategories] = useState<IssueCategory[]>(DEFAULT_CATEGORIES);
  const [source, setSource] = useState<'firestore' | 'demonstration'>('demonstration');
  const [loading, setLoading] = useState(true);
  const [selectedMapIssue, setSelectedMapIssue] = useState<CivicIssue | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    let active = true;
    Promise.all([fetchIssuesWithSource(), fetchCategories()]).then(([res, cats]) => {
      if (!active) return;
      setIssues(res.issues);
      setSource(res.source);
      setCategories(cats);
      setSelectedMapIssue(res.issues[0] ?? null);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const analytics = computeCivicAnalytics(issues);
  const resolvedShowcase = issues
    .filter((i) => i.status === 'Verified' || i.status === 'Resolved')
    .slice(0, 2);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#111827]">
      <Navbar />

      {/* Hero Section */}
      <section className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            <div className="flex min-w-0 flex-col justify-between lg:col-span-6">
              <div className="min-w-0">
                <p className="text-sm font-semibold tracking-tight text-[#14532D]">
                  CivicTrack · Public Infrastructure Platform
                </p>
                <h1 className="mt-3 text-balance font-display text-4xl font-bold tracking-tight text-[#111827] sm:text-5xl">
                  Report. Track. Resolve.
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-[#64748B] sm:text-lg">
                  A transparent municipal operations platform connecting residents and city
                  departments — from GPS-pinned issue intake and explainable AI triage to
                  citizen-verified repair closure.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    to="/report"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#14532D] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#166534]"
                  >
                    <span>Report an Issue</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/map"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-[#111827] transition-colors hover:bg-slate-50"
                  >
                    <MapPin className="h-4 w-4 text-[#14532D]" />
                    <span>Explore Public Issues</span>
                  </Link>
                </div>
              </div>

              <div className="mt-10 border-t border-slate-100 pt-5">
                <DataSourceNotice source={source} compact />
              </div>
            </div>

            <div className="flex min-w-0 flex-col lg:col-span-6">
              <CivicMap
                issues={issues}
                selectedIssueId={selectedMapIssue?.id}
                onSelectIssue={setSelectedMapIssue}
                heightClass="h-[340px] lg:h-full lg:min-h-[380px]"
              />
              {selectedMapIssue && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-xs text-[#64748B]">
                      {selectedMapIssue.complaintNumber} · {selectedMapIssue.areaWard}
                    </p>
                    <p className="truncate text-sm font-semibold text-[#111827]">
                      {selectedMapIssue.title}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <StatusBadge status={selectedMapIssue.status} />
                    <Link
                      to={`/issues/${selectedMapIssue.id}`}
                      className="text-xs font-semibold text-[#14532D] hover:underline"
                    >
                      Open details
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 4-column Civic Statistics Strip */}
          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label={source === 'firestore' ? 'Total Civic Reports' : 'Sample Reports Shown'}
              value={loading ? '—' : analytics.total}
              sublabel="Across all municipal wards"
            />
            <StatCard
              label="Resolved & Verified"
              value={loading ? '—' : analytics.resolved}
              sublabel={loading ? 'Loading metrics...' : `${analytics.resolutionRatePercent}% completion rate`}
              tone="emerald"
            />
            <StatCard
              label="Active Work Orders"
              value={loading ? '—' : analytics.inProgress + analytics.pending}
              sublabel={loading ? 'Loading metrics...' : `${analytics.inProgress} currently in progress`}
              tone="amber"
            />
            <StatCard
              label="Average Resolution Time"
              value={
                loading
                  ? '—'
                  : analytics.avgResolutionHours > 0
                  ? `${analytics.avgResolutionHours} hrs`
                  : '—'
              }
              sublabel="Measured from intake to repair"
            />
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
            End-to-end municipal accountability
          </h2>
          <p className="mt-2 text-base text-[#64748B]">
            Every reported issue follows an auditable lifecycle from initial pin drop to citizen sign-off.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[
            {
              step: '01. Capture & Geotag',
              desc: 'Submit a structured 5-step complaint with photographs, GPS coordinates, and optional AI category & severity assistance.',
            },
            {
              step: '02. Dispatch & Field Work',
              desc: 'Municipal authorities assign departments, record official remarks, and publish progress updates at every status milestone.',
            },
            {
              step: '03. Evidence & Verification',
              desc: 'Authorities upload before-and-after repair evidence, and the reporting citizen verifies closure or reopens unresolved work.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-xl border border-[#E2E8F0] bg-white p-6"
            >
              <h3 className="font-display text-lg font-semibold text-[#14532D]">{item.step}</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#64748B]">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Issue Category Showcase */}
      <section className="border-y border-[#E2E8F0] bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
                Infrastructure categories monitored
              </h2>
              <p className="mt-2 text-sm text-[#64748B]">
                Select any category to inspect active reports on the city map.
              </p>
            </div>
            <Link
              to="/map"
              className="text-sm font-semibold text-[#14532D] hover:text-[#10B981]"
            >
              View full map directory →
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.filter((c) => c.isActive).map((cat) => {
              const Icon = CATEGORY_ICONS[cat.icon] ?? Construction;
              return (
                <Link
                  key={cat.id}
                  to={`/map?category=${encodeURIComponent(cat.id)}`}
                  className="group rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 transition-colors hover:border-[#14532D] hover:bg-white"
                >
                  <Icon className="h-5 w-5 text-[#14532D]" />
                  <h3 className="mt-3 text-base font-semibold text-[#111827] group-hover:text-[#14532D]">
                    {cat.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                    {cat.description}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Transparency & Recent Resolved Issues */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          <div className="min-w-0 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white lg:col-span-5">
            <img
              src="/src/assets/images/civic_city_aerial_1797565663237.jpg"
              alt="Modern sustainable municipal boulevard with bike lanes and solar street lighting"
              referrerPolicy="no-referrer"
              className="h-64 w-full object-cover lg:h-full"
            />
          </div>

          <div className="flex min-w-0 flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8 lg:col-span-7">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#14532D]">
                <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                <span>Public Transparency & Evidence Verification</span>
              </div>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#111827]">
                Verified public works outcomes
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                Inspect documented before-and-after repair photos, municipal department timelines,
                and area-by-area resolution performance in our open transparency dashboard.
              </p>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {resolvedShowcase.map((item) => (
                  <Link
                    key={item.id}
                    to={`/issues/${item.id}`}
                    className="min-w-0 rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5 transition-colors hover:border-[#14532D]"
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <p className="mb-1 text-[11px] font-medium text-[#64748B]">Before</p>
                        <img
                          src={
                            item.beforeImageUrl ||
                            '/src/assets/images/road_repair_before_1797565661616.jpg'
                          }
                          alt={`Before repair for ${item.title}`}
                          referrerPolicy="no-referrer"
                          className="h-24 w-full rounded object-cover"
                        />
                      </div>
                      <div>
                        <p className="mb-1 text-[11px] font-medium text-[#14532D]">After</p>
                        <img
                          src={
                            item.afterImageUrl ||
                            '/src/assets/images/road_repair_after_1797565659263.jpg'
                          }
                          alt={`After repair for ${item.title}`}
                          referrerPolicy="no-referrer"
                          className="h-24 w-full rounded object-cover"
                        />
                      </div>
                    </div>
                    <p className="mt-3 font-mono text-[11px] text-[#64748B]">
                      {item.complaintNumber} · {item.status}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-sm font-semibold text-[#111827]">
                      {item.title}
                    </p>
                  </Link>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
              <div className="flex items-center gap-2 text-xs text-[#64748B]">
                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                <span>Every closed ticket preserves an immutable status audit trail.</span>
              </div>
              <Link
                to="/analytics"
                className="text-sm font-semibold text-[#14532D] hover:text-[#10B981]"
              >
                Open Public Analytics →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="border-t border-[#E2E8F0] bg-white py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl font-bold text-[#111827] sm:text-3xl">
            Frequently asked questions
          </h2>
          <div className="mt-6 divide-y divide-slate-200 border-y border-slate-200">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q} className="py-4">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left text-base font-semibold text-[#111827]"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#64748B] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 text-sm leading-relaxed text-[#64748B]">{faq.a}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E2E8F0] bg-[#F8FAFC] py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <CivicTrackMark />
            <span className="font-display text-base font-bold text-[#111827]">CivicTrack</span>
            <span className="text-xs text-[#64748B]">· Report. Track. Resolve.</span>
          </div>
          <nav className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#64748B]">
            <Link to="/map" className="hover:text-[#111827]">
              Public Map
            </Link>
            <Link to="/analytics" className="hover:text-[#111827]">
              Transparency Analytics
            </Link>
            <Link to="/report" className="hover:text-[#111827]">
              Report an Issue
            </Link>
            <a href="/api/docs" target="_blank" rel="noreferrer" className="hover:text-[#111827]">
              API Docs
            </a>
          </nav>
          <p className="text-xs text-[#64748B]">© 2026 CivicTrack Municipal Platform</p>
        </div>
      </footer>
    </div>
  );
}
