import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Building2,
  ChevronDown,
  ChevronUp,
  Compass,
  HelpCircle,
  Loader2,
  MapPin,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { PublicFooter } from '../components/PublicFooter';
import { EmergencyNotice } from '../components/EmergencyNotice';
import { useLanguage } from '../context/LanguageContext';
import { useOnboarding } from '../context/OnboardingContext';
import {
  HELP_ARTICLES,
  ONBOARDING_TOURS,
  STATUS_HELP_DEFINITIONS,
} from '../data/onboardingTours';
import { askCivicHelpAssistant } from '../services/apiClient';
import type { CivicHelpAssistantResponse } from '../types/civic';

interface FaqEntry {
  qEn: string;
  qHi: string;
  aEn: string;
  aHi: string;
}

const VERIFIED_FAQS: FaqEntry[] = [
  {
    qEn: 'How do I submit a complaint with geotagged evidence on CivicTrack India?',
    qHi: 'CivicTrack भारत पर जियोटैग फ़ोटो के साथ शिकायत कैसे दर्ज करें?',
    aEn: 'Open Report an Issue (/report). Step 1: Select category & subcategory. Step 2: Capture or upload up to 5 photos (JPEG/PNG/WebP — if JPEG EXIF GPS tags are present, you can apply them with one click). Step 3: Enter title, priority, voice or typed description, and optional Gemini AI writing assist. Step 4: Set State/UT, District, ULB, Ward, 6-digit PIN, and confirm the map pin. Step 5: Review and submit to get a verified CT-YYYY-XXXXXX ID.',
    aHi: 'समस्या दर्ज करें (/report) खोलें। चरण 1: श्रेणी चुनें। चरण 2: 5 फ़ोटो तक अपलोड करें। चरण 3: शीर्षक, प्राथमिकता और विवरण दर्ज करें (वॉइस डिक्टेशन या AI लेखन सहायता उपलब्ध है)। चरण 4: राज्य, जिला, वार्ड, 6-अंकीय पिन और मैप पिन चुनें। चरण 5: समीक्षा करके सबमिट करें।',
  },
  {
    qEn: 'What happens when my internet connection drops while filling out a report?',
    qHi: 'शिकायत भरते समय इंटरनेट बंद हो जाए तो क्या होता है?',
    aEn: 'CivicTrack stores your draft locally in your browser (IndexedDB + localStorage scoped to your account) as a saved draft / pending queue item. Keep your report open or return to Citizen Dashboard (/dashboard) when online to retry uploading and submitting. No fake complaint ID is issued until the server and Firestore commit the submission.',
    aHi: 'इंटरनेट न होने पर आपका ड्राफ्ट ब्राउज़र में सुरक्षित सहेजा जाता है। ऑनलाइन आने पर आप डैशबोर्ड (/dashboard) से इसे पुनः अपलोड और सबमिट कर सकते हैं। सर्वर पर सबमिट होने से पहले कोई फर्जी शिकायत संख्या नहीं बनती।',
  },
  {
    qEn: 'What is the difference between Supporting an issue and Following an issue?',
    qHi: 'किसी समस्या का समर्थन करने (Support) और फ़ॉलो करने (Follow) में क्या अंतर है?',
    aEn: 'Supporting adds community endorsement weight to highlight affected citizens without duplicating tickets. Following subscribes your account to receive in-app notifications whenever an authority posts an inspection, status update, or resolution on that complaint.',
    aHi: 'समर्थन (Support) यह दर्शाता है कि यह समस्या कितने नागरिकों को प्रभावित कर रही है। फ़ॉलो (Follow) करने पर जब भी अधिकारी स्थिति अपडेट या समाधान करते हैं, आपको सूचना मिलती है।',
  },
  {
    qEn: 'How can I verify completed work, reopen an incomplete repair, or file a formal appeal?',
    qHi: 'कार्य पूरा होने पर सत्यापन, पुनः खोलना या अपील कैसे करें?',
    aEn: 'When a municipal authority marks your complaint as Resolved and uploads after-repair photos, visit the issue tracking page (/issues/:id). Inspect the Before & After comparison, rate the resolution quality (1–5 stars), or click Reopen / Submit Appeal to attach counter-evidence photos for department head and admin review.',
    aHi: 'अधिकारी द्वारा समाधान फ़ोटो अपलोड करने के बाद अपनी शिकायत पेज (/issues/:id) पर जाएं। पहले और बाद की फ़ोटो देखें, 1–5 स्टार रेटिंग दें, या अधूरे कार्य पर पुनः खोलें और साक्ष्य के साथ अपील दर्ज करें।',
  },
  {
    qEn: 'How is my privacy protected under the DPDP 2023 framework?',
    qHi: 'DPDP 2023 रूपरेखा के तहत मेरी गोपनीयता कैसे सुरक्षित रहती है?',
    aEn: 'Your email, phone number, and personal residential address are stored in private account documents accessible only to your account and authorized governance workflows—never exposed publicly on public maps or transparency dashboards. Street locations on public maps describe the civic issue spot only.',
    aHi: 'आपका ईमेल, मोबाइल नंबर और निजी पता केवल सुरक्षित खाते में रहता है और सार्वजनिक मानचित्र या डैशबोर्ड पर कभी प्रदर्शित नहीं होता।',
  },
];

