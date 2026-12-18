import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Compass,
  Construction,
  Droplets,
  Footprints,
  HelpCircle,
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
import { EmergencyNotice } from '../components/EmergencyNotice';
import { StatCard } from '../components/StatCard';
import { DataSourceNotice, StatusBadge } from '../components/StatusAndPriority';
import { useLanguage } from '../context/LanguageContext';
import { fetchCategories, fetchIssuesWithSource } from '../services/civicService';
import { computeCivicAnalytics, DEFAULT_CATEGORIES } from '../utils/civicLogic';
import { formatIndianNumber, formatIstDate } from '../utils/indiaFormat';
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

const FAQS_EN = [
  {
    q: 'How is my complaint routed to the right Indian municipal body?',
    a: 'Every report receives a unique tracking ID (CT-YYYY-XXXXXX) and is tagged with your State/UT, District, Urban Local Body (Municipal Corporation / Council / Nagar Panchayat), Ward, and 6-digit PIN code—with optional Gemini AI category & severity assistance.',
  },
  {
    q: 'Can citizens verify whether a repair was actually completed?',
    a: 'Yes. Once an officer marks an issue Resolved and uploads after-repair evidence, the reporting citizen can inspect before-and-after photos, rate the work (1–5 stars), and confirm closure (Verified), reopen the ticket, or submit an appeal.',
  },
  {
    q: 'Does AI automatically approve or close civic reports?',
    a: 'No. Gemini AI provides explainable recommendations for category, severity, duplicate reports, and writing assistance. Municipal officers and citizens retain final decision authority.',
  },
  {
    q: 'How is personal contact information protected under DPDP principles?',
    a: 'Your email, +91 mobile number, and private house address are stored in an isolated private record accessible only to you and authorized administrators. Public maps and transparency analytics display only civic issue location and status.',
  },
];

const FAQS_HI = [
  {
    q: 'मेरी शिकायत सही नगर निकाय विभाग तक कैसे पहुंचती है?',
    a: 'हर रिपोर्ट को एक विशिष्ट ट्रैकिंग आईडी (CT-YYYY-XXXXXX) मिलती है और इसे आपके राज्य, जिले, नगर निगम/परिषद, वार्ड और 6-अंकीय पिन कोड के साथ सही विभाग को सौंपा जाता है।',
  },
  {
    q: 'क्या नागरिक जांच सकते हैं कि मरम्मत वास्तव में पूरी हुई है या नहीं?',
    a: 'हां। अधिकारी द्वारा कार्य-पश्चात फ़ोटो अपलोड करने के बाद, शिकायतकर्ता पहले और बाद की तस्वीरों की समीक्षा कर सकता है, 1–5 स्टार रेटिंग दे सकता है, या समस्या को पुनः खोलने/अपील करने का विकल्प चुन सकता है।',
  },
  {
    q: 'क्या AI अपने आप शिकायतों को स्वीकृत या बंद करता है?',
    a: 'नहीं। Gemini AI केवल श्रेणी, गंभीरता, संभावित डुप्लिकेट और लेखन में सहायता के लिए सुझाव देता है। अंतिम निर्णय नगर अधिकारियों और नागरिकों के पास रहता है।',
  },
  {
    q: 'मेरा व्यक्तिगत संपर्क विवरण कैसे सुरक्षित रखा जाता है?',
    a: 'आपका ईमेल, +91 मोबाइल नंबर और घर का पता केवल एक सुरक्षित निजी रिकॉर्ड में रखा जाता है। सार्वजनिक मानचित्र और पारदर्शिता डैशबोर्ड पर केवल समस्या का स्थान और स्थिति दिखाई जाती है।',
  },
];

