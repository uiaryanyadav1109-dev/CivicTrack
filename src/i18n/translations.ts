export type SupportedLanguageCode = 'en' | 'hi';

export interface LanguageRegistryEntry {
  code: string;
  label: string;
  nativeLabel: string;
  enabled: boolean;
}

/**
 * Active languages: English and Hindi.
 * Regional schema is structured so additional Indian languages (Bengali, Tamil, Telugu,
 * Marathi, Kannada, Gujarati) can be enabled incrementally once verified translations are added.
 */
export const LANGUAGE_REGISTRY: LanguageRegistryEntry[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', enabled: true },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', enabled: true },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা', enabled: false },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', enabled: false },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', enabled: false },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी', enabled: false },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', enabled: false },
  { code: 'gu', label: 'Gujarati', nativeLabel: 'ગુજરાતી', enabled: false },
];

export const CATEGORY_LABELS_HI: Record<string, { name: string; description: string }> = {
  'roads-potholes': {
    name: 'सड़क क्षति और गड्ढे',
    description: 'सड़क पर गड्ढे, धंसी हुई सड़क, और टूटी डामर सतह।',
  },
  'garbage-sanitation': {
    name: 'कचरा संग्रहण और स्वच्छता',
    description: 'कचरे के डिब्बे ओवरफ्लो, अनियमित संग्रहण और खुले में कचरा।',
  },
  streetlights: {
    name: 'स्ट्रीटलाइट खराब होना',
    description: 'बंद स्ट्रीटलाइट, टिमटिमाते एलईडी बल्ब और क्षतिग्रस्त खंभे।',
  },
  'drainage-waterlogging': {
    name: 'जल निकासी और जलभराव',
    description: 'अवरुद्ध नालियां, बारिश में जलभराव और टूटे नाली स्लैब।',
  },
  'water-supply': {
    name: 'जल आपूर्ति की समस्याएं',
    description: 'अनिश्चित जलापूर्ति, कम दबाव और पाइपलाइन रिसाव।',
  },
  'public-toilets': {
    name: 'सार्वजनिक शौचालय और स्वच्छता',
    description: 'सार्वजनिक शौचालयों की सफाई, पानी या रखरखाव से जुड़े मुद्दे।',
  },
  'parks-open-spaces': {
    name: 'सार्वजनिक पार्क और खुले स्थान',
    description: 'पार्क रखरखाव, टूटी बेंच, और सार्वजनिक हरित क्षेत्रों की समस्याएं।',
  },
  'footpaths-pedestrian': {
    name: 'फुटपाथ और पैदल बुनियादी ढांचा',
    description: 'टूटे फुटपाथ ब्लॉक, पैदल मार्ग पर बाधाएं और ज़ेब्रा क्रॉसिंग।',
  },
  'traffic-signals-signs': {
    name: 'ट्रैफिक सिग्नल और सड़क संकेत',
    description: 'खराब ट्रैफिक लाइट, पैदल क्रॉसिंग सिग्नल और गायब सड़क संकेत।',
  },
  'public-infrastructure': {
    name: 'सार्वजनिक बुनियादी ढांचा क्षति',
    description: 'खुले मैनहोल, बस शेल्टर क्षति और सार्वजनिक सुविधाओं की मरम्मत।',
  },
  'stray-animals': {
    name: 'आवारा पशु संबंधित नागरिक समस्याएं',
    description: 'नगर निकाय स्तर पर पशु देखभाल, टीकाकरण या सार्वजनिक सुरक्षा सहायता।',
  },
  'other-civic': {
    name: 'अन्य नागरिक समस्याएं',
    description: 'निर्माण मलबा या अन्य स्थानीय शहरी नागरिक मुद्दे।',
  },
};

export interface TranslationDictionary {
  brandName: string;
  brandCountry: string;
  tagline: string;
  navHome: string;
  navHowItWorks: string;
  navExploreIssues: string;
  navAuthorities: string;
  navNearbyIssues: string;
  navPublicDashboard: string;
  navHelpCenter: string;
  navAbout: string;
  navLogin: string;
  navRegister: string;
  navDashboard: string;
  navReportIssue: string;
  navMyReports: string;
  navNotifications: string;
  navProfile: string;
  navAuthorityOps: string;
  navAdminGovernance: string;
  navSignOut: string;

