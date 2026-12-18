import type {
  AuthorityLevel,
  CivicIssue,
  Department,
  IssueCategory,
  IssuePriority,
  IssueStatus,
  UserRole,
} from '../types/civic';
import { isValidIndianPinCode } from './indiaGeo';
import { normalizeAuthorityLevel } from './routingLogic';

export const ISSUE_STATUS_PIPELINE: IssueStatus[] = [
  'Submitted',
  'Awaiting Authority Routing',
  'Under Review',
  'Accepted',
  'Assigned',
  'In Progress',
  'Awaiting Citizen Information',
  'Unable to Resolve',
  'Duplicate',
  'Rejected',
  'Resolved',
  'Awaiting Citizen Confirmation',
  'Verified',
  'Closed',
  'Reopened',
];

export const TERMINAL_ISSUE_STATUSES: IssueStatus[] = ['Verified', 'Closed', 'Rejected', 'Duplicate'];
export const RESOLUTION_COMPLETE_STATUSES: IssueStatus[] = [
  'Resolved',
  'Awaiting Citizen Confirmation',
  'Verified',
  'Closed',
];

export const ISSUE_PRIORITIES: IssuePriority[] = ['Low', 'Medium', 'High', 'Critical'];

export const BOOTSTRAP_ADMIN_EMAIL = 'uiaryanyadav1109@gmail.com';

export const DEFAULT_DEPARTMENTS: Department[] = [
  {
    id: 'dept-roads',
    departmentName: 'Roads & Infrastructure Department',
    description:
      'Pothole patching, carriageway resurfacing, footpaths, tactile paving, traffic signage, and road dividers.',
    contactEmail: 'roads-infra@civictrack.in',
    municipalityType: 'Municipal Corporation',
    isActive: true,
    authorizedCategoryIds: ['roads-potholes', 'footpaths-pedestrian', 'traffic-signals-signs'],
    createdAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'dept-sanitation',
    departmentName: 'Sanitation & Solid Waste Department',
    description:
      'Door-to-door collection, community bins, street sweeping, public toilet hygiene, and municipal stray-animal coordination.',
    contactEmail: 'sanitation-swm@civictrack.in',
    municipalityType: 'Municipal Corporation',
    isActive: true,
    authorizedCategoryIds: ['garbage-sanitation', 'public-toilets', 'stray-animals'],
    createdAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'dept-lighting',
    departmentName: 'Street Lighting & Electrical Wing',
    description: 'LED streetlamp maintenance, feeder pillar timers, signal power, and junction lighting.',
    contactEmail: 'streetlights@civictrack.in',
    municipalityType: 'Municipal Corporation',
    isActive: true,
    authorizedCategoryIds: ['streetlights', 'traffic-signals-signs'],
    createdAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'dept-water',
    departmentName: 'Water Supply & Drainage Department',
    description:
      'Municipal drinking water pipelines, pressure management, stormwater desilting, and monsoon waterlogging response.',
    contactEmail: 'water-drainage@civictrack.in',
    municipalityType: 'Municipal Corporation',
    isActive: true,
    authorizedCategoryIds: ['water-supply', 'drainage-waterlogging'],
    createdAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'dept-drainage',
    departmentName: 'Drainage & Stormwater Engineering',
    description: 'Stormwater culverts, nallah clearing, catch-pit covers, and monsoon flood mitigation.',
    contactEmail: 'stormwater@civictrack.in',
    municipalityType: 'Municipal Corporation',
    isActive: true,
    authorizedCategoryIds: ['drainage-waterlogging'],
    createdAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'dept-parks',
    departmentName: 'Parks & Public Spaces Department',
    description: 'Neighbourhood parks, avenue tree pruning, open gyms, benches, and green medians.',
    contactEmail: 'parks-horticulture@civictrack.in',
    municipalityType: 'Municipal Corporation',
    isActive: true,
    authorizedCategoryIds: ['parks-open-spaces'],
    createdAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'dept-infrastructure',
    departmentName: 'Public Works Department (PWD)',
    description:
      'Civic buildings, bus shelters, manhole covers, pedestrian foot-overbridges, and uncategorised civic repairs.',
    contactEmail: 'pwd-works@civictrack.in',
    municipalityType: 'Urban Local Body',
    isActive: true,
    authorizedCategoryIds: ['public-infrastructure', 'other-civic', 'roads-potholes'],
    createdAt: '2026-01-10T08:00:00.000Z',
  },
];

