import type {
  CivicIssue,
  Department,
  IssueCategory,
  IssuePriority,
  IssueStatus,
  UserRole,
} from '../types/civic';

export const ISSUE_STATUS_PIPELINE: IssueStatus[] = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Verified',
  'Reopened',
];

export const ISSUE_PRIORITIES: IssuePriority[] = ['Low', 'Medium', 'High', 'Critical'];

export const BOOTSTRAP_ADMIN_EMAIL = 'uiaryanyadav1109@gmail.com';

export const DEFAULT_DEPARTMENTS: Department[] = [
  {
    id: 'dept-roads',
    departmentName: 'Roads & Civil Engineering',
    description: 'Pavement restoration, potholes, crosswalks, sidewalks, and structural roadway repairs.',
    contactEmail: 'roads-engineering@civictrack.city',
    isActive: true,
    authorizedCategoryIds: ['roads-potholes', 'sidewalks-accessibility', 'public-safety'],
    createdAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'dept-lighting',
    departmentName: 'Street Lighting & Electrical',
    description: 'Municipal LED streetlights, traffic signal power, and public corridor illumination.',
    contactEmail: 'electrical-grid@civictrack.city',
    isActive: true,
    authorizedCategoryIds: ['streetlights', 'traffic-signals', 'public-safety'],
    createdAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'dept-water',
    departmentName: 'Water & Storm Drainage',
    description: 'Storm drains, water main leaks, culvert blockages, and flood mitigation.',
    contactEmail: 'water-drainage@civictrack.city',
    isActive: true,
    authorizedCategoryIds: ['water-drainage', 'public-safety'],
    createdAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'dept-sanitation',
    departmentName: 'Sanitation & Waste Management',
    description: 'Public bin overflow, illegal dumping clearance, and street sweeping operations.',
    contactEmail: 'sanitation@civictrack.city',
    isActive: true,
    authorizedCategoryIds: ['sanitation-waste'],
    createdAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'dept-parks',
    departmentName: 'Parks, Forestry & Public Realm',
    description: 'Fallen branches, playground hazards, park benches, and pedestrian greenways.',
    contactEmail: 'parks-forestry@civictrack.city',
    isActive: true,
    authorizedCategoryIds: ['parks-trees', 'sidewalks-accessibility'],
    createdAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'dept-infrastructure',
    departmentName: 'Public Infrastructure & Facilities',
    description: 'Municipal buildings, transit shelters, railings, bridges, and general civic assets.',
    contactEmail: 'public-infrastructure@civictrack.city',
    isActive: true,
    authorizedCategoryIds: ['public-safety', 'sidewalks-accessibility', 'roads-potholes'],
    createdAt: '2026-01-10T08:00:00.000Z',
  },
];

export const DEFAULT_CATEGORIES: IssueCategory[] = [
  {
    id: 'roads-potholes',
    name: 'Roads & Potholes',
    description: 'Asphalt craters, sunken utility cuts, and damaged lane markings.',
    icon: 'Construction',
    defaultDepartmentId: 'dept-roads',
    isActive: true,
  },
  {
    id: 'streetlights',
    name: 'Street Lighting',
    description: 'Outages, flickering fixtures, and damaged light poles.',
    icon: 'Lightbulb',
    defaultDepartmentId: 'dept-lighting',
    isActive: true,
  },
  {
    id: 'water-drainage',
    name: 'Water & Drainage',
    description: 'Clogged storm grates, standing street water, and broken mains.',
    icon: 'Droplets',
    defaultDepartmentId: 'dept-water',
    isActive: true,
  },
  {
    id: 'sanitation-waste',
    name: 'Sanitation & Waste',
    description: 'Overflowing receptacles, illegal dumping, and missed municipal pickups.',
    icon: 'Trash2',
    defaultDepartmentId: 'dept-sanitation',
    isActive: true,
  },
  {
    id: 'parks-trees',
    name: 'Parks & Urban Trees',
    description: 'Storm-damaged limbs, obstructed pathways, and park maintenance.',
    icon: 'Trees',
    defaultDepartmentId: 'dept-parks',
    isActive: true,
  },
  {
    id: 'traffic-signals',
    name: 'Traffic Signals & Signage',
    description: 'Malfunctioning intersections, knocked-down stop signs, and pedestrian signals.',
    icon: 'TrafficCone',
    defaultDepartmentId: 'dept-lighting',
    isActive: true,
  },
  {
    id: 'sidewalks-accessibility',
    name: 'Sidewalks & Curb Ramps',
    description: 'Heaved concrete slabs, broken tactile paving, and ADA ramp hazards.',
    icon: 'Footprints',
    defaultDepartmentId: 'dept-roads',
    isActive: true,
  },
  {
    id: 'public-safety',
    name: 'Public Hazard & Safety',
    description: 'Exposed wiring, missing manhole covers, and urgent structural hazards.',
    icon: 'ShieldAlert',
    defaultDepartmentId: 'dept-roads',
    isActive: true,
  },
];

