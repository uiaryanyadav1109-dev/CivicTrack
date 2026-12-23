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
  HelpCircle,
  Layers,
  MapPin,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { Navbar, CivicTrackMark } from '../components/Navbar';
import { FirstVisitIntro } from '../components/onboarding/FirstVisitIntro';
import { EmergencyNotice } from '../components/EmergencyNotice';
import { StatCard } from '../components/StatCard';
import { DataSourceNotice } from '../components/StatusAndPriority';
import { useLanguage } from '../context/LanguageContext';
import { fetchCategories, fetchIssuesWithSource } from '../services/civicService';
import { computeCivicAnalytics, DEFAULT_CATEGORIES } from '../utils/civicLogic';
import { formatIndianNumber, formatIstDate } from '../utils/indiaFormat';
import type { CivicIssue, IssueCategory } from '../types/civic';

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
  const { language, t, translateCategoryName } = useLanguage();
  const location = useLocation();
  const [issues, setIssues] = useState<CivicIssue[]>([]);
  const [categories, setCategories] = useState<IssueCategory[]>(DEFAULT_CATEGORIES);
  const [source, setSource] = useState<'firestore' | 'demonstration'>('demonstration');
  const [loading, setLoading] = useState(true);
  const [activeRoleIdx, setActiveRoleIdx] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([fetchIssuesWithSource(), fetchCategories()]).then(([res, cats]) => {
      if (!active) return;
      setIssues(res.issues);
      setSource(res.source);
      setCategories(cats);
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
      featured: true,
      title: language === 'hi' ? 'EXIF व कैमरा साक्ष्य' : 'Photo & EXIF Capture',
      desc:
        language === 'hi'
          ? 'साइट से सीधे फ़ोटो लें और स्वचालित जियोटैग व पहले/बाद का प्रमाण संलग्न करें।'
          : 'Attach camera or gallery photos with EXIF GPS extraction and verified before/after proof.',
    },
    {
      icon: MapPin,
      featured: true,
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
          ? 'स्ट्रीट, सैटलाइट, हाइब्रिड और हीटमैप लेयर्स के बीच तुरंत बदलें।'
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

  const lifecycleStages = [
    {
      code: '01',
      label: language === 'hi' ? 'दर्ज (Submitted)' : 'Submitted',
      detail:
        language === 'hi'
          ? 'अद्वितीय CT-ID, जियोटैग और पहले की फ़ोटो के साथ पंजीकरण।'
          : 'Logged with unique CT-ID, ward metadata, and photo evidence.',
    },
    {
      code: '02',
      label: language === 'hi' ? 'सौंपा गया (Assigned)' : 'Assigned',
      detail:
        language === 'hi'
          ? 'सत्यापित नगर विभाग और संबंधित अधिकारी को आवंटन।'
          : 'Routed to the verified municipal department and officer.',
    },
    {
      code: '03',
      label: language === 'hi' ? 'निरीक्षण (In Progress)' : 'Field Inspection',
      detail:
        language === 'hi'
          ? 'ऑन-साइट GPS चेक-इन, जांच सूची और SLA समय-सीमा ट्रैकिंग।'
          : 'On-site GPS check-in, checklist review, and SLA tracking.',
    },
    {
      code: '04',
      label: language === 'hi' ? 'समाधान (Resolved)' : 'Resolved',
      detail:
        language === 'hi'
          ? 'कार्य-पश्चात फ़ोटो प्रमाण और अधिकारी टिप्पणी अपलोड।'
          : 'After-repair photographic proof and officer remarks attached.',
    },
    {
      code: '05',
      label: language === 'hi' ? 'सत्यापित (Verified)' : 'Citizen Verified',
      detail:
        language === 'hi'
          ? 'नागरिक द्वारा अंतिम पुष्टि, 1–5 स्टार रेटिंग या पुनः खोलने का विकल्प।'
          : 'Citizen confirms closure, rates quality, or reopens via appeal.',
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
      highlights:
        language === 'hi'
          ? ['ड्राफ्ट ऑटो-सेव व ऑफलाइन सहायता', 'प्रत्येक चरण पर IST टाइमलाइन', 'समाधान से असंतुष्ट होने पर अपील']
          : ['Private draft autosave & offline support', 'Full IST timeline per ticket', '1–5 star verification or formal appeal'],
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
      highlights:
        language === 'hi'
          ? ['निकटतम निरीक्षण रूट योजना', 'ऑन-साइट GPS चेक-इन सत्यापन', 'मरम्मत के बाद का फ़ोटो प्रमाण']
          : ['Nearest-neighbor inspection routing', 'On-site GPS check-in validation', 'Before/after repair evidence upload'],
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
      highlights:
        language === 'hi'
          ? ['स्वचालित SLA एस्केलेशन निगरानी', 'अधिकारी कार्यभार संतुलन', 'PDF / CSV / Excel विभाग रिपोर्ट']
          : ['Automated SLA escalation oversight', 'Officer workload distribution', 'PDF / CSV / Excel department exports'],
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
      highlights:
        language === 'hi'
          ? ['सत्यापित निकाय व भूमिका नियंत्रण', 'कॉन्फ़िगर करने योग्य SLA नीतियां', 'अपरिवर्तनीय सिस्टम ऑडिट लॉग']
          : ['Verified organization & role governance', 'Configurable SLA policy versioning', 'Immutable security & system audit logs'],
      to: '/admin',
      cta: language === 'hi' ? 'प्रशासन कंसोल' : 'Admin Governance',
    },
  ];

  const activeRole = authorityRoles[activeRoleIdx] ?? authorityRoles[0];

  return (
    <div className="ct-editorial-ambient min-h-screen text-[var(--ct-ink)]">
      <Navbar />
      <FirstVisitIntro />

      {/* Hero Section — Clean, Editorial, Typography-First */}
      <section className="relative overflow-hidden border-b border-[var(--ct-border)]">
        {/* Subtle organic gradient motion (reduced-motion safe, zero symbols) */}
        <div
          aria-hidden="true"
          className="ct-ambient-orb-a pointer-events-none absolute -right-32 -top-32 h-[420px] w-[420px] rounded-full bg-[var(--ct-glow-1)] blur-3xl"
        />
        <div
          aria-hidden="true"
          className="ct-ambient-orb-b pointer-events-none absolute -bottom-32 -left-24 h-[380px] w-[380px] rounded-full bg-[var(--ct-glow-2)] blur-3xl"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-16">
          <div className="mb-8">
            <EmergencyNotice compact />
          </div>

          <div className="grid grid-cols-1 items-end gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Editorial Headline & Primary Actions */}
            <div className="ct-animate-slide-up min-w-0 lg:col-span-8">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ct-accent)]">
                {t.heroEyebrow}
              </p>
              <h1 className="mt-4 max-w-3xl text-balance font-display text-4xl font-bold leading-[1.06] tracking-tight text-[var(--ct-ink)] sm:text-5xl lg:text-[3.5rem]">
                {t.heroHeadline}
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-[var(--ct-muted)] sm:text-lg">
                {t.heroSubtitle}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/report"
                  className="ct-btn-press ct-btn-primary inline-flex min-h-[46px] items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold"
                >
                  <span>{t.heroCtaPrimary}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/map"
                  className="ct-btn-press ct-btn-outline inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold"
                >
                  <MapPin className="h-4 w-4 text-[var(--ct-accent)]" />
                  <span>{t.heroCtaSecondary}</span>
                </Link>
                <Link
                  to="/nearby"
                  className="ct-btn-press ct-btn-tertiary inline-flex min-h-[46px] items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold"
                >
                  <Compass className="h-4 w-4" />
                  <span>{t.navNearbyIssues}</span>
                </Link>
              </div>

              <p className="mt-7 max-w-2xl text-xs leading-relaxed text-[var(--ct-muted)]">
                {language === 'hi'
                  ? 'भारत के सभी 28 राज्यों और 8 केंद्र शासित प्रदेशों में स्थानीय नगर निकायों के लिए निर्मित।'
                  : 'Designed for civic transparency across all 28 States and 8 Union Territories of India.'}
              </p>
            </div>

            {/* Asymmetric Minimal Platform Snapshot */}
            <div className="min-w-0 lg:col-span-4">
              <div className="rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-surface)]/85 p-6 shadow-[var(--shadow-card)] backdrop-blur-xs">
                <div className="flex items-center justify-between border-b border-[var(--ct-border)] pb-3">
                  <span className="text-xs font-semibold tracking-wide text-[var(--ct-ink)]">
                    {language === 'hi' ? 'लाइव पोर्टल स्थिति' : 'Platform Overview'}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--ct-muted)]">IST (UTC+5:30)</span>
                </div>

                <dl className="mt-4 space-y-3.5">
                  <div className="flex items-baseline justify-between">
                    <dt className="text-xs text-[var(--ct-muted)]">{t.kpiTotalSubmitted}</dt>
                    <dd className="font-display text-xl font-bold text-[var(--ct-ink)]">
                      {loading ? '—' : formatIndianNumber(analytics.total)}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <dt className="text-xs text-[var(--ct-muted)]">{t.kpiResolved}</dt>
                    <dd className="font-display text-xl font-bold text-[var(--ct-success)]">
                      {loading ? '—' : formatIndianNumber(analytics.resolved)}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <dt className="text-xs text-[var(--ct-muted)]">{t.kpiAvgResponse}</dt>
                    <dd className="font-display text-xl font-bold text-[var(--ct-ink)]">
                      {loading
                        ? '—'
                        : analytics.avgResolutionHours > 0
                        ? `${analytics.avgResolutionHours} hrs`
                        : '—'}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 border-t border-[var(--ct-border)] pt-3.5">
                  <DataSourceNotice source={source} compact />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works — Split Editorial Progression */}
      <section id="how-it-works" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ct-accent)]">
              {language === 'hi' ? 'कार्यप्रणाली' : 'Workflow'}
            </p>
            <h2 className="mt-2 text-balance font-display text-2xl font-bold tracking-tight text-[var(--ct-ink)] sm:text-3xl">
              {t.howItWorksTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--ct-muted)]">
              {t.howItWorksSubtitle}
            </p>
          </div>

          <div className="divide-y divide-[var(--ct-border)] border-y border-[var(--ct-border)] lg:col-span-8">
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
                className="grid grid-cols-1 gap-2 py-5 sm:grid-cols-12 sm:items-baseline sm:gap-6"
              >
                <span className="font-mono text-xs font-semibold text-[var(--ct-accent)] sm:col-span-2">
                  STEP {item.num}
                </span>
                <h3 className="font-display text-base font-semibold text-[var(--ct-ink)] sm:col-span-4">
                  {item.step}
                </h3>
                <p className="text-sm leading-relaxed text-[var(--ct-muted)] sm:col-span-6">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Platform Features — Asymmetric Bento Grid */}
      <section
        id="features"
        className="border-t border-[var(--ct-border)] bg-[var(--ct-surface)] py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ct-accent)]">
                {language === 'hi' ? 'मुख्य क्षमताएं' : 'Capabilities'}
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[var(--ct-ink)] sm:text-3xl">
                {language === 'hi'
                  ? 'पूर्ण-चक्र नागरिक रिपोर्टिंग क्षमताएं'
                  : 'Built for End-to-End Civic Resolution'}
              </h2>
            </div>
            <Link
              to="/report"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ct-accent)] hover:underline"
            >
              <span>{t.heroCtaPrimary}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-12">
            {platformCapabilities.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className={`rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-6 transition-shadow hover:shadow-[var(--shadow-card)] ${
                    feat.featured ? 'md:col-span-6' : 'md:col-span-4'
                  }`}
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--ct-border)] bg-[var(--ct-surface)] text-[var(--ct-accent)]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-[var(--ct-ink)]">
                    {feat.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--ct-muted)]">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Complaint Tracking Lifecycle Explanation */}
      <section className="border-t border-[var(--ct-border)] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ct-accent)]">
              {language === 'hi' ? 'शिकायत ट्रैकिंग' : 'Complaint Lifecycle'}
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[var(--ct-ink)] sm:text-3xl">
              {language === 'hi'
                ? 'पंजीकरण से नागरिक सत्यापन तक हर चरण स्पष्ट'
                : 'Every status transition is recorded and auditable'}
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {lifecycleStages.map((stage) => (
              <div
                key={stage.code}
                className="flex flex-col justify-between rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] p-5"
              >
                <div>
                  <span className="font-mono text-xs font-semibold text-[var(--ct-muted)]">
                    {stage.code}
                  </span>
                  <h3 className="mt-2 font-display text-sm font-semibold text-[var(--ct-ink)]">
                    {stage.label}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--ct-muted)]">
                    {stage.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Authority Workflow Explanation — Interactive Role Switcher */}
      <section
        id="authorities"
        className="scroll-mt-20 border-t border-[var(--ct-border)] bg-[var(--ct-surface)] py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ct-accent)]">
                {language === 'hi' ? 'भूमिका-आधारित कार्यप्रवाह' : 'Role-Adapted Workspaces'}
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[var(--ct-ink)] sm:text-3xl">
                {language === 'hi'
                  ? 'नागरिकों, फील्ड टीमों और नगर विभागों के लिए एकीकृत मंच'
                  : 'Purpose-built interfaces for every civic stakeholder'}
              </h2>

              <div className="mt-6 flex flex-col gap-2" role="tablist" aria-label="Platform roles">
                {authorityRoles.map((item, idx) => {
                  const selected = idx === activeRoleIdx;
                  return (
                    <button
                      key={item.role}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveRoleIdx(idx)}
                      className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors ${
                        selected
                          ? 'border-[var(--color-selection-border)] bg-[var(--color-selection-background)] text-[var(--color-selection-text)]'
                          : 'border-[var(--ct-border)] bg-[var(--ct-canvas)] text-[var(--ct-muted)] hover:text-[var(--ct-ink)]'
                      }`}
                    >
                      <span>{item.role}</span>
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-7" role="tabpanel">
              <div className="flex h-full flex-col justify-between rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-7 sm:p-8">
                <div>
                  <span className="font-mono text-xs font-semibold text-[var(--ct-accent)]">
                    {activeRole.role}
                  </span>
                  <h3 className="mt-2 font-display text-2xl font-bold text-[var(--ct-ink)]">
                    {activeRole.focus}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--ct-muted)]">
                    {activeRole.desc}
                  </p>
                  <ul className="mt-6 space-y-2.5 border-t border-[var(--ct-border)] pt-5">
                    {activeRole.highlights.map((point) => (
                      <li
                        key={point}
                        className="flex items-center gap-2.5 text-sm text-[var(--ct-ink)]"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--ct-success)]" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8">
                  <Link
                    to={activeRole.to}
                    className="ct-btn-press ct-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
                  >
                    <span>{activeRole.cta}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Transparency, Real KPIs, Verified Works & Categories */}
      <section className="border-t border-[var(--ct-border)] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ct-accent)]">
                {t.transparencySectionTitle}
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[var(--ct-ink)] sm:text-3xl">
                {language === 'hi' ? 'सत्यापित जन कार्य परिणाम' : 'Verified public works outcomes'}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ct-muted)]">
                {t.transparencySectionSubtitle}
              </p>
            </div>
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ct-accent)] hover:underline"
            >
              <span>
                {language === 'hi' ? 'पारदर्शिता डैशबोर्ड' : 'Open Public Analytics'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* 4-column Real Data KPI Strip */}
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

          {/* Verified Before/After Works */}
          {resolvedShowcase.length > 0 && (
            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2">
              {resolvedShowcase.map((item) => (
                <Link
                  key={item.id}
                  to={`/issues/${item.id}`}
                  className="group min-w-0 rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-surface)] p-5 transition-colors hover:border-[var(--color-selection-border)]"
                >
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="mb-1.5 text-[11px] font-medium text-[var(--ct-muted)]">
                        {language === 'hi' ? 'पहले' : 'Before'}
                      </p>
                      <img
                        src={
                          item.beforeImageUrl ||
                          '/src/assets/images/road_repair_before_1797565661616.jpg'
                        }
                        alt={`Before repair for ${item.title}`}
                        referrerPolicy="no-referrer"
                        className="h-32 w-full rounded-xl object-cover"
                      />
                    </div>
                    <div>
                      <p className="mb-1.5 text-[11px] font-medium text-[var(--ct-accent)]">
                        {language === 'hi' ? 'बाद में' : 'After'}
                      </p>
                      <img
                        src={
                          item.afterImageUrl ||
                          '/src/assets/images/road_repair_after_1797565659263.jpg'
                        }
                        alt={`After repair for ${item.title}`}
                        referrerPolicy="no-referrer"
                        className="h-32 w-full rounded-xl object-cover"
                      />
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] text-[var(--ct-muted)]">
                        {item.complaintNumber} · {formatIstDate(item.updatedAt)}
                      </p>
                      <p className="mt-0.5 truncate font-display text-sm font-semibold text-[var(--ct-ink)] group-hover:text-[var(--ct-accent)]">
                        {item.title}
                      </p>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--ct-muted)] group-hover:text-[var(--ct-accent)]" />
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Civic Categories Quick Index */}
          <div className="mt-10 rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-surface)] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-[var(--ct-ink)]">
                  {t.categoriesTitle}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--ct-muted)]">{t.categoriesSubtitle}</p>
              </div>
              <Link
                to="/map"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ct-accent)] hover:underline"
              >
                <span>{language === 'hi' ? 'मानचित्र पर देखें' : 'Explore on Map'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {categories
                .filter((c) => c.isActive)
                .map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/map?category=${encodeURIComponent(cat.id)}`}
                    className="rounded-lg border border-[var(--ct-border)] bg-[var(--ct-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--ct-ink)] transition-colors hover:border-[var(--color-selection-border)] hover:text-[var(--ct-accent)]"
                  >
                    {translateCategoryName(cat.id, cat.name)}
                  </Link>
                ))}
            </div>
          </div>
        </div>
      </section>

      {/* Trust & Privacy Section (DPDP) */}
      <section className="border-t border-[var(--ct-border)] bg-[var(--ct-surface)] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 rounded-2xl border border-[var(--ct-border)] bg-[var(--ct-canvas)] p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="flex items-start gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] text-[var(--ct-success)]">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[var(--ct-ink)]">
                  {t.dpdpNoticeTitle}
                </h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--ct-muted)]">
                  {t.dpdpNoticeBody}
                </p>
              </div>
            </div>
            <Link
              to="/help"
              className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[var(--ct-accent)] hover:underline"
            >
              <HelpCircle className="h-4 w-4" />
              <span>{t.navHelpCenter}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="border-t border-[var(--ct-border)] py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-2xl font-bold text-[var(--ct-ink)] sm:text-3xl">
            {t.faqTitle}
          </h2>
          <div className="mt-6 divide-y divide-[var(--ct-border)] border-y border-[var(--ct-border)]">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q} className="py-4">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 text-left text-base font-semibold text-[var(--ct-ink)] transition-colors hover:text-[var(--ct-accent)]"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[var(--ct-muted)] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 text-sm leading-relaxed text-[var(--ct-muted)]">
                      {faq.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final Editorial Call to Action */}
      <section className="border-t border-[var(--ct-border)] bg-[var(--ct-surface)] py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div
            className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-[var(--ct-border)] p-8 sm:flex-row sm:items-center sm:p-10"
            style={{ background: 'var(--ct-gradient-soft)' }}
          >
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--ct-ink)] sm:text-3xl">
                {language === 'hi'
                  ? 'एक समय में एक रिपोर्ट — अपने शहर को बेहतर बनाएं।'
                  : 'Make your city better, one report at a time.'}
              </h2>
              <p className="mt-2 text-sm text-[var(--ct-muted)]">
                {language === 'hi'
                  ? 'अपने मोहल्ले की समस्या दर्ज करें या लाइव GIS मानचित्र पर चल रहे कार्य देखें।'
                  : 'Log a street hazard with geotagged proof or explore live municipal repairs near you.'}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <Link
                to="/report"
                className="ct-btn-press ct-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                <span>{t.heroCtaPrimary}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/map"
                className="ct-btn-press ct-btn-outline inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                <span>{t.heroCtaSecondary}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--ct-border)] bg-[var(--ct-canvas)] py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <div className="flex items-center gap-2.5">
              <CivicTrackMark />
              <span className="font-display text-base font-bold text-[var(--ct-ink)]">
                CivicTrack {t.brandCountry}
              </span>
              <span className="text-xs text-[var(--ct-muted)]">· {t.tagline}</span>
            </div>
            <p className="mt-1.5 text-xs text-[var(--ct-muted)]">
              Support:{' '}
              <a href="mailto:support@civictrack.in" className="underline hover:text-[var(--ct-accent)]">
                support@civictrack.in
              </a>
            </p>
          </div>
          <nav className="flex flex-wrap items-center gap-5 text-xs font-medium text-[var(--ct-muted)]">
            <Link to="/map" className="hover:text-[var(--ct-ink)]">
              {t.navExploreIssues}
            </Link>
            <Link to="/nearby" className="hover:text-[var(--ct-ink)]">
              {t.navNearbyIssues}
            </Link>
            <Link to="/analytics" className="hover:text-[var(--ct-ink)]">
              {t.navPublicDashboard}
            </Link>
            <Link to="/report" className="hover:text-[var(--ct-ink)]">
              {t.navReportIssue}
            </Link>
            <Link to="/help" className="hover:text-[var(--ct-ink)]">
              {t.navHelpCenter}
            </Link>
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="hover:text-[var(--ct-ink)]"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="hover:text-[var(--ct-ink)]"
            >
              Terms of Service
            </button>
          </nav>
          <p className="text-xs text-[var(--ct-muted)]">© 2026 {t.footerCopyright}</p>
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
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[var(--ct-border)] bg-[var(--ct-surface)] p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--ct-border)] pb-3">
              <h3 className="font-display text-lg font-bold text-[var(--ct-ink)]">
                {legalModal === 'privacy'
                  ? 'CivicTrack India — DPDP Privacy Policy'
                  : 'CivicTrack India — Terms of Service'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[var(--ct-muted)] hover:bg-[var(--ct-surface-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {legalModal === 'privacy' ? (
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-[var(--ct-muted)]">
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
                  <a href="mailto:support@civictrack.in" className="font-semibold text-[var(--ct-accent)] underline">
                    support@civictrack.in
                  </a>
                  .
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-[var(--ct-muted)]">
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
                className="ct-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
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