export const DEFAULT_CATEGORIES: IssueCategory[] = [
  {
    id: 'roads-potholes',
    name: 'Road damage and potholes',
    description: 'Asphalt potholes, sunken trench cuts, broken road edges, and faded lane markings.',
    icon: 'Construction',
    subcategories: [
      'Deep pothole',
      'Sunken utility trench cut',
      'Damaged carriageway / cave-in',
      'Faded zebra crossing markings',
    ],
    defaultDepartmentId: 'dept-roads',
    isActive: true,
  },
  {
    id: 'garbage-sanitation',
    name: 'Garbage collection and sanitation',
    description: 'Missed door-to-door waste collection, overflowing community bins, and open dumping black spots.',
    icon: 'Trash2',
    subcategories: [
      'Overflowing community dustbin',
      'Missed door-to-door pickup',
      'Open garbage black spot',
      'Unswept street / market lane',
    ],
    defaultDepartmentId: 'dept-sanitation',
    isActive: true,
  },
  {
    id: 'streetlights',
    name: 'Streetlight failures',
    description: 'Non-working LED streetlamps, dark arterial corridors, flickering fixtures, and leaning poles.',
    icon: 'Lightbulb',
    subcategories: [
      'Streetlight completely out',
      'Entire lane dark (feeder fault)',
      'Flickering / damaged fixture',
      'Leaning or exposed pole',
    ],
    defaultDepartmentId: 'dept-lighting',
    isActive: true,
  },
  {
    id: 'drainage-waterlogging',
    name: 'Drainage and waterlogging',
    description: 'Choked stormwater grates, monsoon waterlogging, open drain slabs, and sewer backflow.',
    icon: 'Waves',
    subcategories: [
      'Choked stormwater drain',
      'Rainwater logging on road',
      'Broken / missing drain slab',
      'Sewage overflow on street',
    ],
    defaultDepartmentId: 'dept-drainage',
    isActive: true,
  },
  {
    id: 'water-supply',
    name: 'Water supply problems',
    description: 'Irregular drinking water supply, burst pipelines, low pressure, and contaminated tap water.',
    icon: 'Droplets',
    subcategories: [
      'Burst / leaking water main',
      'No water / erratic supply timing',
      'Low water pressure',
      'Turbid or contaminated supply',
    ],
    defaultDepartmentId: 'dept-water',
    isActive: true,
  },
  {
    id: 'public-toilets',
    name: 'Public toilets and sanitation',
    description: 'Unclean community/public toilets, broken taps or locks, and lack of running water.',
    icon: 'Sparkles',
    subcategories: [
      'Poor sanitation / cleaning needed',
      'No water or electricity',
      'Damaged doors / plumbing',
      'Locked during operational hours',
    ],
    defaultDepartmentId: 'dept-sanitation',
    isActive: true,
  },
  {
    id: 'parks-open-spaces',
    name: 'Public parks and open spaces',
    description: 'Damaged play equipment, overgrown weeds, fallen tree branches, and broken park lighting.',
    icon: 'Trees',
    subcategories: [
      'Broken benches or play equipment',
      'Fallen branch / pruning needed',
      'Overgrown grass & litter',
      'Damaged park gate or fencing',
    ],
    defaultDepartmentId: 'dept-parks',
    isActive: true,
  },
  {
    id: 'footpaths-pedestrian',
    name: 'Footpaths and pedestrian infrastructure',
    description: 'Broken paver tiles, encroached footpaths, missing tactile paving, and unsafe pedestrian paths.',
    icon: 'Footprints',
    subcategories: [
      'Broken / sunken footpath tiles',
      'Blocked pedestrian walkway',
      'Missing tactile / wheelchair ramp',
      'Unsafe exposed cable on footpath',
    ],
    defaultDepartmentId: 'dept-roads',
    isActive: true,
  },
  {
    id: 'traffic-signals-signs',
    name: 'Traffic signals and road signs',
    description: 'Non-functional junction signals, pedestrian signal outages, and damaged or missing road signs.',
    icon: 'TrafficCone',
    subcategories: [
      'Traffic signal outage / stuck red',
      'Pedestrian crossing signal fault',
      'Damaged or obscured sign',
      'Broken median reflector / bollard',
    ],
    defaultDepartmentId: 'dept-lighting',
    isActive: true,
  },
  {
    id: 'public-infrastructure',
    name: 'Public infrastructure damage',
    description: 'Missing manhole covers, damaged bus shelters, foot-overbridge railings, and civic structures.',
    icon: 'Building2',
    subcategories: [
      'Missing / cracked manhole cover',
      'Damaged bus shelter / bench',
      'Broken bridge or culvert railing',
      'Public facility wall / roof hazard',
    ],
    defaultDepartmentId: 'dept-infrastructure',
    isActive: true,
  },
  {
    id: 'stray-animals',
    name: 'Stray animal-related civic concerns',
    description: 'Municipal stray animal rescue, ABC/vaccination requests, and safety near schools or markets.',
    icon: 'PawPrint',
    subcategories: [
      'Injured stray animal assistance',
      'ABC / sterilisation & vaccination drive',
      'Deceased animal removal',
      'Pack congestion near school / hospital',
    ],
    defaultDepartmentId: 'dept-sanitation',
    isActive: true,
  },
  {
    id: 'other-civic',
    name: 'Other civic issues',
    description: 'Unattended construction C&D debris or other urban local body civic maintenance matters.',
    icon: 'ShieldAlert',
    subcategories: [
      'Unattended C&D construction debris',
      'Public nuisance / civic hazard',
      'Other municipal maintenance',
    ],
    defaultDepartmentId: 'dept-infrastructure',
    isActive: true,
  },
];