export default function CivicHelpPage() {
  const { language } = useLanguage();
  const { recommendedTourId, startTour } = useOnboarding();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [helpError, setHelpError] = useState<string | null>(null);
  const [aiResponse, setAiResponse] = useState<CivicHelpAssistantResponse | null>(null);
  const [hubQuery, setHubQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'citizen' | 'authority' | 'field_officer'>('all');

  const filteredArticles = useMemo(() => {
    const q = hubQuery.trim().toLowerCase();
    return HELP_ARTICLES.filter((article) => {
      const roleMatch = roleFilter === 'all' || article.roleScope === 'all' || article.roleScope === roleFilter;
      if (!roleMatch) return false;
      if (!q) return true;
      return (
        article.title.toLowerCase().includes(q) ||
        article.category.toLowerCase().includes(q) ||
        article.summary.toLowerCase().includes(q) ||
        article.steps.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [hubQuery, roleFilter]);

  const handleAskHelp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (question.trim().length < 5) {
      setHelpError('Please enter a specific question (at least 5 characters).');
      return;
    }
    setAsking(true);
    setHelpError(null);
    try {
      const res = await askCivicHelpAssistant({
        question: question.trim(),
        language: language === 'hi' ? 'hi' : 'en',
      });
      setAiResponse(res);
    } catch (err) {
      setHelpError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the CivicTrack help assistant right now.'
      );
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="ct-aurora-bg min-h-screen text-[var(--ct-ink)]">
      <Navbar />
      <main className="ct-animate-fade-in mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[var(--ct-accent)]">
              Citizen Guidance &amp; Helplines
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[var(--ct-ink)] sm:text-3xl">
              {language === 'hi'
                ? 'CivicTrack भारत — सहायता केंद्र और ज्ञान मार्गदर्शिका'
                : 'CivicTrack India — Help & Knowledge Center'}
            </h1>
            <p className="mt-1 text-sm text-[var(--ct-muted)]">
              {language === 'hi'
                ? 'शिकायत प्रक्रिया, आधिकारिक भारतीय हेल्पलाइन और एआई मार्गदर्शन सहायता।'
                : 'Step-by-step guidance on civic reporting, appeals, privacy safeguards, and verified Indian emergency contacts.'}
            </p>
          </div>
          <Link
            to="/report"
            className="ct-btn-press ct-brand-gradient inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm hover:brightness-110"
          >
            <span>Report an Issue</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Official Emergency Services Disclaimer */}
        <div className="mt-6">
          <EmergencyNotice />
        </div>

        {/* Interactive Gemini Civic Knowledge Assistant */}
        <section className="ct-paper mt-6 rounded-2xl p-6">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-[var(--ct-accent)]" />
            <h2 className="font-display text-lg font-semibold text-[var(--ct-ink)]">
              {language === 'hi'
                ? 'नागरिक प्रक्रिया सहायक (Gemini AI)'
                : 'Civic Process Assistant (Verified Platform Workflows)'}
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#475569] dark:text-slate-400">
            Ask how to report a complaint, attach geotagged photos, file an appeal, or contact
            verified Indian municipal helplines. Answers reference actual CivicTrack workflows only.
          </p>

          <form onSubmit={handleAskHelp} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                language === 'hi'
                  ? 'उदाहरण: मेरी शिकायत अधूरी बंद कर दी गई है, अपील कैसे करें?'
                  : 'Ask e.g. "How do I reopen or appeal a resolved complaint?" or "Why did my EXIF photo show no GPS?"'
              }
              className="h-10 flex-1 rounded-lg border border-slate-200 bg-[var(--ct-canvas)] px-3.5 text-sm text-[#0F172A] focus:border-[var(--ct-accent)] focus:bg-white focus:outline-none dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)] dark:text-[#F1F5F9] dark:focus:border-[var(--ct-accent)] dark:focus:bg-[#16211E]"
            />
            <button
              type="submit"
              disabled={asking}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[var(--ct-brand)] px-4 text-xs font-semibold text-white transition-colors hover:bg-[var(--ct-brand-strong)] disabled:opacity-50 dark:bg-[var(--ct-brand)] dark:hover:bg-[var(--ct-brand-strong)]"
            >
              {asking ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>{asking ? 'Searching...' : 'Ask Assistant'}</span>
            </button>
          </form>

          {helpError && (
            <p className="mt-2.5 text-xs text-[#DC2626] dark:text-red-400">{helpError}</p>
          )}

          {aiResponse && (
            <div className="mt-4 space-y-3 rounded-xl border border-[var(--color-selection-border)] bg-[var(--color-selection-background)]/40 p-4 text-sm dark:border-[var(--color-selection-border)] dark:bg-emerald-950/30">
              <p className="leading-relaxed text-[#0F172A] dark:text-[#F1F5F9]">
                {aiResponse.answer}
              </p>

              {aiResponse.steps.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                    Recommended Steps
                  </p>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-xs text-[#0F172A] dark:text-slate-200">
                    {aiResponse.steps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                </div>
              )}

              {aiResponse.relatedRoutes.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {aiResponse.relatedRoutes.map((r) => (
                    <Link
                      key={r.path + r.label}
                      to={r.path}
                      className="rounded-md border border-[var(--color-selection-border)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ct-accent)] hover:bg-[var(--color-selection-background)] dark:border-[var(--color-selection-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-[var(--ct-accent)] dark:hover:bg-[var(--ct-surface-subtle)]"
                    >
                      {r.label} →
                    </Link>
                  ))}
                </div>
              )}

              <div className="border-t border-[var(--color-selection-border)]/70 pt-2 text-[11px] text-[#64748B] dark:border-[var(--color-selection-border)] dark:text-slate-400">
                <p>{aiResponse.groundingNotice}</p>
                <p className="mt-0.5 font-medium text-amber-900 dark:text-amber-300">
                  {aiResponse.emergencyDisclaimer}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Honest Public Facilities & Local Services Guidance */}
        <section className="mt-6 grid gap-5 md:grid-cols-2">
          <div className="rounded-xl border border-[var(--ct-border)] bg-white p-5 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              <Building2 className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
              <span>Finding Public Facilities &amp; Municipal Offices</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#475569] dark:text-slate-400">
              CivicTrack does not store an unverified nationwide directory of private clinics or
              external agency offices. To inspect reported sanitation, streetlighting, or public
              toilet complaints near a ward, use Nearby Issues or Live Map; to search mapped
              municipal ward offices cleanly, use OpenStreetMap Nominatim search inside the Map
              page.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                to="/nearby"
                className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-[#F1F5F9] dark:hover:bg-[var(--ct-surface-subtle)]"
              >
                Browse Nearby Issues
              </Link>
              <Link
                to="/map"
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-[#F1F5F9] dark:hover:bg-[var(--ct-surface-subtle)]"
              >
                <MapPin className="h-3.5 w-3.5 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
                <span>Open India Map Search</span>
              </Link>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--ct-border)] bg-white p-5 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              <ShieldCheck className="h-4 w-4 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
              <span>Data Privacy &amp; Accountability</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#475569] dark:text-slate-400">
              Every public report generates an audit trail of official reviews, field check-ins, and
              citizen verification ratings. If any report or comment exposes personal phone numbers
              or abusive content, signed-in users can flag it for admin moderation directly on the
              issue tracking page.
            </p>
            <div className="mt-4">
              <Link
                to="/analytics"
                className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-[#F1F5F9] dark:hover:bg-[var(--ct-surface-subtle)]"
              >
                View Public Transparency Metrics
              </Link>
            </div>
          </div>
        </section>

        {/* Searchable Learning Hub & Interactive Tour Launcher */}
        <section className="mt-6 rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-surface)] p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--ct-border)] pb-4">
            <div>
              <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-[var(--ct-ink)]">
                <BookOpen className="h-5 w-5 text-[var(--color-selection-icon)]" />
                Learning Hub &amp; Interactive Tours
              </h2>
              <p className="mt-1 text-xs text-[var(--ct-muted)]">
                Browse step-by-step civic guides or launch an interactive walkthrough for your role.
              </p>
            </div>
            <button
              type="button"
              onClick={() => startTour(recommendedTourId, 0)}
              className="ct-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <Compass className="h-3.5 w-3.5" />
              Start {ONBOARDING_TOURS[recommendedTourId].roleLabel} Tour
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--ct-muted)]" />
              <input
                type="search"
                value={hubQuery}
                onChange={(e) => setHubQuery(e.target.value)}
                placeholder="Search help articles..."
                aria-label="Search help articles"
                className="w-full rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] py-2 pl-9 pr-3 text-xs text-[var(--ct-ink)]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'All Guides' },
                  { id: 'citizen', label: 'Citizen' },
                  { id: 'authority', label: 'Authority' },
                  { id: 'field_officer', label: 'Field Officer' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRoleFilter(tab.id)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-medium ${
                    roleFilter === tab.id
                      ? 'ct-selected'
                      : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] text-[var(--ct-muted)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {filteredArticles.map((article) => (
              <article
                key={article.id}
                className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-4"
              >
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-selection-text)]">
                  {article.category}
                </p>
                <h3 className="mt-1 text-sm font-semibold text-[var(--ct-ink)]">{article.title}</h3>
                <p className="mt-1 text-xs text-[var(--ct-muted)]">{article.summary}</p>
                <ul className="mt-2.5 list-disc space-y-1 pl-4 text-[11px] text-[var(--ct-muted)]">
                  {article.steps.slice(0, 3).map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
                {article.route && (
                  <Link
                    to={article.route}
                    className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-selection-text)] hover:underline"
                  >
                    Open feature <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
              </article>
            ))}
          </div>

          {/* Complaint Status Reference */}
          <div className="mt-6 border-t border-[var(--ct-border)] pt-5">
            <h3 className="font-display text-sm font-semibold text-[var(--ct-ink)]">
              Complaint Status Reference Guide
            </h3>
            <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {STATUS_HELP_DEFINITIONS.map((item) => (
                <div
                  key={item.term}
                  className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-3 text-xs"
                >
                  <dt className="font-semibold text-[var(--ct-ink)]">{item.term}</dt>
                  <dd className="mt-1 text-[11px] text-[var(--ct-muted)]">{item.description}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Verified FAQ Accordion */}
        <section className="mt-6 rounded-xl border border-[var(--ct-border)] bg-white p-6 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
          <h2 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
            {language === 'hi' ? 'अक्सर पूछे जाने वाले प्रश्न' : 'Frequently Asked Questions'}
          </h2>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-[var(--ct-border)]">
            {VERIFIED_FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.qEn} className="py-3.5">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-[#0F172A] transition-colors hover:text-[var(--ct-accent)] dark:text-[#F1F5F9] dark:hover:text-emerald-400"
                  >
                    <span>{language === 'hi' ? item.qHi : item.qEn}</span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-[#64748B] dark:text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-[#64748B] dark:text-slate-400" />
                    )}
                  </button>
                  {isOpen && (
                    <p className="mt-2 text-xs leading-relaxed text-[#475569] dark:text-slate-400">
                      {language === 'hi' ? item.aHi : item.aEn}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
