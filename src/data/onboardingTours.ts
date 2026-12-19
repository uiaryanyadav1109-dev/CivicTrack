export type OnboardingTourId =
  | 'visitor'
  | 'citizen'
  | 'authority'
  | 'field_officer'
  | 'department_head'
  | 'admin';

export interface TourCheckpoint {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface TourStep {
  id: string;
  title: string;
  description: string;
  route?: string;
  targetSelector?: string;
  placement?: 'top' | 'bottom' | 'left' | 'right' | 'center';
  ctaLabel?: string;
  checkpoint?: TourCheckpoint;
}

export const WALKTHROUGH_UI_LABELS: Record<
  'en' | 'hi' | 'bn',
  {
    step: string;
    of: string;
    next: string;
    previous: string;
    skip: string;
    pause: string;
    resume: string;
    pausedBanner: string;
    finish: string;
    close: string;
    completedTitle: string;
    completedSubtitle: string;
    replay: string;
    done: string;
    checkpointTitle: string;
    correct: string;
    reviewHint: string;
  }
> = {
  en: {
    step: 'Step',
    of: 'of',
    next: 'Next',
    previous: 'Previous',
    skip: 'Skip Tour',
    pause: 'Pause',
    resume: 'Resume Tour',
    pausedBanner: 'Guided tour paused',
    finish: 'Finish',
    close: 'Close',
    completedTitle: 'Walkthrough Completed!',
    completedSubtitle: 'You are ready to use this workspace. You can replay any tour from Settings or Help.',
    replay: 'Replay Tour',
    done: 'Done',
    checkpointTitle: 'Quick Knowledge Check (Optional)',
    correct: 'Correct!',
    reviewHint: 'Not quite — review the explanation below.',
  },
  hi: {
    step: 'चरण',
    of: 'में से',
    next: 'अगला',
    previous: 'पिछला',
    skip: 'टूर छोड़ें',
    pause: 'रोकें',
    resume: 'टूर जारी रखें',
    pausedBanner: 'गाइडेड टूर रुका हुआ है',
    finish: 'समाप्त करें',
    close: 'बंद करें',
    completedTitle: 'वॉकथ्रू पूरा हुआ!',
    completedSubtitle: 'अब आप इस कार्यक्षेत्र का उपयोग करने के लिए तैयार हैं। आप सेटिंग्स या सहायता से इसे फिर से चला सकते हैं।',
    replay: 'टूर फिर से चलाएं',
    done: 'पूर्ण',
    checkpointTitle: 'त्वरित जांच (वैकल्पिक)',
    correct: 'सही उत्तर!',
    reviewHint: 'नीचे दिया गया स्पष्टीकरण देखें।',
  },
  bn: {
    step: 'ধাপ',
    of: 'এর',
    next: 'পরবর্তী',
    previous: 'পূর্ববর্তী',
    skip: 'ট্যুর এড়িয়ে যান',
    pause: 'বিরতি',
    resume: 'ট্যুর পুনরায় শুরু করুন',
    pausedBanner: 'গাইডেড ট্যুর বিরতিতে আছে',
    finish: 'শেষ করুন',
    close: 'বন্ধ করুন',
    completedTitle: 'ওয়াকথ্রু সম্পন্ন হয়েছে!',
    completedSubtitle: 'আপনি এই ওয়ার্কস্পেস ব্যবহারের জন্য প্রস্তুত। সেটিংস বা সহায়তা থেকে আবার চালাতে পারেন।',
    replay: 'ট্যুর পুনরায় চালান',
    done: 'সম্পন্ন',
    checkpointTitle: 'দ্রুত যাচাই (ঐচ্ছিক)',
    correct: 'সঠিক!',
    reviewHint: 'নিচের ব্যাখ্যাটি দেখুন।',
  },
};

export interface OnboardingTourDefinition {
  id: OnboardingTourId;
  title: string;
  subtitle: string;
  roleLabel: string;
  steps: TourStep[];
}

export const ONBOARDING_TOURS: Record<OnboardingTourId, OnboardingTourDefinition> = {
  visitor: {
    id: 'visitor',
    title: 'Welcome to CivicTrack India',
    subtitle: 'Report. Track. Resolve. — A quick tour of how public civic reporting works.',
    roleLabel: 'First-Time Visitor',
    steps: [
      {
        id: 'visitor-overview',
        title: 'What is CivicTrack India?',
        description:
          'CivicTrack India helps citizens report local civic issues, follow progress transparently, and collaborate with participating municipal authorities. Routing depends on verified authority and jurisdiction data.',
        route: '/',
        placement: 'center',
      },
      {
        id: 'visitor-how-it-works',
        title: '7-Stage Transparent Lifecycle',
        description:
          'From citizen submission and quality checks to verified authority routing, field inspection, progress logging, and citizen confirmation or appeal.',
        route: '/',
        targetSelector: '#how-it-works',
        placement: 'bottom',
      },
      {
        id: 'visitor-categories',
        title: 'Civic Issue Categories',
        description:
          'Explore standardized Indian municipal categories including roads & potholes, drainage, sanitation, streetlights, water supply, and public spaces.',
        route: '/',
        targetSelector: '#categories',
        placement: 'top',
      },
      {
        id: 'visitor-map',
        title: 'Public Map & Transparency',
        description:
          'View active civic complaints and resolution progress on the public map. Personal contact details and exact residential addresses are never exposed.',
        route: '/',
        targetSelector: '#authorities',
        placement: 'top',
      },
      {
        id: 'visitor-start',
        title: 'Ready to Get Started?',
        description:
          'Create a verified Citizen account to report issues, or sign in to access your assigned workspace.',
        route: '/',
        placement: 'center',
        ctaLabel: 'Create Citizen Account',
      },
    ],
  },
  citizen: {
    id: 'citizen',
    title: 'Citizen Guided Walkthrough',
    subtitle: 'Learn how to report issues, track progress, verify repairs, and manage preferences.',
    roleLabel: 'Citizen',
    steps: [
      {
        id: 'citizen-dashboard',
        title: '1. Your Citizen Dashboard',
        description:
          'Track your submitted complaints, pending items, in-progress repairs, resolved issues, saved drafts, and recent notifications in one place.',
        route: '/dashboard',
        placement: 'center',
      },
      {
        id: 'citizen-report',
        title: '2. Report a Civic Issue',
        description:
          'Use the 5-step wizard to pick a category, attach photos (avoid personal faces/IDs), add a voice or typed description, and pin the issue location via GPS or map.',
        route: '/report',
        placement: 'center',
        ctaLabel: 'Open Report Wizard',
      },
      {
        id: 'citizen-track',
        title: '3. Track Complaints & Timeline',
        description:
          'Every submitted report receives a unique CT-YYYY-XXXXXX reference ID with full status history, assigned authority details (where available), and official updates.',
        route: '/my-reports',
        placement: 'center',
        checkpoint: {
          question: 'Who can access your private email, phone number, and home address?',
          options: [
            'Everyone on the public map',
            'Only your account and authorized governance workflows',
            'Any visitor browsing /transparency',
          ],
          correctIndex: 1,
          explanation:
            'CivicTrack isolates personal PII in private Firestore subdocuments and strips it from public maps and transparency analytics.',
        },
      },
      {
        id: 'citizen-confirm',
        title: '4. Confirm or Dispute Resolution',
        description:
          'When an authority marks an issue Resolved with after-repair photos, inspect the evidence on the issue details page to confirm closure, reopen, or file an appeal.',
        route: '/my-reports',
        placement: 'center',
      },
      {
        id: 'citizen-map',
        title: '5. Explore the Interactive Map',
        description:
          'Switch between Street, Light, Dark, Terrain, Satellite, and Hybrid basemaps, filter by category or status, and view nearby civic issues.',
        route: '/map',
        placement: 'center',
      },
      {
        id: 'citizen-notifications',
        title: '6. Notifications & Updates',
        description:
          'Receive in-app alerts for submission confirmations, status changes, resolution evidence, and mandatory account security notices.',
        route: '/notifications',
        placement: 'center',
      },
      {
        id: 'citizen-settings',
        title: '7. Profile, Theme & Language Settings',
        description:
          'Customize your profile photo, 5 application themes, English/Hindi/Bengali language, accessibility options, and privacy controls.',
        route: '/settings',
        placement: 'center',
        ctaLabel: 'Report Your First Issue',
      },
    ],
  },
  authority: {
    id: 'authority',
    title: 'Authority Officer Walkthrough',
    subtitle: 'Manage incoming complaints, verified routing, field assignments, SLAs, and analytics.',
    roleLabel: 'Authority Officer',
    steps: [
      {
        id: 'auth-overview',
        title: '1. Authority Operations Overview',
        description:
          'Monitor open, unassigned, overdue, and escalated complaints scoped strictly to your verified organization and department.',
        route: '/authority',
        placement: 'center',
      },
      {
        id: 'auth-inbox',
        title: '2. Complaint Review & Queue',
        description:
          'Review incoming reports, accept valid complaints, or reject invalid/duplicate submissions with documented official reasons.',
        route: '/authority/issues',
        placement: 'center',
      },
      {
        id: 'auth-assign',
        title: '3. Field Officer Assignment & Routing',
        description:
          'Assign complaints to eligible field officers in your department, set inspection deadlines, and track acknowledgment.',
        route: '/authority/issues',
        placement: 'center',
      },
      {
        id: 'auth-ai',
        title: '4. Advisory AI Insights & Moderation',
        description:
          'Review explainable recurring hotspot trends and advisory priority recommendations. Human officers always retain final decision authority.',
        route: '/authority/ai-insights',
        placement: 'center',
        checkpoint: {
          question: 'Can Gemini AI automatically close or reject a civic complaint?',
          options: [
            'Yes, when confidence is high',
            'No — AI is strictly advisory and human officers retain final decision authority',
          ],
          correctIndex: 1,
          explanation:
            'All AI recommendations in CivicTrack are advisory only and require authorized human review.',
        },
      },
      {
        id: 'auth-settings',
        title: '5. Queue Preferences & Notifications',
        description:
          'Configure default queue sorting, SLA warning alerts, and department notification preferences in Settings.',
        route: '/settings/preferences',
        placement: 'center',
      },
    ],
  },
  field_officer: {
    id: 'field_officer',
    title: 'Field Officer Mobile-First Guide',
    subtitle: 'View assigned stops, record site inspections, and upload before-and-after evidence.',
    roleLabel: 'Field Officer',
    steps: [
      {
        id: 'field-tasks',
        title: '1. Your Assigned Field Queue',
        description:
          'View complaints assigned to you, prioritized by severity and inspection deadline, formatted for quick outdoor mobile review.',
        route: '/authority',
        placement: 'center',
      },
      {
        id: 'field-map',
        title: '2. Field Map & Route Stops',
        description:
          'Use the interactive map and route directions to navigate to reported ward locations and verify coordinates.',
        route: '/authority/issues',
        placement: 'center',
      },
      {
        id: 'field-evidence',
        title: '3. Inspection Notes & Evidence Upload',
        description:
          'Record site inspection findings, upload before-and-after repair photographs (EXIF-stripped), and submit completion for supervisor & citizen review.',
        route: '/authority/issues',
        placement: 'center',
      },
      {
        id: 'field-prefs',
        title: '4. Field & Low-Data Preferences',
        description:
          'Enable route auto-directions and low-data evidence previews under Workspace Preferences.',
        route: '/settings/preferences',
        placement: 'center',
      },
    ],
  },
  department_head: {
    id: 'department_head',
    title: 'Department Head Walkthrough',
    subtitle: 'Supervise department workload, officer assignments, escalations, and SLA reports.',
    roleLabel: 'Department Head',
    steps: [
      {
        id: 'dept-overview',
        title: '1. Department Supervision Overview',
        description:
          'Track overall department resolution rate, active workload across field officers, and overdue SLA items within your authorized scope.',
        route: '/authority',
        placement: 'center',
      },
      {
        id: 'dept-workload',
        title: '2. Workload & Escalation Management',
        description:
          'Rebalance officer assignments, review escalated complaints, and monitor citizen appeals for your department.',
        route: '/authority/issues',
        placement: 'center',
      },
      {
        id: 'dept-analytics',
        title: '3. Department Performance & Exports',
        description:
          'Inspect trend charts and export authorized department reports in CSV format.',
        route: '/authority/ai-insights',
        placement: 'center',
      },
    ],
  },
  admin: {
    id: 'admin',
    title: 'Platform Administrator Walkthrough',
    subtitle: 'Govern verified organizations, role assignments, routing rules, and audit logs.',
    roleLabel: 'Platform Administrator',
    steps: [
      {
        id: 'admin-overview',
        title: '1. Platform Governance Overview',
        description:
          'Monitor platform-wide KPIs, verified municipal organizations, active departments, and system health.',
        route: '/admin',
        placement: 'center',
      },
      {
        id: 'admin-orgs',
        title: '2. Organization & Authority Verification',
        description:
          'Review authority onboarding applications, verify municipal organizations, and approve department/jurisdiction boundaries.',
        route: '/admin',
        placement: 'center',
      },
      {
        id: 'admin-audit',
        title: '3. Audit Logs & Routing Governance',
        description:
          'Inspect immutable audit trails, configure PIN/category routing rules, and monitor abuse/moderation queues.',
        route: '/admin/analytics',
        placement: 'center',
      },
      {
        id: 'admin-services',
        title: '4. Connected Services & Security',
        description:
          'Verify live server integrations (Firebase, Gemini AI, Geniffy, MapTiler, Email) without exposing credentials.',
        route: '/settings/connected',
        placement: 'center',
      },
    ],
  },
};

export const STATUS_HELP_DEFINITIONS: Array<{
  term: string;
  description: string;
}> = [
  {
    term: 'Complaint Reference ID',
    description:
      'A unique tracking identifier (e.g., CT-2026-000142) issued once your report is committed to Firestore.',
  },
  {
    term: 'Submitted',
    description:
      'Your report has been received and validated. It is queued for routing or initial authority review.',
  },
  {
    term: 'Awaiting Authority Routing',
    description:
      'Your report was submitted, but no verified municipal authority/jurisdiction rule matched automatically yet.',
  },
  {
    term: 'Under Review / Accepted',
    description:
      'An authorized officer is reviewing the evidence and preparing field assignment.',
  },
  {
    term: 'In Progress',
    description:
      'An assigned field team has started inspection or repair work on the reported issue.',
  },
  {
    term: 'Awaiting Citizen Confirmation',
    description:
      'Resolution evidence has been uploaded and is ready for you to confirm, reopen, or appeal.',
  },
  {
    term: 'Verified / Closed',
    description:
      'Resolution has been confirmed by the citizen or closed per the configured municipal closure policy.',
  },
];

export interface HelpArticle {
  id: string;
  category:
    | 'Getting Started'
    | 'Creating an Account'
    | 'Reporting Issues'
    | 'Tracking Complaints'
    | 'Using Maps'
    | 'Understanding Complaint Status'
    | 'Authority Operations'
    | 'Field Officer Guide'
    | 'Reports and Analytics'
    | 'Privacy and Security'
    | 'Account Management';
  roleScope: 'all' | 'citizen' | 'authority' | 'field_officer' | 'admin';
  title: string;
  summary: string;
  steps: string[];
  route?: string;
}

export const HELP_ARTICLES: HelpArticle[] = [
  {
    id: 'getting-started-overview',
    category: 'Getting Started',
    roleScope: 'all',
    title: 'How CivicTrack India Works (Report. Track. Resolve.)',
    summary:
      'Understand the end-to-end civic complaint lifecycle from submission to verified resolution.',
    steps: [
      'Citizens submit geo-tagged reports with photos and location details.',
      'Reports route automatically where verified organization and PIN/category jurisdiction rules exist.',
      'Authorized officers review, assign field officers, and record inspection & repair evidence.',
      'Citizens review before-and-after evidence to confirm closure or submit an appeal.',
    ],
    route: '/',
  },
  {
    id: 'account-roles-guide',
    category: 'Creating an Account',
    roleScope: 'all',
    title: 'Account Types & Role-Based Onboarding',
    summary:
      'Learn the difference between Citizen self-registration and verified Authority/Officer onboarding.',
    steps: [
      'Citizens can self-register via email/password or Google Sign-In on /register.',
      'Authority Officers submit an organization onboarding request for administrator verification.',
      'Field Officers and Department Heads join via verified organization invitations.',
      'Platform Administrators are provisioned strictly through secure administrative governance.',
    ],
    route: '/register',
  },
  {
    id: 'reporting-best-practices',
    category: 'Reporting Issues',
    roleScope: 'citizen',
    title: 'Submitting High-Quality Civic Reports',
    summary:
      'Tips for capturing clear evidence photos, protecting personal privacy, and setting accurate locations.',
    steps: [
      'Choose the closest civic category and subcategory in Step 1 of /report.',
      'Upload up to 5 clear photos; avoid including faces, license plates, or personal documents.',
      'Use voice dictation or AI writing assist (advisory) to describe location landmarks clearly.',
      'Confirm your State/UT, District, Ward, 6-digit PIN, and map marker before submitting.',
    ],
    route: '/report',
  },
  {
    id: 'tracking-verification-guide',
    category: 'Tracking Complaints',
    roleScope: 'citizen',
    title: 'Tracking Reference IDs & Confirming Repairs',
    summary:
      'Use your CT-YYYY-XXXXXX ID to follow timeline updates, inspect resolution photos, or reopen.',
    steps: [
      'Open My Reports (/my-reports) to view all submitted complaints and local offline drafts.',
      'Click any complaint to view its full status timeline, official remarks, and evidence.',
      'When status reaches Resolved / Awaiting Citizen Confirmation, inspect after-repair photos and rate or reopen.',
    ],
    route: '/my-reports',
  },
  {
    id: 'maps-and-styles',
    category: 'Using Maps',
    roleScope: 'all',
    title: 'Using Interactive Maps, Filters & Basemap Styles',
    summary:
      'Switch basemap styles, filter markers, and configure default map zoom in Settings.',
    steps: [
      'Open Explore Map (/map) to browse public civic issues by category, status, or search area.',
      'Switch between Street, Light, Dark, Terrain, Satellite, and Hybrid styles.',
      'Set your preferred default map style and zoom level under Settings -> Location & Maps.',
    ],
    route: '/map',
  },
  {
    id: 'status-meanings',
    category: 'Understanding Complaint Status',
    roleScope: 'all',
    title: 'What Each Complaint Status Means',
    summary:
      'Clear definitions for Submitted, Awaiting Authority Routing, In Progress, and Verified.',
    steps: STATUS_HELP_DEFINITIONS.map((s) => `${s.term}: ${s.description}`),
  },
  {
    id: 'authority-operations-guide',
    category: 'Authority Operations',
    roleScope: 'authority',
    title: 'Managing Department Queues, Assignments & SLAs',
    summary:
      'How authority officers review, assign, escalate, and resolve department complaints.',
    steps: [
      'Open Authority Dashboard (/authority) to see pending, unassigned, and overdue issues.',
      'Use Issue Management (/authority/issues) to accept, assign to a field officer, or document rejections.',
      'Monitor SLA deadlines and escalations within your verified department scope.',
    ],
    route: '/authority',
  },
  {
    id: 'field-officer-guide',
    category: 'Field Officer Guide',
    roleScope: 'field_officer',
    title: 'Field Inspections & Before/After Evidence Uploads',
    summary:
      'Mobile-friendly workflow for field personnel visiting reported sites.',
    steps: [
      'Open your assigned tasks from the Authority workspace and review stop coordinates.',
      'Record site inspection notes and upload clear before-and-after repair photos.',
      'Submit completion evidence for supervisor and citizen confirmation.',
    ],
    route: '/authority/issues',
  },
  {
    id: 'reports-analytics-guide',
    category: 'Reports and Analytics',
    roleScope: 'all',
    title: 'Public Transparency & Printable Receipts',
    summary:
      'Access aggregated civic metrics on /transparency and download PDF/CSV reports.',
    steps: [
      'Visit /transparency for privacy-safe, aggregated municipal KPIs and trend charts.',
      'Download printable PDF complaint receipts directly from any complaint details page.',
      'Export your personal complaint history as JSON or formula-safe CSV under Settings -> Data & Privacy.',
    ],
    route: '/transparency',
  },
  {
    id: 'privacy-security-guide',
    category: 'Privacy and Security',
    roleScope: 'all',
    title: 'DPDP Privacy Safeguards & Session Security',
    summary:
      'How CivicTrack isolates personal data, strips image EXIF metadata, and secures sessions.',
    steps: [
      'Personal email, phone, and address are isolated in private Firestore subdocuments.',
      'Uploaded photos have EXIF metadata stripped on the server before storage.',
      'Manage active sessions, password changes, and privacy visibility under Settings -> Security & Privacy.',
    ],
    route: '/settings/security',
  },
  {
    id: 'account-lifecycle-guide',
    category: 'Account Management',
    roleScope: 'all',
    title: 'Deactivation vs. Permanent Account Deletion',
    summary:
      'Understand temporary account deactivation and auditable deletion with municipal record retention.',
    steps: [
      'Temporary deactivation suspends login access while keeping your records intact.',
      'Permanent deletion (/account/delete) requires re-authentication and deliberate confirmation.',
      'Submitted civic complaints and official municipal audit logs remain preserved in anonymized/archived form.',
    ],
    route: '/account/delete',
  },
];