export const DEMONSTRATION_ISSUES: CivicIssue[] = [
  {
    id: 'demo-ct-2026-1041',
    complaintNumber: 'CT-2026-1041',
    title: 'Deep arterial pothole near Sony World Signal, Koramangala',
    description:
      'A wide sunken asphalt patch beside the stormwater grate on 80 Feet Road causes two-wheelers and BMTC buses to swerve sharply toward the left lane during evening traffic.',
    categoryId: 'roads-potholes',
    categoryName: 'Road damage and potholes',
    subcategory: 'Deep pothole',
    citizenId: 'demo-citizen-1',
    citizenName: 'Ananya Deshmukh',
    latitude: 12.9352,
    longitude: 77.6245,
    locationAddress: '80 Feet Road, Near Sony World Junction, 4th Block, Koramangala, Bengaluru, Karnataka, PIN 560034, India',
    areaWard: 'Ward 151 — Koramangala',
    country: 'India',
    stateUt: 'Karnataka',
    district: 'Bengaluru Urban',
    cityTown: 'Bengaluru (BBMP)',
    municipalityType: 'Municipal Corporation',
    pinCode: '560034',
    landmark: 'Sony World Junction',
    priority: 'High',
    status: 'Verified',
    assignedDepartmentId: 'dept-roads',
    assignedDepartmentName: 'Roads & Infrastructure Department',
    assignedAuthorityId: 'demo-auth-roads',
    officialRemarks: 'Milled damaged asphalt collar, compacted wet-mix layer, applied hot-mix patch, and repainted zebra crossing.',
    supportCount: 42,
    imageUrls: ['/src/assets/images/road_repair_before_1797565661616.jpg'],
    beforeImageUrl: '/src/assets/images/road_repair_before_1797565661616.jpg',
    afterImageUrl: '/src/assets/images/road_repair_after_1797565659263.jpg',
    resolutionDescription:
      'Resurfaced 14 sq m carriageway section near Sony World Junction, cleared inlet grating, and restored thermoplastic crosswalk stripes.',
    resolvedBy: 'demo-auth-roads',
    resolvedAt: '2026-12-12T10:50:00.000Z',
    citizenVerified: true,
    verificationDate: '2026-12-13T04:45:00.000Z',
    isDemoSeed: true,
    createdAt: '2026-12-09T04:00:00.000Z',
    updatedAt: '2026-12-13T04:45:00.000Z',
  },
  {
    id: 'demo-ct-2026-1042',
    complaintNumber: 'CT-2026-1042',
    title: 'Three LED streetlights non-functional on Link Road footpath',
    description:
      'Three consecutive municipal LED poles along Lokhandwala Back Road pedestrian stretch have remained dark since Tuesday night, creating low visibility for commuters.',
    categoryId: 'streetlights',
    categoryName: 'Streetlight failures',
    subcategory: 'Entire lane dark (feeder fault)',
    citizenId: 'demo-citizen-2',
    citizenName: 'Rohan Kulkarni',
    latitude: 19.1364,
    longitude: 72.8277,
    locationAddress: 'Lokhandwala Complex Back Road, Andheri West, Mumbai, Maharashtra, PIN 400053, India',
    areaWard: 'K/West Ward — Andheri West',
    country: 'India',
    stateUt: 'Maharashtra',
    district: 'Mumbai Suburban',
    cityTown: 'Mumbai (BMC)',
    municipalityType: 'Municipal Corporation',
    pinCode: '400053',
    landmark: 'Lokhandwala Circle Garden',
    priority: 'Medium',
    status: 'Resolved',
    assignedDepartmentId: 'dept-lighting',
    assignedDepartmentName: 'Street Lighting & Electrical Wing',
    assignedAuthorityId: 'demo-auth-lighting',
    officialRemarks: 'Replaced corroded underground feeder junction and fitted 60W IP66 LED luminaires.',
    supportCount: 28,
    imageUrls: ['/src/assets/images/streetlight_resolved_1797565664460.jpg'],
    beforeImageUrl: '/src/assets/images/indian_civic_avenue_1797571626952.jpg',
    afterImageUrl: '/src/assets/images/streetlight_resolved_1797565664460.jpg',
    resolutionDescription: 'Feeder circuit energised and lux output verified across all three poles.',
    resolvedBy: 'demo-auth-lighting',
    resolvedAt: '2026-12-15T13:15:00.000Z',
    citizenVerified: false,
    isDemoSeed: true,
    createdAt: '2026-12-11T13:40:00.000Z',
    updatedAt: '2026-12-15T13:15:00.000Z',
  },
  {
    id: 'demo-ct-2026-1043',
    complaintNumber: 'CT-2026-1043',
    title: 'Choked stormwater drain causing waterlogging at Ajmal Khan Road',
    description:
      'Heavy silt and plastic waste have blocked two stormwater catch-pits outside Karol Bagh Metro Gate 2, submerging the pedestrian crossing after light showers.',
    categoryId: 'drainage-waterlogging',
    categoryName: 'Drainage and waterlogging',
    subcategory: 'Choked stormwater drain',
    citizenId: 'demo-citizen-3',
    citizenName: 'Meera Sharma',
    latitude: 28.6448,
    longitude: 77.1888,
    locationAddress: 'Ajmal Khan Road Crossing, Near Metro Gate 2, Karol Bagh, Central Delhi, Delhi, PIN 110005, India',
    areaWard: 'Ward 82 — Karol Bagh',
    country: 'India',
    stateUt: 'Delhi',
    district: 'Central Delhi',
    cityTown: 'Municipal Corporation of Delhi (MCD)',
    municipalityType: 'Municipal Corporation',
    pinCode: '110005',
    landmark: 'Karol Bagh Metro Station Gate 2',
    priority: 'Critical',
    status: 'In Progress',
    assignedDepartmentId: 'dept-water',
    assignedDepartmentName: 'Water Supply & Drainage Department',
    assignedAuthorityId: 'demo-auth-water',
    officialRemarks: 'Super-sucker desilting unit deployed; catch-pit grill lifting and silt clearance underway.',
    supportCount: 54,
    imageUrls: ['/src/assets/images/road_repair_before_1797565661616.jpg'],
    citizenVerified: false,
    isDemoSeed: true,
    createdAt: '2026-12-14T02:20:00.000Z',
    updatedAt: '2026-12-16T05:50:00.000Z',
  },
  {
    id: 'demo-ct-2026-1044',
    complaintNumber: 'CT-2026-1044',
    title: 'Pedestrian signal & junction timer stuck at Karve Statue Chowk',
    description:
      'The pedestrian green countdown timer at Karve Statue intersection remains unresponsive while cross-traffic cycles fast, creating unsafe crossing conditions for students and senior citizens.',
    categoryId: 'traffic-signals-signs',
    categoryName: 'Traffic signals and road signs',
    subcategory: 'Pedestrian crossing signal fault',
    citizenId: 'demo-citizen-4',
    citizenName: 'Vikramaditya Joshi',
    latitude: 18.5074,
    longitude: 73.8077,
    locationAddress: 'Karve Road, Near Karve Statue Chowk, Kothrud, Pune, Maharashtra, PIN 411038, India',
    areaWard: 'Ward 10 — Kothrud',
    country: 'India',
    stateUt: 'Maharashtra',
    district: 'Pune',
    cityTown: 'Pune (PMC)',
    municipalityType: 'Municipal Corporation',
    pinCode: '411038',
    landmark: 'Karve Statue Chowk',
    priority: 'Critical',
    status: 'Assigned',
    assignedDepartmentId: 'dept-lighting',
    assignedDepartmentName: 'Street Lighting & Electrical Wing',
    officialRemarks: 'Assigned to Traffic Signal Electronics team for controller relay inspection.',
    supportCount: 37,
    imageUrls: [],
    citizenVerified: false,
    isDemoSeed: true,
    createdAt: '2026-12-15T07:45:00.000Z',
    updatedAt: '2026-12-16T03:35:00.000Z',
  },
  {
    id: 'demo-ct-2026-1045',
    complaintNumber: 'CT-2026-1045',
    title: 'Overflowing community waste bin near Pondy Bazaar walkway',
    description:
      'Both wet and dry compactor bins along Sir Thyagaraya Road side-lane have overflowed onto the pedestrian walkway for two days, attracting stray cattle and foul odour.',
    categoryId: 'garbage-sanitation',
    categoryName: 'Garbage collection and sanitation',
    subcategory: 'Overflowing community dustbin',
    citizenId: 'demo-citizen-5',
    citizenName: 'Kavitha Subramanian',
    latitude: 13.0418,
    longitude: 80.2341,
    locationAddress: 'Sir Thyagaraya Road, Pondy Bazaar, T. Nagar, Chennai, Tamil Nadu, PIN 600017, India',
    areaWard: 'Ward 136 — T. Nagar',
    country: 'India',
    stateUt: 'Tamil Nadu',
    district: 'Chennai',
    cityTown: 'Greater Chennai (GCC)',
    municipalityType: 'Municipal Corporation',
    pinCode: '600017',
    landmark: 'Panagal Park North Entrance',
    priority: 'Medium',
    status: 'Under Review',
    assignedDepartmentId: 'dept-sanitation',
    assignedDepartmentName: 'Sanitation & Solid Waste Department',
    supportCount: 19,
    imageUrls: [],
    citizenVerified: false,
    isDemoSeed: true,
    createdAt: '2026-12-16T05:10:00.000Z',
    updatedAt: '2026-12-16T08:30:00.000Z',
  },
  {
    id: 'demo-ct-2026-1046',
    complaintNumber: 'CT-2026-1046',
    title: 'Sunken interlocking footpath blocks outside Banjara Hills Road 12',
    description:
      'Broken concrete paver blocks and uprooted tree roots along a 12-metre stretch of footpath force pedestrians to walk on the busy carriageway.',
    categoryId: 'footpaths-pedestrian',
    categoryName: 'Footpaths and pedestrian infrastructure',
    subcategory: 'Broken / sunken footpath tiles',
    citizenId: 'demo-citizen-1',
    citizenName: 'Ananya Deshmukh',
    latitude: 17.4126,
    longitude: 78.4398,
    locationAddress: 'Road No. 12, Near KBR Park Gate, Banjara Hills, Hyderabad, Telangana, PIN 500034, India',
    areaWard: 'Ward 93 — Banjara Hills',
    country: 'India',
    stateUt: 'Telangana',
    district: 'Hyderabad',
    cityTown: 'Greater Hyderabad (GHMC)',
    municipalityType: 'Municipal Corporation',
    pinCode: '500034',
    landmark: 'KBR National Park Gate 1',
    priority: 'High',
    status: 'Submitted',
    supportCount: 15,
    imageUrls: [],
    citizenVerified: false,
    isDemoSeed: true,
    createdAt: '2026-12-05T09:55:00.000Z',
    updatedAt: '2026-12-05T09:55:00.000Z',
  },
];

