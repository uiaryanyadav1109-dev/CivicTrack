import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  Building2,
  Camera,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Compass,
  Construction,
  Droplets,
  Footprints,
  HelpCircle,
  Layers,
  Lightbulb,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrafficCone,
  Trash2,
  Trees,
  Users,
  X,
} from 'lucide-react';
import { Navbar, CivicTrackMark } from '../components/Navbar';
import { FirstVisitIntro } from '../components/onboarding/FirstVisitIntro';
import { InteractiveHowItWorks } from '../components/onboarding/InteractiveHowItWorks';
import { CivicMap } from '../components/CivicMap';
import { EmergencyNotice } from '../components/EmergencyNotice';
import { StatCard } from '../components/StatCard';
import { DataSourceNotice, StatusBadge } from '../components/StatusAndPriority';
import { useLanguage } from '../context/LanguageContext';
import { useThemePreferences } from '../context/ThemePreferencesContext';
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
  const { colorTheme } = useThemePreferences();
  const location = useLocation();
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [categories, setCategories] = useState<IssueCategory[]>(DEFAULT_CATEGORIES);
  const [source, setSource] = useState<'firestore' | 'demonstration'>('demonstration');
  const [loading, setLoading] = useState(true);
  const [selectedMapIssue, setSelectedMapIssue] = useState<CivicIssue | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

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

  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace('#', '');
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

  const analytics = computeCivicAnalytics(issues);
  const resolvedShowcase = issues
    .filter((i) => i.status === 'Verified' || i.status === 'Resolved')
    .slice(0, 2);
  const faqs = language === 'hi' ? FAQS_HI : FAQS_EN;

  const platformCapabilities = [
    {
      icon: Camera,
      title: language === 'hi' ? 'EXIF व कैमरा साक्ष्य' : 'Photo & EXIF Capture',
      desc:
        language === 'hi'
          ? 'साइट से सीधे फ़ोटो लें और स्वचालित जियोटैग व पहले/बाद का प्रमाण संलग्न करें।'
          : 'Attach camera or gallery photos with EXIF GPS extraction and verified before/after proof.',
    },
    {
      icon: MapPin,
      title: language === 'hi' ? 'सटीक पिन व वार्ड टैगिंग' : 'Precision India Geotagging',
      desc:
        language === 'hi'
          ? 'राज्य, जिला, ULB, वार्ड और 6-अंकीय पिन कोड के साथ सटीक मानचित्र पिन चुनें।'
          : 'Pin exact streets with State/UT, District, Municipal Body, Ward, and 6-digit PIN lookup.',
    },
    {
      icon: Layers,
      title: language === 'hi' ? 'बहु-स्तरीय GIS मानचित्र' : 'Multi-View GIS Civic Map',
      desc:
        language === 'hi'
          ? 'स्ट्रीट, सैटलाइट, हाइब्रिड, टोपोग्राफी और हीटमैप लेयर्स के बीच तुरंत बदलें।'
          : 'Switch across Street, Light, Dark, Terrain, Satellite, and Hybrid layers with cluster heatmaps.',
    },
    {
      icon: Sparkles,
      title: language === 'hi' ? 'स्पष्ट Gemini AI सहायता' : 'Explainable AI Triage',
      desc:
        language === 'hi'
          ? 'श्रेणी, गंभीरता और संभावित डुप्लिकेट रिपोर्ट का पारदर्शी सुझाव — मानव नियंत्रण के साथ।'
          : 'Transparent category, priority, writing assist, and nearby duplicate detection with human review.',
    },
    {
      icon: ClipboardCheck,
      title: language === 'hi' ? 'पारदर्शी स्थिति समय-रेखा' : 'Immutable Audit Timeline',
      desc:
        language === 'hi'
          ? 'Submitted से Verified तक प्रत्येक विभागीय कार्रवाई का अपरिवर्तनीय IST रिकॉर्ड।'
          : 'Every status change from intake to citizen verification records actor, remarks, and IST timestamp.',
    },
    {
      icon: Building2,
      title: language === 'hi' ? 'अधिकारी फील्ड कार्यप्रवाह' : 'Field Officer Dispatch',
      desc:
        language === 'hi'
          ? 'निकटतम निरीक्षण रूट, ऑन-साइट चेक-इन और SLA निगरानी टूल्स।'
          : 'Nearest-neighbor field routing, on-site GPS check-ins, SLA escalations, and inspection checklists.',
    },
    {
      icon: Bell,
      title: language === 'hi' ? 'रियल-टाइम सूचनाएं' : 'Instant Progress Alerts',
      desc:
        language === 'hi'
          ? 'स्थिति परिवर्तन, अधिकारी टिप्पणी और सत्यापन अनुरोध पर तुरंत इन-ऐप सूचना।'
          : 'Real-time updates whenever an officer inspects, updates remarks, or completes a repair.',
    },
    {
      icon: Users,
      title: language === 'hi' ? 'सामुदायिक समर्थन' : 'Community Validation',
      desc:
        language === 'hi'
          ? 'नागरिक स्थानीय शिकायतों का समर्थन कर सकते हैं, फॉलो कर सकते हैं और सत्यापित कर सकते हैं।'
          : 'Residents upvote shared street hazards, follow repairs, rate resolutions, or appeal closures.',
    },
  ];

  const authorityRoles = [
    {
      role: language === 'hi' ? 'नागरिक (Citizens)' : 'Citizens',
      focus: language === 'hi' ? 'रिपोर्ट और सत्यापन' : 'Report, Track & Verify',
      desc:
        language === 'hi'
          ? '2 मिनट में समस्या दर्ज करें, प्रगति देखें और कार्य-पश्चात फ़ोटो की पुष्टि करें।'
          : 'Log street issues with photos and PIN, follow ward progress, and confirm repairs before closure.',
      to: '/report',
      cta: language === 'hi' ? 'शिकायत दर्ज करें' : 'File a Report',
    },
    {
      role: language === 'hi' ? 'फील्ड अधिकारी (Field Officers)' : 'Field Officers',
      focus: language === 'hi' ? 'ऑन-साइट निरीक्षण' : 'Mobile Dispatch & Check-In',
      desc:
        language === 'hi'
          ? 'दैनिक फील्ड स्टॉप रूट, GPS चेक-इन, स्थल जांच सूची और मरम्मत साक्ष्य अपलोड करें।'
          : 'View prioritized ward stops, log GPS check-ins, complete on-site checklists, and upload after-photos.',
      to: '/authority',
      cta: language === 'hi' ? 'अधिकारी कार्यक्षेत्र' : 'Open Field Ops',
    },
    {
      role: language === 'hi' ? 'विभाग प्रमुख (Department Heads)' : 'Department Heads',
      focus: language === 'hi' ? 'SLA व कार्यभार प्रबंधन' : 'SLA & Backlog Oversight',
      desc:
        language === 'hi'
          ? 'अतिदेय शिकायतों, एस्केलेशन, अपील और वार्ड-स्तरीय समाधान गति की निगरानी करें।'
          : 'Monitor overdue SLA queues, assign field teams, review citizen appeals, and prevent recurring defects.',
      to: '/authority/issues',
      cta: language === 'hi' ? 'कतार प्रबंधित करें' : 'Inspect Queues',
    },
    {
      role: language === 'hi' ? 'प्रशासक (Administrators)' : 'Administrators',
      focus: language === 'hi' ? 'शासन और विन्यास' : 'Governance & Platform Health',
      desc:
        language === 'hi'
          ? 'विभाग, भूमिकाएं, AI/ईमेल एकीकरण और SLA नीतियां सुरक्षित रूप से प्रबंधित करें।'
          : 'Manage municipal departments, officer permissions, SLA policies, audit logs, and integration health.',
      to: '/admin',
      cta: language === 'hi' ? 'प्रशासन कंसोल' : 'Admin Governance',
    },
  ];

  return (
    <div className="ct-aurora-bg min-h-screen text-[var(--ct-ink)]">
      <Navbar />
      <FirstVisitIntro />

      {/* Hero Section */}
      <section className="ct-hero-grid relative overflow-hidden border-b border-[var(--ct-border)]">
        <div className="ct-aurora-orb pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[var(--ct-glow-1)] blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-[var(--ct-glow-2)] blur-3xl" />
        {colorTheme === 'tricolour' && (
          <svg
            aria-hidden="true"
            viewBox="0 0 120 120"
            className="pointer-events-none absolute -right-10 top-6 h-48 w-48 text-[var(--ct-brand)] opacity-[0.07] dark:text-[var(--ct-accent)] dark:opacity-[0.09]"
            fill="none"
          >
            <circle cx="60" cy="60" r="52" stroke="currentColor" strokeWidth="2.5" />
            <circle cx="60" cy="60" r="9" stroke="currentColor" strokeWidth="2" />
            {Array.from({ length: 12 }).map((_, idx) => (
              <line
                key={idx}
                x1="60"
                y1="8"
                x2="60"
                y2="112"
                stroke="currentColor"
                strokeWidth="1.2"
                transform={`rotate(${idx * 15} 60 60)`}
              />
            ))}
          </svg>
        )}
        <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
          <div className="mb-6">
            <EmergencyNotice compact />
          </div>

          <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="ct-animate-slide-up flex min-w-0 flex-col justify-between lg:col-span-6">
              <div className="min-w-0">
                <span className="ct-glass inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-[var(--ct-accent)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  {t.heroEyebrow}
                </span>
                <h1 className="mt-4 text-balance font-display text-4xl font-bold leading-[1.08] tracking-tight text-[var(--ct-ink)] sm:text-5xl">
                  {t.heroHeadline}
                </h1>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--ct-muted)] sm:text-lg">
                  {t.heroSubtitle}
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    to="/report"
                    className="ct-btn-press ct-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold"
                  >
                    <span>{t.heroCtaPrimary}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/map"
                    className="ct-btn-press ct-btn-outline inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold"
                  >
                    <MapPin className="h-4 w-4 text-[var(--ct-accent)]" />
                    <span>{t.heroCtaSecondary}</span>
                  </Link>
                  <Link
                    to="/nearby"
                    className="ct-btn-press ct-btn-tertiary inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold"
                  >
                    <Compass className="h-4 w-4" />
                    <span>{t.navNearbyIssues}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <p className="mt-5 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                  {language === 'hi'
                    ? 'समर्थित उदाहरण शहर: दिल्ली NCR, मुंबई (BMC), बेंगलुरु (BBMP), पुणे (PMC), चेन्नई (GCC), हैदराबाद (GHMC) और भारत के सभी 28 राज्य व 8 केंद्र शासित प्रदेश।'
                    : 'Supports all 28 States & 8 UTs — Delhi NCR, Mumbai (BMC), Bengaluru (BBMP), Pune (PMC), Chennai (GCC), Hyderabad (GHMC), Jaipur, Lucknow, and local ULBs.'}
                </p>
              </div>

              <div className="mt-8 border-t border-slate-100 pt-4 dark:border-[var(--ct-border)]">
                <DataSourceNotice source={source} compact />
              </div>
            </div>

            <div className="ct-paper flex min-w-0 flex-col rounded-2xl p-2.5 lg:col-span-6">
              <CivicMap
                issues={issues}
                selectedIssueId={selectedMapIssue?.id}
                onSelectIssue={setSelectedMapIssue}
                heightClass="h-[380px] lg:h-full lg:min-h-[480px]"
              />
              {selectedMapIssue && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-4 py-3 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)]">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-xs text-[#64748B] dark:text-slate-400">
                      {selectedMapIssue.complaintNumber} · {selectedMapIssue.areaWard}
                      {selectedMapIssue.cityTown ? ` · ${selectedMapIssue.cityTown}` : ''}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      {selectedMapIssue.title}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <StatusBadge status={selectedMapIssue.status} />
                    <Link
                      to={`/issues/${selectedMapIssue.id}`}
                      className="inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--ct-accent)] hover:underline dark:text-[var(--ct-accent)]"
                    >
                      <span>{language === 'hi' ? 'विवरण देखें' : 'Open details'}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 4-column Real Data KPI Strip */}
          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label={
                source === 'firestore'
                  ? t.kpiTotalSubmitted
                  : language === 'hi'
                  ? 'उदाहरण शिकायतें'
                  : 'Recorded Issues'
              }
              value={loading ? '—' : formatIndianNumber(analytics.total)}
              sublabel={
                source === 'firestore'
                  ? language === 'hi'
                    ? 'लाइव Firestore रिकॉर्ड से'
                    : 'Computed directly from live database'
                  : language === 'hi'
                  ? 'प्रदर्शन डेटासेट से गणना'
                  : 'Computed from active demonstration records'
              }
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

      <InteractiveHowItWorks />

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-balance font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl dark:text-[#F1F5F9]">
            {t.howItWorksTitle}
          </h2>
          <p className="mt-2 text-base text-[#475569] dark:text-slate-400">{t.howItWorksSubtitle}</p>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              num: '01',
              step: language === 'hi' ? 'फ़ोटो और जियोटैग' : 'Photo & Geotag',
              desc:
                language === 'hi'
                  ? 'सीधे कैमरा या गैलरी से फ़ोटो लें, वॉइस डिक्टेशन या हिंदी/अंग्रेजी में समस्या लिखें।'
                  : 'Capture site photos with camera or gallery, dictate in Hindi or English, and verify exact GPS coordinates.',
            },
            {
              num: '02',
              step: language === 'hi' ? 'राज्य, ULB व पिन चयन' : 'State, ULB & PIN',
              desc:
                language === 'hi'
                  ? 'राज्य/केंद्र शासित प्रदेश, जिला, नगर निकाय, वार्ड और 6-अंकीय पिन कोड जोड़ें।'
                  : 'Assign State/UT, District, Municipal Corporation/Council, Ward, and 6-digit Indian PIN code.',
            },
            {
              num: '03',
              step: language === 'hi' ? 'विभागीय कार्रवाई' : 'Department Dispatch',
              desc:
                language === 'hi'
                  ? 'फील्ड अधिकारी ऑन-साइट चेक-इन, निरीक्षण नोट्स और कार्य प्रगति अपडेट करते हैं।'
                  : 'Field officers log inspections, on-site check-ins, and repair progress with immutable IST timestamps.',
            },
            {
              num: '04',
              step: language === 'hi' ? 'सत्यापन व रेटिंग' : 'Verify & Rate',
              desc:
                language === 'hi'
                  ? 'पहले और बाद की फ़ोटो देखकर कार्य सत्यापित करें, 1–5 स्टार दें या अपील दर्ज करें।'
                  : 'Compare before-and-after repair photos, rate resolution quality (1–5 stars), or file a formal appeal.',
            },
          ].map((item) => (
            <div
              key={item.num}
              className="rounded-xl border border-[var(--ct-border)] bg-white p-5 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]"
            >
              <span className="font-mono text-xs font-semibold text-[#10B981] dark:text-[var(--ct-accent)]">
                {item.num}
              </span>
              <h3 className="mt-2 font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                {item.step}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-slate-400">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Core Platform Capabilities */}
      <section
        id="features"
        className="border-t border-[var(--ct-border)] bg-white py-14 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl dark:text-[#F1F5F9]">
              {language === 'hi'
                ? 'पूर्ण-चक्र नागरिक रिपोर्टिंग क्षमताएं'
                : 'Built for End-to-End Civic Resolution'}
            </h2>
            <p className="mt-2 text-sm text-[#475569] dark:text-slate-400">
              {language === 'hi'
                ? 'नागरिकों, वार्ड टीमों और नगर निकायों के बीच स्पष्ट जवाबदेही और लाइव भू-स्थानिक समन्वय।'
                : 'Connected reporting, GIS spatial analysis, field check-ins, and transparent public verification.'}
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {platformCapabilities.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-5 dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)]"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-[var(--ct-accent)] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:text-[var(--ct-accent)]">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <h3 className="mt-3.5 font-display text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                    {feat.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#475569] dark:text-slate-400">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Issue Category Showcase */}
      <section className="border-y border-[var(--ct-border)] bg-[var(--ct-canvas)] py-14 dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl dark:text-[#F1F5F9]">
                {t.categoriesTitle}
              </h2>
              <p className="mt-2 text-sm text-[#475569] dark:text-slate-400">{t.categoriesSubtitle}</p>
            </div>
            <Link
              to="/map"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--ct-accent)] hover:text-[#10B981] dark:text-[var(--ct-accent)]"
            >
              <span>{language === 'hi' ? 'पूरा मानचित्र देखें' : 'View full India map'}</span>
              <ArrowRight className="h-4 w-4" />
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
                    className="group flex flex-col justify-between rounded-xl border border-[var(--ct-border)] bg-white p-5 transition-colors hover:border-[var(--color-selection-border)] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:hover:border-emerald-600"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-[var(--ct-canvas)] text-[var(--ct-accent)] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface-subtle)] dark:text-[var(--ct-accent)]">
                          <Icon className="h-4.5 w-4.5" />
                        </div>
                        <ArrowUpRight className="h-4 w-4 text-slate-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--ct-accent)] dark:group-hover:text-emerald-400" />
                      </div>
                      <h3 className="mt-3.5 font-display text-base font-semibold text-[#0F172A] group-hover:text-[var(--ct-accent)] dark:text-[#F1F5F9] dark:group-hover:text-emerald-400">
                        {translateCategoryName(cat.id, cat.name)}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#475569] dark:text-slate-400">
                        {translateCategoryDescription(cat.id, cat.description)}
                      </p>
                    </div>
                  </Link>
                );
              })}
          </div>
        </div>
      </section>

      {/* Transparency & Recent Verified Works */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          <div className="min-w-0 overflow-hidden rounded-xl border border-[var(--ct-border)] bg-white lg:col-span-5 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
            <img
              src="/src/assets/images/civic_city_aerial_1797565663237.jpg"
              alt="Clean urban boulevard with solar street lighting and pedestrian walkways"
              referrerPolicy="no-referrer"
              className="h-64 w-full object-cover lg:h-full"
            />
          </div>

          <div className="flex min-w-0 flex-col justify-between lg:col-span-7">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                <span>{t.transparencySectionTitle}</span>
              </div>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#0F172A] sm:text-3xl dark:text-[#F1F5F9]">
                {language === 'hi' ? 'सत्यापित जन कार्य परिणाम' : 'Verified public works outcomes'}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#475569] dark:text-slate-400">
                {t.transparencySectionSubtitle}
              </p>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {resolvedShowcase.map((item) => (
                  <Link
                    key={item.id}
                    to={`/issues/${item.id}`}
                    className="group min-w-0 rounded-xl border border-[var(--ct-border)] bg-white p-4 transition-colors hover:border-[var(--color-selection-border)] dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)] dark:hover:border-emerald-600"
                  >
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <p className="mb-1 text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                          {language === 'hi' ? 'पहले' : 'Before'}
                        </p>
                        <img
                          src={
                            item.beforeImageUrl ||
                            '/src/assets/images/road_repair_before_1797565661616.jpg'
                          }
                          alt={`Before repair for ${item.title}`}
                          referrerPolicy="no-referrer"
                          className="h-24 w-full rounded-lg object-cover"
                        />
                      </div>
                      <div>
                        <p className="mb-1 text-[11px] font-medium text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                          {language === 'hi' ? 'बाद में' : 'After'}
                        </p>
                        <img
                          src={
                            item.afterImageUrl ||
                            '/src/assets/images/road_repair_after_1797565659263.jpg'
                          }
                          alt={`After repair for ${item.title}`}
                          referrerPolicy="no-referrer"
                          className="h-24 w-full rounded-lg object-cover"
                        />
                      </div>
                    </div>
                    <p className="mt-3 font-mono text-[11px] text-[#64748B] dark:text-slate-400">
                      {item.complaintNumber} · {formatIstDate(item.updatedAt)}
                    </p>
                    <p className="mt-0.5 line-clamp-1 font-display text-sm font-semibold text-[#0F172A] group-hover:text-[var(--ct-accent)] dark:text-[#F1F5F9] dark:group-hover:text-emerald-400">
                      {item.title}
                    </p>
                  </Link>
                ))}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5 dark:border-[var(--ct-border)]">
              <div className="flex items-center gap-2 text-xs text-[#475569] dark:text-slate-400">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
                <span>
                  {language === 'hi'
                    ? 'प्रत्येक शिकायत में अपरिवर्तनीय स्थिति ऑडिट लॉग सुरक्षित रहता है।'
                    : 'Every closed ticket preserves an immutable IST status audit trail.'}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <Link
                  to="/help"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#475569] hover:text-[var(--ct-accent)] dark:text-slate-400 dark:hover:text-emerald-400"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>{t.navHelpCenter}</span>
                </Link>
                <Link
                  to="/analytics"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--ct-accent)] hover:text-[#10B981] dark:text-[var(--ct-accent)]"
                >
                  <span>
                    {language === 'hi' ? 'पारदर्शिता डैशबोर्ड' : 'Open Public Analytics'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Role-Based Authority & Civic Operations Section */}
      <section
        id="authorities"
        className="scroll-mt-20 border-t border-[var(--ct-border)] bg-white py-14 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
              {language === 'hi' ? 'भूमिका-आधारित कार्यप्रवाह' : 'Role-Adapted Civic Workflows'}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#0F172A] sm:text-3xl dark:text-[#F1F5F9]">
              {language === 'hi'
                ? 'नागरिकों, फील्ड टीमों और नगर विभागों के लिए एकीकृत मंच'
                : 'Dedicated workspaces for citizens, field crews, and municipal leaders'}
            </h2>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {authorityRoles.map((item) => (
              <div
                key={item.role}
                className="flex flex-col justify-between rounded-xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-5 dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)]"
              >
                <div>
                  <p className="font-mono text-xs font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">
                    {item.role}
                  </p>
                  <h3 className="mt-1.5 font-display text-base font-semibold text-[#0F172A] dark:text-slate-100">
                    {item.focus}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#475569] dark:text-slate-400">
                    {item.desc}
                  </p>
                </div>
                <Link
                  to={item.to}
                  className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[var(--ct-accent)] hover:underline dark:text-[var(--ct-accent)]"
                >
                  <span>{item.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* DPDP Stewardship Banner */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex items-start gap-3 rounded-xl border border-[var(--color-selection-border)]/80 bg-white px-5 py-4 text-xs text-[#475569] dark:border-[var(--color-selection-border)]/70 dark:bg-[var(--ct-surface)] dark:text-slate-400">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ct-accent)] dark:text-[var(--ct-accent)]" />
          <div>
            <p className="font-semibold text-[var(--ct-accent)] dark:text-[var(--ct-accent)]">{t.dpdpNoticeTitle}</p>
            <p className="mt-1 leading-relaxed">{t.dpdpNoticeBody}</p>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="border-t border-[var(--ct-border)] bg-white py-14 dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl font-bold text-[#0F172A] sm:text-3xl dark:text-[#F1F5F9]">
            {t.faqTitle}
          </h2>
          <div className="mt-6 divide-y divide-slate-200 border-y border-slate-200 dark:divide-[var(--ct-border)] dark:border-[var(--ct-border)]">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q} className="py-4">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left text-base font-semibold text-[#0F172A] transition-colors hover:text-[var(--ct-accent)] dark:text-[#F1F5F9] dark:hover:text-emerald-400"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#64748B] transition-transform dark:text-slate-400 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 text-sm leading-relaxed text-[#475569] dark:text-slate-400">
                      {faq.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final Conversion CTA Band */}
      <section className="border-t border-[var(--ct-border)] bg-[var(--ct-brand)] py-12 text-white dark:border-[var(--ct-border)] dark:bg-[#0F3D21]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {language === 'hi'
                ? 'एक समय में एक रिपोर्ट — अपने शहर को बेहतर बनाएं।'
                : 'Make your city better, one report at a time.'}
            </h2>
            <p className="mt-1.5 text-sm text-emerald-100">
              {language === 'hi'
                ? 'अपने मोहल्ले की समस्या दर्ज करें या लाइव GIS मानचित्र पर चल रहे कार्य देखें।'
                : 'Log a street hazard with geotagged proof or explore live municipal repairs near you.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              to="/report"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-[var(--ct-accent)] transition-colors hover:bg-[var(--color-selection-background)]"
            >
              <span>{t.heroCtaPrimary}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/map"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-emerald-400/50 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800/40"
            >
              <span>{t.heroCtaSecondary}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--ct-border)] bg-[var(--ct-canvas)] py-10 dark:border-[var(--ct-border)] dark:bg-[var(--ct-canvas)]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <div className="flex items-center gap-2.5">
              <CivicTrackMark />
              <span className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                CivicTrack {t.brandCountry}
              </span>
              <span className="text-xs text-[#64748B] dark:text-slate-400">· {t.tagline}</span>
            </div>
            <p className="mt-1.5 text-xs text-[#64748B] dark:text-slate-400">
              Support:{' '}
              <a href="mailto:support@civictrack.in" className="underline hover:text-[var(--ct-accent)] dark:hover:text-emerald-400">
                support@civictrack.in
              </a>
            </p>
          </div>
          <nav className="flex flex-wrap items-center gap-5 text-xs font-medium text-[#475569] dark:text-slate-400">
            <Link to="/map" className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9]">
              {t.navExploreIssues}
            </Link>
            <Link to="/nearby" className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9]">
              {t.navNearbyIssues}
            </Link>
            <Link to="/analytics" className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9]">
              {t.navPublicDashboard}
            </Link>
            <Link to="/report" className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9]">
              {t.navReportIssue}
            </Link>
            <Link to="/help" className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9]">
              {t.navHelpCenter}
            </Link>
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
            >
              Terms of Service
            </button>
          </nav>
          <p className="text-xs text-[#64748B] dark:text-slate-400">© 2026 {t.footerCopyright}</p>
        </div>
      </footer>

      {/* Privacy Policy / Terms of Service Modal */}
      {legalModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={legalModal === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[var(--ct-border)] bg-white p-6 shadow-xl dark:border-[var(--ct-border)] dark:bg-[var(--ct-surface)]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-[var(--ct-border)]">
              <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-slate-100">
                {legalModal === 'privacy'
                  ? 'CivicTrack India — DPDP Privacy Policy'
                  : 'CivicTrack India — Terms of Service'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-[var(--ct-surface-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {legalModal === 'privacy' ? (
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
                <p>
                  CivicTrack India adheres to India&apos;s Digital Personal Data Protection (DPDP)
                  principles. We collect only the minimum details needed to route and verify local
                  civic issues.
                </p>
                <p>
                  <strong>Public vs. Private Data:</strong> Your email, +91 contact number, and private
                  house number are isolated inside restricted private user records and stripped from
                  public maps, RSS/GeoJSON exports, and transparency dashboards. Public map points
                  are rounded to ward/street level (~11m).
                </p>
                <p>
                  For data deletion or correction requests, contact{' '}
                  <a href="mailto:support@civictrack.in" className="font-semibold text-[var(--ct-accent)] underline dark:text-[var(--ct-accent)]">
                    support@civictrack.in
                  </a>
                  .
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
                <p>
                  By submitting civic reports through CivicTrack India, you confirm that photographs,
                  ward details, and descriptions reflect genuine public infrastructure issues and do
                  not include unlawful harassment or fabricated emergencies.
                </p>
                <p>
                  <strong>Emergency Disclaimer:</strong> CivicTrack is not an emergency dispatch
                  channel. For life-threatening hazards, fires, exposed high-voltage lines, or crime,
                  dial <strong>112</strong> immediately.
                </p>
                <p>
                  Gemini AI suggestions are advisory; human citizens and municipal staff retain full
                  responsibility for verifying accuracy and closing complaints.
                </p>
              </div>
            )}
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="rounded-lg bg-[var(--ct-brand)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--ct-brand-strong)] dark:bg-[var(--ct-brand)]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
