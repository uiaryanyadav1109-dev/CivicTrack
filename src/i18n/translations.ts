export type SupportedLanguageCode = 'en' | 'hi' | 'bn';

export interface LanguageRegistryEntry {
  code: string;
  label: string;
  nativeLabel: string;
  enabled: boolean;
}

/**
 * Active languages: English, Hindi, and Bengali.
 * Regional schema is structured so additional Indian languages (Tamil, Telugu,
 * Marathi, Kannada, Gujarati, Malayalam, Punjabi, Odia) can be enabled incrementally.
 */
export const LANGUAGE_REGISTRY: LanguageRegistryEntry[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', enabled: true },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', enabled: true },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা', enabled: true },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', enabled: false },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', enabled: false },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी', enabled: false },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', enabled: false },
  { code: 'gu', label: 'Gujarati', nativeLabel: 'ગુજરાતી', enabled: false },
  { code: 'ml', label: 'Malayalam', nativeLabel: 'മലയാളം', enabled: false },
  { code: 'pa', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ', enabled: false },
  { code: 'or', label: 'Odia', nativeLabel: 'ଓଡ଼ିଆ', enabled: false },
];

export const CATEGORY_LABELS_BN: Record<string, { name: string; description: string }> = {
  'roads-potholes': {
    name: 'রাস্তার ক্ষতি ও গর্ত',
    description: 'রাস্তায় গর্ত, ভেঙে যাওয়া অংশ এবং অ্যাসফল্টের ক্ষতি।',
  },
  'garbage-sanitation': {
    name: 'আবর্জনা সংগ্রহ ও পরিচ্ছন্নতা',
    description: 'উপচে পড়া ডাস্টবিন, অনিয়মিত সংগ্রহ এবং খোলা জায়গায় আবর্জনা।',
  },
  streetlights: {
    name: 'রাস্তার আলো নষ্ট',
    description: 'অকার্যকর স্ট্রিটলাইট, টিমটিমে এলইডি এবং ক্ষতিগ্রস্ত খুঁটি।',
  },
  'drainage-waterlogging': {
    name: 'নর্দমা ও জলজমা',
    description: 'বন্ধ ড্রেন, বর্ষায় জলজমা এবং ভাঙা ম্যানহোল স্ল্যাব।',
  },
  'water-supply': {
    name: 'পানীয় জল সরবরাহ সমস্যা',
    description: 'অনিয়মিত জল সরবরাহ, কম চাপ এবং পাইপলাইন লিক।',
  },
  'public-toilets': {
    name: 'জনসাধারণের শৌচাগার',
    description: 'পাবলিক টয়লেটের পরিচ্ছন্নতা, জল বা রক্ষণাবেক্ষণের সমস্যা।',
  },
  'parks-open-spaces': {
    name: 'পার্ক ও খোলা জায়গা',
    description: 'পার্কের রক্ষণাবেক্ষণ, ভাঙা বেঞ্চ এবং সবুজ এলাকার সমস্যা।',
  },
  'footpaths-pedestrian': {
    name: 'ফুটপাত ও পথচারী পথ',
    description: 'ভাঙা ফুটপাত, হাঁটার পথে বাধা এবং জেব্রা ক্রসিং।',
  },
  'traffic-signals-signs': {
    name: 'ট্রাফিক সিগন্যাল ও সাইনবোর্ড',
    description: 'নষ্ট ট্রাফিক লাইট, ক্রসিং সিগন্যাল এবং অদৃশ্য সাইন।',
  },
  'public-infrastructure': {
    name: 'জনসাধারণের পরিকাঠামো ক্ষতি',
    description: 'খোলা ম্যানহোল, বাস স্টপের ক্ষতি এবং নাগরিক পরিকাঠামো মেরামত।',
  },
  'stray-animals': {
    name: 'পথকুকুর ও পশু সংক্রান্ত সমস্যা',
    description: 'পুরসভা পর্যায়ে টিকাকরণ, যত্ন বা জননিরাপত্তা সহায়তা।',
  },
  'other-civic': {
    name: 'অন্যান্য নাগরিক সমস্যা',
    description: 'নির্মাণ ধ্বংসাবশেষ বা অন্যান্য স্থানীয় পুর সমস্যা।',
  },
};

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