export function generateComplaintNumber(date = new Date(), randomSeed?: string): string {
  const year = date.getFullYear();
  const raw =
    randomSeed ??
    Math.random()
      .toString(36)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6)
      .padEnd(6, 'X');
  return `CT-${year}-${raw}`;
}

export function canTransitionStatus(params: {
  role: UserRole;
  authorityLevel?: AuthorityLevel;
  currentStatus: IssueStatus;
  nextStatus: IssueStatus;
  isIssueOwner: boolean;
  isAssignedOfficer?: boolean;
  remarks?: string;
}): { allowed: boolean; reason?: string } {
  const { role, authorityLevel, currentStatus, nextStatus, isIssueOwner, remarks } = params;

  if (currentStatus === nextStatus) {
    return { allowed: true };
  }

  if (role === 'admin') {
    return { allowed: true };
  }

  if (currentStatus === 'Verified' || currentStatus === 'Closed') {
    return {
      allowed: false,
      reason: `${currentStatus} complaints are locked. Only an administrator can modify a closed/verified complaint.`,
    };
  }

  if (role === 'authority') {
    const level = normalizeAuthorityLevel(authorityLevel);

    if ((nextStatus === 'Rejected' || nextStatus === 'Unable to Resolve') && (!remarks || remarks.trim().length < 8)) {
      return {
        allowed: false,
        reason: `A recorded operational reason (at least 8 characters) is required when marking a complaint ${nextStatus}.`,
      };
    }

    if (level === 'field_officer') {
      const fieldOfficerTargets: IssueStatus[] = [
        'In Progress',
        'Awaiting Citizen Information',
        'Unable to Resolve',
        'Resolved',
        'Awaiting Citizen Confirmation',
      ];
      if (!fieldOfficerTargets.includes(nextStatus)) {
        return {
          allowed: false,
          reason: 'Field officers may progress assigned work, request info, report unable to resolve, or submit completion.',
        };
      }
      return { allowed: true };
    }

    const authorityTargets: IssueStatus[] = [
      'Under Review',
      'Accepted',
      'Assigned',
      'In Progress',
      'Awaiting Citizen Information',
      'Unable to Resolve',
      'Duplicate',
      'Rejected',
      'Resolved',
      'Awaiting Citizen Confirmation',
    ];
    if (level === 'department_head') {
      authorityTargets.push('Verified', 'Closed', 'Reopened');
    }

    if (!authorityTargets.includes(nextStatus)) {
      return {
        allowed: false,
        reason: 'Authorities may advance complaints through resolution; citizens or department heads confirm final closure.',
      };
    }
    return { allowed: true };
  }

  // Citizen role rules
  if (
    isIssueOwner &&
    (currentStatus === 'Resolved' || currentStatus === 'Awaiting Citizen Confirmation') &&
    (nextStatus === 'Verified' || nextStatus === 'Closed' || nextStatus === 'Reopened')
  ) {
    return { allowed: true };
  }

  if (isIssueOwner && currentStatus === 'Awaiting Citizen Information' && nextStatus === 'Under Review') {
    return { allowed: true };
  }

  return {
    allowed: false,
    reason:
      'Citizens can respond to information requests or verify, close, or reopen their own complaints once marked Resolved.',
  };
}