export default function LandingPage() {
  const { language, t, translateCategoryName, translateCategoryDescription } = useLanguage();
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
  const faqs = language === 'hi' ? FAQS_HI : FAQS_EN;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#111827]">
      <Navbar />

      {/* Hero Section */}
      <section className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <div className="mb-6">
            <EmergencyNotice compact />
          </div>

          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            <div className="flex min-w-0 flex-col justify-between lg:col-span-6">
              <div className="min-w-0">
                <p className="text-sm font-semibold tracking-tight text-[#14532D]">
                  {t.heroEyebrow}
                </p>
                <h1 className="mt-3 text-balance font-display text-4xl font-bold tracking-tight text-[#111827] sm:text-5xl">
                  {t.heroHeadline}
                </h1>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-[#64748B] sm:text-lg">
                  {t.heroSubtitle}
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    to="/report"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#14532D] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#166534]"
                  >
                    <span>{t.heroCtaPrimary}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/map"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#111827] transition-colors hover:bg-slate-50"
                  >
                    <MapPin className="h-4 w-4 text-[#14532D]" />
                    <span>{t.heroCtaSecondary}</span>
                  </Link>
                  <Link
                    to="/nearby"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-4 py-3 text-sm font-semibold text-[#14532D] transition-colors hover:bg-emerald-50"
                  >
                    <Compass className="h-4 w-4" />
                    <span>{t.navNearbyIssues}</span>
                  </Link>
                </div>

                <p className="mt-4 text-xs text-[#64748B]">
                  {language === 'hi'
                    ? 'समर्थित उदाहरण शहर: दिल्ली NCR, मुंबई (BMC), बेंगलुरु (BBMP), पुणे (PMC), चेन्नई (GCC), हैदराबाद (GHMC) और भारत के सभी 28 राज्य व 8 केंद्र शासित प्रदेश।'
                    : 'Covers all 28 States & 8 UTs — Delhi NCR, Mumbai (BMC), Bengaluru (BBMP), Pune (PMC), Chennai (GCC), Hyderabad (GHMC), Jaipur, Lucknow, and local ULBs.'}
                </p>
              </div>

              <div className="mt-8 border-t border-slate-100 pt-4">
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
                      {selectedMapIssue.cityTown ? ` · ${selectedMapIssue.cityTown}` : ''}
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
                      {language === 'hi' ? 'विवरण देखें' : 'Open details'}
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 4-column Civic Statistics Strip (100% database/demonstration backed) */}
          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label={
                source === 'firestore'
                  ? t.kpiTotalSubmitted
                  : language === 'hi'
                  ? 'उदाहरण शिकायतें'
                  : 'Sample Reports Shown'
              }
              value={loading ? '—' : formatIndianNumber(analytics.total)}
              sublabel={language === 'hi' ? 'CivicTrack डेटाबेस रिकॉर्ड से' : 'Computed directly from CivicTrack records'}
            />
            <StatCard
              label={t.kpiResolved}
              value={loading ? '—' : formatIndianNumber(analytics.resolved)}
              sublabel={
                loading
                  ? '...'
                  : `${analytics.resolutionRatePercent}% ${language === 'hi' ? 'पूर्ण दर' : 'completion rate'}`
              }
              tone="emerald"
            />
            <StatCard
              label={t.kpiActive}
              value={loading ? '—' : formatIndianNumber(analytics.inProgress + analytics.pending)}
              sublabel={
                loading
                  ? '...'
                  : `${analytics.inProgress} ${language === 'hi' ? 'वर्तमान में कार्य प्रगति पर' : 'currently in progress'}`
              }
              tone="amber"
            />
            <StatCard
              label={t.kpiAvgResponse}
              value={
                loading
                  ? '—'
                  : analytics.avgResolutionHours > 0
                  ? `${analytics.avgResolutionHours} hrs`
                  : '—'
              }
              sublabel={language === 'hi' ? 'रिपोर्ट से समाधान तक (IST)' : 'Measured from intake to repair'}
            />
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
            {t.howItWorksTitle}
          </h2>
          <p className="mt-2 text-base text-[#64748B]">{t.howItWorksSubtitle}</p>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-4">
          {[
            {
              step: language === 'hi' ? '01. फ़ोटो और जियोटैग' : '01. Photo & Geotag',
              desc:
                language === 'hi'
                  ? 'सीधे कैमरा या गैलरी से फ़ोटो लें, वॉइस डिक्टेशन या हिंदी/अंग्रेजी में समस्या लिखें।'
                  : 'Capture site photos with camera/gallery, use Hindi or English voice dictation, and verify coordinates.',
            },
            {
              step: language === 'hi' ? '02. राज्य, ULB व पिन चयन' : '02. State, ULB & PIN',
              desc:
                language === 'hi'
                  ? 'राज्य/केंद्र शासित प्रदेश, जिला, नगर निकाय, वार्ड और 6-अंकीय पिन कोड जोड़ें।'
                  : 'Assign State/UT, District, Municipal Corporation/Council, Ward, and 6-digit Indian PIN code.',
            },
            {
              step: language === 'hi' ? '03. विभागीय कार्रवाई' : '03. Department Dispatch',
              desc:
                language === 'hi'
                  ? 'फील्ड अधिकारी ऑन-साइट चेक-इन, निरीक्षण नोट्स और कार्य प्रगति अपडेट करते हैं।'
                  : 'Field officers log inspections, on-site check-ins, and repair progress with IST timestamps.',
            },
            {
              step: language === 'hi' ? '04. सत्यापन व रेटिंग' : '04. Verify & Rate',
              desc:
                language === 'hi'
                  ? 'पहले और बाद की फ़ोटो देखकर कार्य सत्यापित करें, 1–5 स्टार दें या अपील दर्ज करें।'
                  : 'Compare before-and-after repair photos, rate resolution quality (1–5 stars), or file an appeal.',
            },
          ].map((item) => (
            <div key={item.step} className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <h3 className="font-display text-base font-semibold text-[#14532D]">{item.step}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B]">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Issue Category Showcase */}
      <section className="border-y border-[#E2E8F0] bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
                {t.categoriesTitle}
              </h2>
              <p className="mt-2 text-sm text-[#64748B]">{t.categoriesSubtitle}</p>
            </div>
            <Link to="/map" className="text-sm font-semibold text-[#14532D] hover:text-[#10B981]">
              {language === 'hi' ? 'पूरा मानचित्र देखें →' : 'View full India map →'}
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories
              .filter((c) => c.isActive)
              .map((cat) => {
                const Icon = CATEGORY_ICONS[cat.icon] ?? Construction;
                return (
                  <Link
                    key={cat.id}
                    to={`/map?category=${encodeURIComponent(cat.id)}`}
                    className="group rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 transition-colors hover:border-[#14532D] hover:bg-white"
                  >
                    <Icon className="h-5 w-5 text-[#14532D]" />
                    <h3 className="mt-3 text-base font-semibold text-[#111827] group-hover:text-[#14532D]">
                      {translateCategoryName(cat.id, cat.name)}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">
                      {translateCategoryDescription(cat.id, cat.description)}
                    </p>
                  </Link>
                );
              })}
          </div>
        </div>
      </section>

      {/* Transparency & Recent Resolved Issues */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          <div className="min-w-0 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white lg:col-span-5">
            <img
              src="/src/assets/images/civic_city_aerial_1797565663237.jpg"
              alt="Clean urban boulevard with solar street lighting and pedestrian walkways"
              referrerPolicy="no-referrer"
              className="h-64 w-full object-cover lg:h-full"
            />
          </div>

          <div className="flex min-w-0 flex-col justify-between rounded-xl border border-[#E2E8F0] bg-white p-6 sm:p-8 lg:col-span-7">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#14532D]">
                <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                <span>{t.transparencySectionTitle}</span>
              </div>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#111827]">
                {language === 'hi' ? 'सत्यापित जन कार्य परिणाम' : 'Verified public works outcomes'}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                {t.transparencySectionSubtitle}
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
                        <p className="mb-1 text-[11px] font-medium text-[#64748B]">
                          {language === 'hi' ? 'पहले' : 'Before'}
                        </p>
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
                        <p className="mb-1 text-[11px] font-medium text-[#14532D]">
                          {language === 'hi' ? 'बाद में' : 'After'}
                        </p>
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
                      {item.complaintNumber} · {formatIstDate(item.updatedAt)}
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
                <span>
                  {language === 'hi'
                    ? 'प्रत्येक शिकायत में अपरिवर्तनीय स्थिति ऑडिट लॉग सुरक्षित रहता है।'
                    : 'Every closed ticket preserves an immutable IST status audit trail.'}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <Link
                  to="/help"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#64748B] hover:text-[#14532D]"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>{t.navHelpCenter}</span>
                </Link>
                <Link
                  to="/analytics"
                  className="text-sm font-semibold text-[#14532D] hover:text-[#10B981]"
                >
                  {language === 'hi' ? 'पारदर्शिता डैशबोर्ड →' : 'Open Public Analytics →'}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* DPDP Stewardship Banner */}
      <section className="mx-auto max-w-7xl px-4 pb-10 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-emerald-200 bg-white px-5 py-4 text-xs text-[#64748B]">
          <p className="font-semibold text-[#14532D]">{t.dpdpNoticeTitle}</p>
          <p className="mt-1 leading-relaxed">{t.dpdpNoticeBody}</p>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="border-t border-[#E2E8F0] bg-white py-14">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl font-bold text-[#111827] sm:text-3xl">
            {t.faqTitle}
          </h2>
          <div className="mt-6 divide-y divide-slate-200 border-y border-slate-200">
            {faqs.map((faq, idx) => {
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
            <span className="font-display text-base font-bold text-[#111827]">
              CivicTrack {t.brandCountry}
            </span>
            <span className="text-xs text-[#64748B]">· {t.tagline}</span>
          </div>
          <nav className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#64748B]">
            <Link to="/map" className="hover:text-[#111827]">
              {t.navExploreIssues}
            </Link>
            <Link to="/nearby" className="hover:text-[#111827]">
              {t.navNearbyIssues}
            </Link>
            <Link to="/analytics" className="hover:text-[#111827]">
              {t.navPublicDashboard}
            </Link>
            <Link to="/report" className="hover:text-[#111827]">
              {t.navReportIssue}
            </Link>
            <Link to="/help" className="hover:text-[#111827]">
              {t.navHelpCenter}
            </Link>
            <a href="/api/docs" target="_blank" rel="noreferrer" className="hover:text-[#111827]">
              API Docs
            </a>
          </nav>
          <p className="text-xs text-[#64748B]">© 2026 {t.footerCopyright}</p>
        </div>
      </footer>
    </div>
  );
}