const BN_DICT: TranslationDictionary = {
  brandName: 'CivicTrack',
  brandCountry: 'ভারত',
  tagline: 'রিপোর্ট করুন। ট্র্যাক করুন। সমাধান পান।',
  navHome: 'হোম',
  navHowItWorks: 'কীভাবে কাজ করে',
  navExploreIssues: 'মানচিত্র দেখুন',
  navAuthorities: 'কর্তৃপক্ষ',
  navNearbyIssues: 'কাছাকাছি সমস্যা',
  navPublicDashboard: 'পাবলিক অ্যানালিটিক্স',
  navHelpCenter: 'সহায়তা কেন্দ্র',
  navAbout: 'আমাদের সম্পর্কে',
  navLogin: 'সাইন ইন',
  navRegister: 'নিবন্ধন',
  navDashboard: 'ড্যাশবোর্ড',
  navReportIssue: 'সমস্যা জানান',
  navMyReports: 'আমার অভিযোগ',
  navNotifications: 'বিজ্ঞপ্তি',
  navProfile: 'প্রোফাইল',
  navAuthorityOps: 'কর্তৃপক্ষ কার্যক্ষেত্র',
  navAdminGovernance: 'অ্যাডমিন কনসোল',
  navSignOut: 'সাইন আউট',

  heroEyebrow: 'CivicTrack ভারত · নাগরিক অভিযোগ ট্র্যাকিং পোর্টাল',
  heroHeadline: 'আপনার শহর। আপনার কণ্ঠ। বাস্তব পরিবর্তন।',
  heroSubtitle:
    'নাগরিক সমস্যা নথিভুক্ত করুন, প্রতিটি ধাপে বিভাগীয় অগ্রগতি ট্র্যাক করুন এবং সমগ্র ভারতে পরিচ্ছন্ন ও নিরাপদ পাড়া গড়ে তুলুন।',
  heroCtaPrimary: 'সমস্যা জানান',
  heroCtaSecondary: 'লাইভ মানচিত্র দেখুন',
  heroMapPreviewCaption: 'ভারতীয় শহর ও ওয়ার্ড জুড়ে বহু-স্তরীয় GIS মানচিত্র ট্র্যাকিং',

  trustPillarsTitle: 'ভারতীয় শহর, ওয়ার্ড ও পুরসভার জন্য নির্মিত',
  trustPillarsSubtitle:
    'স্বচ্ছ সময়সীমা সহ নাগরিক, ওয়ার্ড টিম এবং পুর দপ্তরকে সংযুক্ত করার সুশৃঙ্খল কর্মপ্রবাহ।',
  howItWorksTitle: 'CivicTrack কীভাবে কাজ করে',
  howItWorksSubtitle: 'রাস্তার স্তরের রিপোর্ট থেকে নাগরিক যাচাইকরণ পর্যন্ত চারটি স্বচ্ছ ধাপ।',
  categoriesTitle: '১২টি সমর্থিত নাগরিক সমস্যা বিভাগ',
  categoriesSubtitle:
    'পৌর নিগম, পৌরসভা ও নগর পঞ্চায়েতের উপযোগী — প্রতিটি বিভাগ স্পষ্ট দপ্তরের সাথে যুক্ত।',
  transparencySectionTitle: 'লাইভ মানচিত্র ও সমাধানের স্বচ্ছতা',
  transparencySectionSubtitle:
    'CivicTrack-এ নথিভুক্ত কাজের আগে ও পরের ছবি এবং ওয়ার্ড-স্তরের সমাধান অগ্রগতি দেখুন।',
  whyCivicTrackTitle: 'কেন CivicTrack ভারত',
  faqTitle: 'সচরাচর জিজ্ঞাসিত প্রশ্ন',

  dashboardTitleCitizen: 'নাগরিক কার্যক্ষেত্র',
  dashboardSubtitleCitizen:
    'আপনার জমা দেওয়া অভিযোগের অবস্থা, ওয়ার্ড আপডেট এবং ভারতের মানচিত্রে কাছাকাছি রিপোর্ট দেখুন।',
  kpiTotalSubmitted: 'মোট অভিযোগ',
  kpiActive: 'চলমান / প্রক্রিয়াধীন',
  kpiResolved: 'সমাধান ও যাচাইকৃত',
  kpiAvgResponse: 'গড় সমাধান সময়',

  mapPageTitle: 'ভারত নাগরিক সমস্যা মানচিত্র',
  mapPageSubtitle:
    'ভারতীয় রাজ্য, শহর ও পুর ওয়ার্ডের নাগরিক সমস্যা ক্লাস্টার ও হিটম্যাপ সহ দেখুন।',
  mapSearchPlaceholder: 'পিন কোড, এলাকা, শহর, ল্যান্ডমার্ক বা CT-ID খুঁজুন...',
  mapFilterState: 'রাজ্য / কেন্দ্রশাসিত অঞ্চল',
  mapFilterCategory: 'সমস্যার ধরন',
  mapFilterStatus: 'অবস্থা',
  mapFilterPriority: 'অগ্রাধিকার',
  mapViewMap: 'মানচিত্র ভিউ',
  mapViewList: 'তালিকা ভিউ',
  mapHeatmapToggle: 'ঘনত্ব হিট লেয়ার',

  analyticsPageTitle: 'ভারত পাবলিক ট্রান্সপারেন্সি ড্যাশবোর্ড',
  analyticsPageSubtitle:
    'রাজ্য, ওয়ার্ড, বিভাগ ও পৌর দপ্তর অনুযায়ী উন্মুক্ত জবাবদিহিতার পরিসংখ্যান।',
  analyticsHonestDisclaimer:
    'স্বচ্ছতা বিজ্ঞপ্তি: নিচের মেট্রিকগুলি শুধুমাত্র CivicTrack ডেটাবেসে জমা হওয়া অভিযোগের ভিত্তিতে গণনা করা হয়েছে।',

  reportPageTitle: 'নাগরিক সমস্যা নথিভুক্ত করুন',
  reportPageSubtitle:
    '৬-অঙ্কের পিন কোড, ওয়ার্ড বিবরণ এবং ছবি সহ জিওট্যাগ করা অভিযোগ জমা দিন।',
  reportStep1Title: 'বিভাগ ও উপ-বিভাগ নির্বাচন',
  reportStep2Title: 'ছবি ও জিওট্যাগ প্রমাণ',
  reportStep3Title: 'বিবরণ, ভয়েস ও AI সহায়তা',
  reportStep4Title: 'ভারতের অবস্থান ও পিন নির্বাচন',
  reportStep5Title: 'পর্যালোচনা ও জমা',

  dpdpNoticeTitle: 'গোপনীয়তা ও ডেটা সুরক্ষা (DPDP কাঠামো)',
  dpdpNoticeBody:
    'CivicTrack শুধুমাত্র সমস্যা সমাধানের জন্য প্রয়োজনীয় তথ্য সংগ্রহ করে। ব্যক্তিগত বাড়ির ঠিকানা ও মোবাইল নম্বর পাবলিক মানচিত্রে দেখানো হয় না।',
  footerCopyright: 'CivicTrack ভারত · রিপোর্ট করুন। ট্র্যাক করুন। সমাধান পান।',
};

export const TRANSLATIONS: Record<SupportedLanguageCode, TranslationDictionary> = {
  en: EN_DICT,
  hi: HI_DICT,
  bn: BN_DICT,
};