  heroEyebrow: string;
  heroHeadline: string;
  heroSubtitle: string;
  heroCtaPrimary: string;
  heroCtaSecondary: string;
  heroMapPreviewCaption: string;

  trustPillarsTitle: string;
  trustPillarsSubtitle: string;
  howItWorksTitle: string;
  howItWorksSubtitle: string;
  categoriesTitle: string;
  categoriesSubtitle: string;
  transparencySectionTitle: string;
  transparencySectionSubtitle: string;
  whyCivicTrackTitle: string;
  faqTitle: string;

  dashboardTitleCitizen: string;
  dashboardSubtitleCitizen: string;
  kpiTotalSubmitted: string;
  kpiActive: string;
  kpiResolved: string;
  kpiAvgResponse: string;

  mapPageTitle: string;
  mapPageSubtitle: string;
  mapSearchPlaceholder: string;
  mapFilterState: string;
  mapFilterCategory: string;
  mapFilterStatus: string;
  mapFilterPriority: string;
  mapViewMap: string;
  mapViewList: string;
  mapHeatmapToggle: string;

  analyticsPageTitle: string;
  analyticsPageSubtitle: string;
  analyticsHonestDisclaimer: string;

  reportPageTitle: string;
  reportPageSubtitle: string;
  reportStep1Title: string;
  reportStep2Title: string;
  reportStep3Title: string;
  reportStep4Title: string;
  reportStep5Title: string;

  dpdpNoticeTitle: string;
  dpdpNoticeBody: string;
  footerCopyright: string;
}

const EN_DICT: TranslationDictionary = {
  brandName: 'CivicTrack',
  brandCountry: 'India',
  tagline: 'Report. Track. Resolve.',
  navHome: 'Home',
  navHowItWorks: 'How It Works',
  navExploreIssues: 'Explore Map',
  navAuthorities: 'Authorities',
  navNearbyIssues: 'Nearby Issues',
  navPublicDashboard: 'Transparency',
  navHelpCenter: 'Help Center',
  navAbout: 'About',
  navLogin: 'Sign In',
  navRegister: 'Register',
  navDashboard: 'Dashboard',
  navReportIssue: 'Report an Issue',
  navMyReports: 'My Reports',
  navNotifications: 'Notifications',
  navProfile: 'Profile',
  navAuthorityOps: 'Authority Workspace',
  navAdminGovernance: 'Admin Console',
  navSignOut: 'Sign Out',

  heroEyebrow: 'CivicTrack India · Public Issue Tracking Portal',
  heroHeadline: 'Your City. Your Voice. Real Change.',
  heroSubtitle:
    'Report civic problems, track their progress and help build cleaner, safer and better-connected communities across India.',
  heroCtaPrimary: 'Report an Issue',
  heroCtaSecondary: 'Explore Civic Map',
  heroMapPreviewCaption: 'Multi-layer CARTO, Satellite & Hybrid GIS tracking across Indian cities and wards',

  trustPillarsTitle: 'Built for Indian cities, wards, and local governance',
  trustPillarsSubtitle:
    'Structured workflows connecting residents, ward teams, and municipal departments with transparent timelines.',
  howItWorksTitle: 'How CivicTrack Works',
  howItWorksSubtitle: 'Four transparent steps from street-level issue report to citizen verification.',
  categoriesTitle: '12 Supported Civic Issue Categories',
  categoriesSubtitle:
    'Tailored for Indian municipal corporations, councils, and nagar panchayats — each mapped to clear departmental ownership.',
  transparencySectionTitle: 'Live Map & Resolution Transparency',
  transparencySectionSubtitle:
    'Inspect verified before-and-after street repairs and ward-level resolution trends recorded inside CivicTrack.',
  whyCivicTrackTitle: 'Why CivicTrack India',
  faqTitle: 'Frequently Asked Questions',

  dashboardTitleCitizen: 'Citizen Workspace',
  dashboardSubtitleCitizen:
    'Track your reported issues, follow ward updates, and review nearby reports on the India map.',
  kpiTotalSubmitted: 'Total Complaints',
  kpiActive: 'Active / In Progress',
  kpiResolved: 'Resolved & Verified',
  kpiAvgResponse: 'Median Resolution',

  mapPageTitle: 'India Civic Issue Map',
  mapPageSubtitle:
    'Explore reported civic issues across Indian states, cities, and municipal wards with cluster and hotspot layers.',
  mapSearchPlaceholder: 'Search PIN code, locality, city, landmark, or CT-ID...',
  mapFilterState: 'State / UT',
  mapFilterCategory: 'Issue Category',
  mapFilterStatus: 'Status',
  mapFilterPriority: 'Priority',
  mapViewMap: 'Map View',
  mapViewList: 'List View',
  mapHeatmapToggle: 'Density Heat Layer',

  analyticsPageTitle: 'India Public Transparency Dashboard',
  analyticsPageSubtitle:
    'Open accountability metrics across Indian states, municipal wards, categories, and departments.',
  analyticsHonestDisclaimer:
    'Public Transparency Notice: Figures shown below are computed exclusively from reports stored in CivicTrack records and linked municipal workflows. They do not represent nationwide Indian government statistics.',

  reportPageTitle: 'Report a Civic Issue',
  reportPageSubtitle:
    'Submit a geotagged civic report with 6-digit PIN code, ward details, and supporting photographs.',
  reportStep1Title: 'Select Category & Subcategory',
  reportStep2Title: 'Photographs & Geotag Evidence',
  reportStep3Title: 'Details, Voice & AI Assist',
  reportStep4Title: 'Select India Location & Pin',
  reportStep5Title: 'Review & Submit',

  dpdpNoticeTitle: 'Privacy & Data Stewardship (DPDP Framework)',
  dpdpNoticeBody:
    'CivicTrack collects only essential issue details and optional contact info for complaint resolution. Citizen addresses and phone numbers are never shown publicly on maps or transparency dashboards.',
  footerCopyright: 'CivicTrack India · Report. Track. Resolve.',
};