export function isIssueOverdue(
  issue: Pick<CivicIssue, 'status' | 'createdAt' | 'priority'>,
  nowMs = Date.now()
): boolean {
  if (
    issue.status === 'Resolved' ||
    issue.status === 'Awaiting Citizen Confirmation' ||
    issue.status === 'Verified' ||
    issue.status === 'Closed' ||
    issue.status === 'Rejected' ||
    issue.status === 'Duplicate'
  ) {
    return false;
  }
  const createdMs = Date.parse(issue.createdAt);
  if (Number.isNaN(createdMs)) return false;

  const slaDays =
    issue.priority === 'Critical' ? 2 : issue.priority === 'High' ? 5 : 10;
  const ageDays = (nowMs - createdMs) / (1000 * 60 * 60 * 24);
  return ageDays > slaDays;
}

export interface CivicAnalyticsSummary {
  total: number;
  pending: number;
  inProgress: number;
  resolved: number;
  verified: number;
  overdue: number;
  resolutionRatePercent: number;
  avgResolutionHours: number;
  byCategory: Array<{ name: string; count: number; resolvedCount: number }>;
  byArea: Array<{ area: string; total: number; resolved: number }>;
  byStatus: Array<{ status: IssueStatus; count: number }>;
  monthlyTrend: Array<{ label: string; reported: number; resolved: number }>;
}