export const DEMONSTRATION_ISSUES: CivicIssue[] = [
  {
    id: 'demo-ct-2026-1041',
    complaintNumber: 'CT-2026-1041',
    title: 'Deep arterial pothole adjacent to Oakridge storm inlet',
    description:
      'A 1.2-meter wide asphalt depression has formed right beside the storm grate on Oakridge Boulevard near the eastbound bus bay, causing vehicles to swerve into the bike lane.',
    categoryId: 'roads-potholes',
    categoryName: 'Roads & Potholes',
    citizenId: 'demo-citizen-1',
    citizenName: 'Maya Lin',
    latitude: 37.7795,
    longitude: -122.4193,
    locationAddress: '412 Oakridge Blvd, Civic Center North',
    areaWard: 'Ward 3 — Central',
    priority: 'High',
    status: 'Verified',
    assignedDepartmentId: 'dept-roads',
    assignedDepartmentName: 'Roads & Civil Engineering',
    assignedAuthorityId: 'demo-auth-roads',
    officialRemarks: 'Milled damaged base layer, applied hot-mix asphalt patch, and restriped crosswalk.',
    supportCount: 42,
    imageUrls: ['/src/assets/images/road_repair_before_1797565661616.jpg'],
    beforeImageUrl: '/src/assets/images/road_repair_before_1797565661616.jpg',
    afterImageUrl: '/src/assets/images/road_repair_after_1797565659263.jpg',
    resolutionDescription:
      'Resurfaced 14 sq meters of roadway, cleared storm inlet concrete collar, and repainted high-visibility crosswalk stripes.',
    resolvedBy: 'demo-auth-roads',
    resolvedAt: '2026-12-12T16:20:00.000Z',
    citizenVerified: true,
    verificationDate: '2026-12-13T10:15:00.000Z',
    isDemoSeed: true,
    createdAt: '2026-12-09T09:30:00.000Z',
    updatedAt: '2026-12-13T10:15:00.000Z',
  },
  {
    id: 'demo-ct-2026-1042',
    complaintNumber: 'CT-2026-1042',
    title: 'Greenway pedestrian LED lamp outage along Cedar Park trail',
    description:
      'Three consecutive municipal lamp posts along the north pedestrian path in Cedar Park have been dark since Tuesday evening, reducing visibility for evening commuters.',
    categoryId: 'streetlights',
    categoryName: 'Street Lighting',
    citizenId: 'demo-citizen-2',
    citizenName: 'Daniel Okafor',
    latitude: 37.7718,
    longitude: -122.4275,
    locationAddress: 'Cedar Park North Greenway, Gate 2',
    areaWard: 'Ward 5 — Westside',
    priority: 'Medium',
    status: 'Resolved',
    assignedDepartmentId: 'dept-lighting',
    assignedDepartmentName: 'Street Lighting & Electrical',
    assignedAuthorityId: 'demo-auth-lighting',
    officialRemarks: 'Replaced faulty underground relay junction and upgraded fixtures to 40W high-efficiency LED.',
    supportCount: 28,
    imageUrls: ['/src/assets/images/streetlight_resolved_1797565664460.jpg'],
    beforeImageUrl: '/src/assets/images/civic_city_aerial_1797565663237.jpg',
    afterImageUrl: '/src/assets/images/streetlight_resolved_1797565664460.jpg',
    resolutionDescription: 'All three LED pedestrian poles restored and photometric levels verified.',
    resolvedBy: 'demo-auth-lighting',
    resolvedAt: '2026-12-15T18:45:00.000Z',
    citizenVerified: false,
    isDemoSeed: true,
    createdAt: '2026-12-11T19:10:00.000Z',
    updatedAt: '2026-12-15T18:45:00.000Z',
  },
  {
    id: 'demo-ct-2026-1043',
    complaintNumber: 'CT-2026-1043',
    title: 'Blocked storm drain causing curb flooding at Market & 9th',
    description:
      'Heavy leaf sediment and construction silt have sealed the corner storm catch basin. Water pools across the ADA curb ramp during moderate rainfall.',
    categoryId: 'water-drainage',
    categoryName: 'Water & Drainage',
    citizenId: 'demo-citizen-3',
    citizenName: 'Elena Alvarez',
    latitude: 37.7768,
    longitude: -122.4142,
    locationAddress: '900 Market St & 9th Ave Intersection',
    areaWard: 'Ward 1 — Downtown',
    priority: 'Critical',
    status: 'In Progress',
    assignedDepartmentId: 'dept-water',
    assignedDepartmentName: 'Water & Storm Drainage',
    assignedAuthorityId: 'demo-auth-water',
    officialRemarks: 'Vacuum jetting crew dispatched; catch basin clearing scheduled for completion today.',
    supportCount: 54,
    imageUrls: ['/src/assets/images/road_repair_before_1797565661616.jpg'],
    citizenVerified: false,
    isDemoSeed: true,
    createdAt: '2026-12-14T07:50:00.000Z',
    updatedAt: '2026-12-16T11:20:00.000Z',
  },
  {
    id: 'demo-ct-2026-1044',
    complaintNumber: 'CT-2026-1044',
    title: 'Malfunctioning pedestrian crosswalk countdown at Elm & 4th',
    description:
      'The eastbound pedestrian walk signal remains stuck on solid red while vehicular traffic cycles green, forcing pedestrians to guess crossing intervals.',
    categoryId: 'traffic-signals',
    categoryName: 'Traffic Signals & Signage',
    citizenId: 'demo-citizen-4',
    citizenName: 'Samuel Chen',
    latitude: 37.7832,
    longitude: -122.4085,
    locationAddress: '405 Elm St, Harbor District',
    areaWard: 'Ward 2 — Harbor',
    priority: 'Critical',
    status: 'Assigned',
    assignedDepartmentId: 'dept-lighting',
    assignedDepartmentName: 'Street Lighting & Electrical',
    officialRemarks: 'Assigned to Signal Diagnostics Team for controller board inspection.',
    supportCount: 37,
    imageUrls: [],
    citizenVerified: false,
    isDemoSeed: true,
    createdAt: '2026-12-15T13:15:00.000Z',
    updatedAt: '2026-12-16T09:05:00.000Z',
  },
  {
    id: 'demo-ct-2026-1045',
    complaintNumber: 'CT-2026-1045',
    title: 'Overflowing public recycling station near Transit Plaza',
    description:
      'Both municipal waste and recycling bins outside Transit Plaza North entrance are at full capacity with wind-blown litter along the planter beds.',
    categoryId: 'sanitation-waste',
    categoryName: 'Sanitation & Waste',
    citizenId: 'demo-citizen-5',
    citizenName: 'Priya Nair',
    latitude: 37.7851,
    longitude: -122.4218,
    locationAddress: '120 Transit Plaza North',
    areaWard: 'Ward 3 — Central',
    priority: 'Medium',
    status: 'Under Review',
    assignedDepartmentId: 'dept-sanitation',
    assignedDepartmentName: 'Sanitation & Waste Management',
    supportCount: 19,
    imageUrls: [],
    citizenVerified: false,
    isDemoSeed: true,
    createdAt: '2026-12-16T10:40:00.000Z',
    updatedAt: '2026-12-16T14:00:00.000Z',
  },
  {
    id: 'demo-ct-2026-1046',
    complaintNumber: 'CT-2026-1046',
    title: 'Uplifted concrete sidewalk slab creating tripping hazard',
    description:
      'Mature street tree roots have raised two sidewalk panels by approximately 6cm in front of the community library entrance.',
    categoryId: 'sidewalks-accessibility',
    categoryName: 'Sidewalks & Curb Ramps',
    citizenId: 'demo-citizen-1',
    citizenName: 'Maya Lin',
    latitude: 37.7689,
    longitude: -122.4165,
    locationAddress: '280 Pine St, South Commons',
    areaWard: 'Ward 4 — South',
    priority: 'High',
    status: 'Submitted',
    supportCount: 15,
    imageUrls: [],
    citizenVerified: false,
    isDemoSeed: true,
    createdAt: '2026-12-05T15:25:00.000Z',
    updatedAt: '2026-12-05T15:25:00.000Z',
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
  currentStatus: IssueStatus;
  nextStatus: IssueStatus;
  isIssueOwner: boolean;
}): { allowed: boolean; reason?: string } {
  const { role, currentStatus, nextStatus, isIssueOwner } = params;

  if (currentStatus === nextStatus) {
    return { allowed: true };
  }

  if (role === 'admin') {
    return { allowed: true };
  }

  if (currentStatus === 'Verified') {
    return {
      allowed: false,
      reason: 'Verified issues are locked. Only an administrator can modify a verified closure.',
    };
  }

  if (role === 'authority') {
    const allowedAuthorityTargets: IssueStatus[] = [
      'Under Review',
      'Assigned',
      'In Progress',
      'Resolved',
    ];
    if (!allowedAuthorityTargets.includes(nextStatus)) {
      return {
        allowed: false,
        reason: 'Authorities may set statuses through Resolved; citizens perform final verification.',
      };
    }
    return { allowed: true };
  }

  // Citizen role rules
  if (isIssueOwner && currentStatus === 'Resolved' && (nextStatus === 'Verified' || nextStatus === 'Reopened')) {
    return { allowed: true };
  }

  return {
    allowed: false,
    reason: 'Citizens can only verify or reopen their own complaints after an authority marks them Resolved.',
  };
}