const HI_DICT: TranslationDictionary = {
  brandName: 'CivicTrack',
  brandCountry: 'भारत',
  tagline: 'रिपोर्ट करें। ट्रैक करें। समाधान पाएं।',
  navHome: 'होम',
  navHowItWorks: 'कैसे काम करता है',
  navExploreIssues: 'लाइव मैप',
  navAuthorities: 'अधिकारी',
  navNearbyIssues: 'आसपास के मुद्दे',
  navPublicDashboard: 'पारदर्शिता',
  navHelpCenter: 'सहायता केंद्र',
  navAbout: 'परिचय',
  navLogin: 'लॉगिन',
  navRegister: 'पंजीकरण',
  navDashboard: 'डैशबोर्ड',
  navReportIssue: 'समस्या दर्ज करें',
  navMyReports: 'मेरी शिकायतें',
  navNotifications: 'सूचनाएं',
  navProfile: 'प्रोफ़ाइल',
  navAuthorityOps: 'अधिकारी कार्यक्षेत्र',
  navAdminGovernance: 'प्रशासन कंसोल',
  navSignOut: 'साइन आउट',

  heroEyebrow: 'CivicTrack भारत · नागरिक समस्या ट्रैकिंग पोर्टल',
  heroHeadline: 'आपका शहर। आपकी आवाज़। वास्तविक बदलाव।',
  heroSubtitle:
    'नागरिक समस्याओं की रिपोर्ट करें, विभागीय कार्रवाई को हर चरण पर ट्रैक करें और पूरे भारत में स्वच्छ, सुरक्षित व बेहतर समुदाय बनाने में सहयोग करें।',
  heroCtaPrimary: 'समस्या दर्ज करें',
  heroCtaSecondary: 'लाइव मैप देखें',
  heroMapPreviewCaption: 'भारतीय शहरों और वार्डों में बहु-स्तरीय GIS मानचित्र ट्रैकिंग',

  trustPillarsTitle: 'भारतीय शहरों, वार्डों और स्थानीय निकायों के लिए निर्मित',
  trustPillarsSubtitle:
    'पारदर्शी समय-सीमा के साथ नागरिकों, वार्ड टीमों और नगर विभागों को जोड़ने वाली सुव्यवस्थित कार्यप्रणाली।',
  howItWorksTitle: 'CivicTrack कैसे काम करता है',
  howItWorksSubtitle: 'सड़क स्तर की रिपोर्ट से लेकर नागरिक सत्यापन तक चार पारदर्शी चरण।',
  categoriesTitle: '12 समर्थित नागरिक समस्या श्रेणियां',
  categoriesSubtitle:
    'नगर निगम, नगर परिषद और नगर पंचायत के अनुरूप — प्रत्येक श्रेणी स्पष्ट विभागीय जिम्मेदारी से जुड़ी है।',
  transparencySectionTitle: 'लाइव मैप और समाधान पारदर्शिता',
  transparencySectionSubtitle:
    'CivicTrack में दर्ज कार्य-पूर्व और कार्य-पश्चात फ़ोटो तथा वार्ड-स्तरीय समाधान प्रगति देखें।',
  whyCivicTrackTitle: 'CivicTrack भारत क्यों चुनें',
  faqTitle: 'अक्सर पूछे जाने वाले प्रश्न',

  dashboardTitleCitizen: 'नागरिक कार्यक्षेत्र',
  dashboardSubtitleCitizen:
    'अपनी दर्ज शिकायतों की स्थिति ट्रैक करें, वार्ड अपडेट देखें और भारत मानचित्र पर आसपास की रिपोर्ट देखें।',
  kpiTotalSubmitted: 'कुल शिकायतें',
  kpiActive: 'सक्रिय / प्रगति पर',
  kpiResolved: 'समाधान एवं सत्यापित',
  kpiAvgResponse: 'औसत समाधान समय',

  mapPageTitle: 'भारत नागरिक समस्या मानचित्र',
  mapPageSubtitle:
    'भारतीय राज्यों, शहरों और नगर वार्डों में दर्ज नागरिक समस्याओं को क्लस्टर और हीटमैप के साथ देखें।',
  mapSearchPlaceholder: 'पिन कोड, मोहल्ला, शहर, लैंडमार्क या CT-ID खोजें...',
  mapFilterState: 'राज्य / केंद्र शासित प्रदेश',
  mapFilterCategory: 'समस्या श्रेणी',
  mapFilterStatus: 'स्थिति',
  mapFilterPriority: 'प्राथमिकता',
  mapViewMap: 'मानचित्र दृश्य',
  mapViewList: 'सूची दृश्य',
  mapHeatmapToggle: 'घनत्व हीट लेयर',

  analyticsPageTitle: 'भारत सार्वजनिक पारदर्शिता डैशबोर्ड',
  analyticsPageSubtitle:
    'राज्यों, वार्डों, श्रेणियों और नगर विभागों के अनुसार खुले जवाबदेही आंकड़े।',
  analyticsHonestDisclaimer:
    'पारदर्शिता सूचना: नीचे दिए गए आंकड़े केवल CivicTrack डेटाबेस में दर्ज शिकायतों पर आधारित हैं। ये पूरे देश के आधिकारिक सरकारी आंकड़ों का प्रतिनिधित्व नहीं करते।',

  reportPageTitle: 'नागरिक समस्या दर्ज करें',
  reportPageSubtitle:
    '6-अंकीय पिन कोड, वार्ड विवरण और सहायक फ़ोटो के साथ जियोटैग की गई शिकायत दर्ज करें।',
  reportStep1Title: 'श्रेणी और उप-श्रेणी चुनें',
  reportStep2Title: 'फ़ोटो और जियोटैग प्रमाण',
  reportStep3Title: 'विवरण, वॉइस और AI सहायता',
  reportStep4Title: 'भारत का स्थान और पिन चुनें',
  reportStep5Title: 'समीक्षा करें और सबमिट करें',

  dpdpNoticeTitle: 'गोपनीयता एवं डेटा सुरक्षा (DPDP रूपरेखा)',
  dpdpNoticeBody:
    'CivicTrack शिकायत समाधान के लिए केवल आवश्यक विवरण एकत्र करता है। नागरिक का घर का पता और मोबाइल नंबर सार्वजनिक मानचित्र या डैशबोर्ड पर कभी प्रदर्शित नहीं किए जाते।',
  footerCopyright: 'CivicTrack भारत · रिपोर्ट करें। ट्रैक करें। समाधान पाएं।',
};

export const TRANSLATIONS: Record<SupportedLanguageCode, TranslationDictionary> = {
  en: EN_DICT,
  hi: HI_DICT,
};