export function computeCivicAnalytics(issues: CivicIssue[], nowMs = Date.now()): CivicAnalyticsSummary {
  const total = issues.length;
  const pending = issues.filter((i) =>
    [
      'Submitted',
      'Awaiting Authority Routing',
      'Under Review',
      'Accepted',
      'Assigned',
      'Awaiting Citizen Information',
      'Unable to Resolve',
      'Reopened',
    ].includes(i.status)
  ).length;
  const inProgress = issues.filter((i) => i.status === 'In Progress').length;
  const resolvedOnly = issues.filter(
    (i) => i.status === 'Resolved' || i.status === 'Awaiting Citizen Confirmation'
  ).length;
  const verified = issues.filter((i) => i.status === 'Verified' || i.status === 'Closed').length;
  const resolved = resolvedOnly + verified;
  const overdue = issues.filter((i) => isIssueOverdue(i, nowMs)).length;

  const resolutionDurationsHours: number[] = [];
  for (const issue of issues) {
    if (issue.resolvedAt) {
      const start = Date.parse(issue.createdAt);
      const end = Date.parse(issue.resolvedAt);
      if (!Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
        resolutionDurationsHours.push((end - start) / (1000 * 60 * 60));
      }
    }
  }

  const avgResolutionHours =
    resolutionDurationsHours.length > 0
      ? Math.round(
          resolutionDurationsHours.reduce((acc, v) => acc + v, 0) / resolutionDurationsHours.length
        )
      : 0;

  const catMap = new Map<string, { count: number; resolvedCount: number }>();
  const areaMap = new Map<string, { total: number; resolved: number }>();
  const statusCounts = new Map<IssueStatus, number>();
  const monthMap = new Map<string, { reported: number; resolved: number }>();

  for (const s of ISSUE_STATUS_PIPELINE) {
    statusCounts.set(s, 0);
  }

  for (const issue of issues) {
    statusCounts.set(issue.status, (statusCounts.get(issue.status) ?? 0) + 1);

    const cat = catMap.get(issue.categoryName) ?? { count: 0, resolvedCount: 0 };
    cat.count += 1;
    if (RESOLUTION_COMPLETE_STATUSES.includes(issue.status)) {
      cat.resolvedCount += 1;
    }
    catMap.set(issue.categoryName, cat);

    const areaKey = issue.areaWard || 'Unassigned Ward';
    const area = areaMap.get(areaKey) ?? { total: 0, resolved: 0 };
    area.total += 1;
    if (RESOLUTION_COMPLETE_STATUSES.includes(issue.status)) {
      area.resolved += 1;
    }
    areaMap.set(areaKey, area);

    const createdDate = new Date(issue.createdAt);
    const monthLabel = Number.isNaN(createdDate.getTime())
      ? 'Unknown'
      : createdDate.toLocaleDateString('en-IN', {
          timeZone: 'Asia/Kolkata',
          month: 'short',
          year: '2-digit',
        });
    const m = monthMap.get(monthLabel) ?? { reported: 0, resolved: 0 };
    m.reported += 1;
    if (RESOLUTION_COMPLETE_STATUSES.includes(issue.status)) {
      m.resolved += 1;
    }
    monthMap.set(monthLabel, m);
  }

  return {
    total,
    pending,
    inProgress,
    resolved,
    verified,
    overdue,
    resolutionRatePercent: total > 0 ? Math.round((resolved / total) * 100) : 0,
    avgResolutionHours,
    byCategory: Array.from(catMap.entries())
      .map(([name, val]) => ({ name, ...val }))
      .sort((a, b) => b.count - a.count),
    byArea: Array.from(areaMap.entries())
      .map(([area, val]) => ({ area, ...val }))
      .sort((a, b) => b.total - a.total),
    byStatus: ISSUE_STATUS_PIPELINE.map((status) => ({
      status,
      count: statusCounts.get(status) ?? 0,
    })),
    monthlyTrend: Array.from(monthMap.entries()).map(([label, val]) => ({ label, ...val })),
  };
}