export function isIssueOverdue(
  issue: Pick<CivicIssue, 'status' | 'createdAt' | 'priority'>,
  nowMs = Date.now()
): boolean {
  if (issue.status === 'Resolved' || issue.status === 'Verified') {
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
    ['Submitted', 'Under Review', 'Assigned', 'Reopened'].includes(i.status)
  ).length;
  const inProgress = issues.filter((i) => i.status === 'In Progress').length;
  const resolvedOnly = issues.filter((i) => i.status === 'Resolved').length;
  const verified = issues.filter((i) => i.status === 'Verified').length;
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
    if (issue.status === 'Resolved' || issue.status === 'Verified') {
      cat.resolvedCount += 1;
    }
    catMap.set(issue.categoryName, cat);

    const areaKey = issue.areaWard || 'Unassigned Ward';
    const area = areaMap.get(areaKey) ?? { total: 0, resolved: 0 };
    area.total += 1;
    if (issue.status === 'Resolved' || issue.status === 'Verified') {
      area.resolved += 1;
    }
    areaMap.set(areaKey, area);

    const createdDate = new Date(issue.createdAt);
    const monthLabel = Number.isNaN(createdDate.getTime())
      ? 'Unknown'
      : createdDate.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    const m = monthMap.get(monthLabel) ?? { reported: 0, resolved: 0 };
    m.reported += 1;
    if (issue.status === 'Resolved' || issue.status === 'Verified') {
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
}

export function validateReportStep(
  step: 1 | 2 | 3 | 4 | 5,
  draft: ReportDraftValidationInput
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (step === 1 || step === 5) {
    if (!draft.title || draft.title.trim().length < 5) {
      errors.title = 'Enter a concise issue title (at least 5 characters).';
    } else if (draft.title.trim().length > 160) {
      errors.title = 'Title must be 160 characters or fewer.';
    }
    if (!ISSUE_PRIORITIES.includes(draft.priority)) {
      errors.priority = 'Select a valid priority level.';
    }
  }

  if (step === 2 || step === 5) {
    if (!draft.categoryId) {
      errors.categoryId = 'Select an issue category.';
    }
    if (!draft.description || draft.description.trim().length < 15) {
      errors.description = 'Describe the problem and its public impact (at least 15 characters).';
    }
  }

  if (step === 4 || step === 5) {
    if (!draft.locationAddress || draft.locationAddress.trim().length < 4) {
      errors.locationAddress = 'Provide a street address or landmark description.';
    }
    if (!draft.areaWard || draft.areaWard.trim().length < 2) {
      errors.areaWard = 'Select or enter the district/ward name.';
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