export interface ReportDraftValidationInput {
  title: string;
  priority: IssuePriority;
  categoryId: string;
  description: string;
  locationAddress: string;
  areaWard: string;
  latitude: number | null;
  longitude: number | null;
  stateUt?: string;
  district?: string;
  cityTown?: string;
  pinCode?: string;
}

/**
 * 5-step India photo-first reporting workflow validation:
 * Step 1: Category & Subcategory Selection
 * Step 2: Photographs & Geotag Evidence (recommended, verified on upload)
 * Step 3: Title, Priority & Detailed Description (with Voice Input & AI Writing Assist)
 * Step 4: India Location Selection (State/UT, District/ULB, Ward, PIN Code, Address & Map Pin)
 * Step 5: Review & Submit (full validation across Steps 1–4)
 */
export function validateReportStep(
  step: 1 | 2 | 3 | 4 | 5,
  draft: ReportDraftValidationInput
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (step === 1 || step === 5) {
    if (!draft.categoryId) {
      errors.categoryId = 'Select one of the civic issue categories.';
    }
  }

  if (step === 3 || step === 5) {
    if (!draft.title || draft.title.trim().length < 5) {
      errors.title = 'Enter a concise issue title (at least 5 characters).';
    } else if (draft.title.trim().length > 160) {
      errors.title = 'Title must be 160 characters or fewer.';
    }
    if (!ISSUE_PRIORITIES.includes(draft.priority)) {
      errors.priority = 'Select a valid priority level.';
    }
    if (!draft.description || draft.description.trim().length < 15) {
      errors.description = 'Describe the problem and its local civic impact (at least 15 characters).';
    }
  }

  if (step === 4 || step === 5) {
    if (!draft.locationAddress || draft.locationAddress.trim().length < 4) {
      errors.locationAddress = 'Provide a street address, locality, or landmark description.';
    }
    if (!draft.areaWard || draft.areaWard.trim().length < 2) {
      errors.areaWard = 'Select or enter the ward, locality, or municipal zone name.';
    }
    if (draft.pinCode && draft.pinCode.trim().length > 0 && !isValidIndianPinCode(draft.pinCode)) {
      errors.pinCode = 'Enter a valid 6-digit Indian PIN code (e.g., 560034 or 110001).';
    }
    if (
      draft.latitude === null ||
      draft.longitude === null ||
      draft.latitude < -90 ||
      draft.latitude > 90 ||
      draft.longitude < -180 ||
      draft.longitude > 180
    ) {
      errors.coordinates = 'Select a valid location pin on the map or via GPS.';
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function sanitizeRedirectPath(raw: string | null, fallback = '/dashboard'): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (/^\/(?!\/)[^\s\\]*$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export interface CategoryPromptHint {
  titleExample: string;
  detailChecklist: string[];
  photoShots: [string, string, string];
}

const CATEGORY_PROMPT_HINTS: Record<string, CategoryPromptHint> = {
  'roads-potholes': {
    titleExample: 'Deep crater pothole outside Metro Gate 2 carriageway',
    detailChecklist: [
      'Mention approximate width/depth and lane position (left/middle/junction).',
      'Note impact on two-wheelers, school buses, or water accumulation.',
    ],
    photoShots: [
      'Close-up showing pothole depth or broken edge',
      'Wide road view showing lane width & traffic flow',
      'Nearby landmark, shop sign, or junction pole',
    ],
  },
  'garbage-sanitation': {
    titleExample: 'Overflowing community compactor bin on Market Cross Road',
    detailChecklist: [
      'Mention how many days waste has remained uncollected.',
      'Note proximity to school, clinic, market, or stormwater drain.',
    ],
    photoShots: [
      'Close-up of overflowing waste pile or damaged bin',
      'Wider street view showing pavement obstruction',
      'Street corner or ward board for crew identification',
    ],
  },
  streetlights: {
    titleExample: 'Four consecutive LED streetlights dark along Main Avenue',
    detailChecklist: [
      'Mention pole numbers (if painted) or stretch length in metres.',
      'Note whether individual lamp failed or whole feeder line is off.',
    ],
    photoShots: [
      'Darkened stretch or unlit pole fixture at dusk/night',
      'Base of pole / feeder box if damaged or open',
      'Visible building or intersection landmark nearby',
    ],
  },
  'drainage-waterlogging': {
    titleExample: 'Choked stormwater catch-pit flooding pedestrian crossing',
    detailChecklist: [
      'Specify whether waterlogging happens after light rain or continuously.',
      'Mention broken manhole/slab covers or sewage backflow hazards.',
    ],
    photoShots: [
      'Choked grate, missing slab, or standing water level',
      'Street view showing affected lane & pedestrian path',
      'Nearby shopfront or metro pillar landmark',
    ],
  },
  'water-supply': {
    titleExample: 'Burst drinking water pipeline leaking near Block C gate',
    detailChecklist: [
      'State whether the issue is leakage, no supply, low pressure, or contamination.',
      'Note supply schedule hours affected for surrounding homes.',
    ],
    photoShots: [
      'Leaking joint, burst pipe, or water pooling on street',
      'Wider view showing street section for excavation crew',
      'Visible house/lane marker or landmark',
    ],
  },
};

export function getCategoryPromptHints(categoryId: string): CategoryPromptHint {
  return (
    CATEGORY_PROMPT_HINTS[categoryId] ?? {
      titleExample: 'Civic hazard near main ward junction affecting commuters',
      detailChecklist: [
        'Describe exact location relative to a visible landmark or cross street.',
        'Include how long the issue has persisted and who is affected.',
      ],
      photoShots: [
        'Close-up of the specific civic defect or hazard',
        'Wide shot showing street or public area context',
        'Visible landmark or ward sign for fast dispatch',
      ],
    }
  );
}

export interface DescriptionQualityResult {
  score: number;
  tier: 'Basic' | 'Helpful' | 'Actionable';
  missingTips: string[];
}

export function computeDescriptionQualityScore(input: {
  title: string;
  description: string;
  photoCount: number;
  hasCoordinates: boolean;
  whenStarted?: string;
}): DescriptionQualityResult {
  let score = 0;
  const missingTips: string[] = [];

  if (input.title.trim().length >= 12) {
    score += 20;
  } else {
    missingTips.push('Add a specific landmark or street name in the title.');
  }

  if (input.description.trim().length >= 60) {
    score += 30;
  } else if (input.description.trim().length >= 20) {
    score += 15;
    missingTips.push('Expand description with scale and commuter/resident impact.');
  } else {
    missingTips.push('Write at least 2–3 clear sentences explaining the defect.');
  }

  if (input.photoCount >= 1) {
    score += 20;
  } else {
    missingTips.push('Attach at least 1 site photograph to speed up verification.');
  }

  if (input.hasCoordinates) {
    score += 15;
  } else {
    missingTips.push('Pin coordinates or capture GPS location on Step 4.');
  }

  if (input.whenStarted && input.whenStarted.trim().length > 0) {
    score += 15;
  } else {
    missingTips.push('Select when the issue started so SLA urgency is clear.');
  }

  const tier: DescriptionQualityResult['tier'] =
    score >= 80 ? 'Actionable' : score >= 50 ? 'Helpful' : 'Basic';

  return { score, tier, missingTips };
}

