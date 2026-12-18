import type {
  AuthorityLevel,
  AuthorityMember,
  CivicIssue,
  ClosurePolicy,
  ComplaintRoutingDecision,
  Department,
  IssueCategory,
  Jurisdiction,
  Organization,
  RoutingRule,
} from '../types/civic';

export const DEFAULT_ORGANIZATIONS: Organization[] = [
  {
    id: 'org-bbmp',
    name: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
    shortCode: 'BBMP',
    organizationType: 'Municipal Corporation',
    officialEmail: 'grievance@bbmp-civictrack.example.in',
    stateUt: 'Karnataka',
    district: 'Bengaluru Urban',
    cityTown: 'Bengaluru',
    verificationStatus: 'verified',
    verifiedBy: 'system',
    verifiedAt: '2026-01-10T08:00:00.000Z',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'org-mcd',
    name: 'Municipal Corporation of Delhi (MCD)',
    shortCode: 'MCD',
    organizationType: 'Municipal Corporation',
    officialEmail: 'grievance@mcd-civictrack.example.in',
    stateUt: 'Delhi',
    district: 'Central Delhi',
    cityTown: 'New Delhi',
    verificationStatus: 'verified',
    verifiedBy: 'system',
    verifiedAt: '2026-01-10T08:00:00.000Z',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'org-bmc',
    name: 'Brihanmumbai Municipal Corporation (BMC)',
    shortCode: 'BMC',
    organizationType: 'Municipal Corporation',
    officialEmail: 'grievance@bmc-civictrack.example.in',
    stateUt: 'Maharashtra',
    district: 'Mumbai Suburban',
    cityTown: 'Mumbai',
    verificationStatus: 'verified',
    verifiedBy: 'system',
    verifiedAt: '2026-01-10T08:00:00.000Z',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'org-pmc',
    name: 'Pune Municipal Corporation (PMC)',
    shortCode: 'PMC',
    organizationType: 'Municipal Corporation',
    officialEmail: 'grievance@pmc-civictrack.example.in',
    stateUt: 'Maharashtra',
    district: 'Pune',
    cityTown: 'Pune',
    verificationStatus: 'verified',
    verifiedBy: 'system',
    verifiedAt: '2026-01-10T08:00:00.000Z',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'org-gcc',
    name: 'Greater Chennai Corporation (GCC)',
    shortCode: 'GCC',
    organizationType: 'Municipal Corporation',
    officialEmail: 'grievance@gcc-civictrack.example.in',
    stateUt: 'Tamil Nadu',
    district: 'Chennai',
    cityTown: 'Chennai',
    verificationStatus: 'verified',
    verifiedBy: 'system',
    verifiedAt: '2026-01-10T08:00:00.000Z',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'org-ghmc',
    name: 'Greater Hyderabad Municipal Corporation (GHMC)',
    shortCode: 'GHMC',
    organizationType: 'Municipal Corporation',
    officialEmail: 'grievance@ghmc-civictrack.example.in',
    stateUt: 'Telangana',
    district: 'Hyderabad',
    cityTown: 'Hyderabad',
    verificationStatus: 'verified',
    verifiedBy: 'system',
    verifiedAt: '2026-01-10T08:00:00.000Z',
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
];

export const DEFAULT_JURISDICTIONS: Jurisdiction[] = [
  {
    id: 'jur-bbmp-core',
    organizationId: 'org-bbmp',
    name: 'BBMP Core Municipal Zone',
    stateUt: 'Karnataka',
    district: 'Bengaluru Urban',
    cityTown: 'Bengaluru',
    wardNames: ['Koramangala', 'Indiranagar', 'HSR Layout', 'Jayanagar', 'Ward 151'],
    pinCodes: ['560034', '560038', '560102', '560011', '560001'],
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'jur-mcd-central',
    organizationId: 'org-mcd',
    name: 'MCD Central & Karol Bagh Zone',
    stateUt: 'Delhi',
    district: 'Central Delhi',
    cityTown: 'Delhi',
    wardNames: ['Karol Bagh', 'Ward 82', 'Connaught Place', 'Civil Lines'],
    pinCodes: ['110005', '110001', '110054'],
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'jur-bmc-west',
    organizationId: 'org-bmc',
    name: 'BMC Western Suburbs (K/West)',
    stateUt: 'Maharashtra',
    district: 'Mumbai Suburban',
    cityTown: 'Mumbai',
    wardNames: ['Andheri West', 'K/West Ward', 'Bandra West'],
    pinCodes: ['400053', '400050', '400058'],
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'jur-pmc-kothrud',
    organizationId: 'org-pmc',
    name: 'PMC Kothrud & Shivajinagar Zone',
    stateUt: 'Maharashtra',
    district: 'Pune',
    cityTown: 'Pune',
    wardNames: ['Kothrud', 'Ward 10', 'Shivajinagar'],
    pinCodes: ['411038', '411004', '411001'],
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'jur-gcc-central',
    organizationId: 'org-gcc',
    name: 'GCC T. Nagar & Central Chennai',
    stateUt: 'Tamil Nadu',
    district: 'Chennai',
    cityTown: 'Chennai',
    wardNames: ['T. Nagar', 'Ward 136', 'Adyar'],
    pinCodes: ['600017', '600020', '600001'],
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
  {
    id: 'jur-ghmc-west',
    organizationId: 'org-ghmc',
    name: 'GHMC Banjara Hills & Jubilee Hills',
    stateUt: 'Telangana',
    district: 'Hyderabad',
    cityTown: 'Hyderabad',
    wardNames: ['Banjara Hills', 'Ward 93', 'Jubilee Hills'],
    pinCodes: ['500034', '500033', '500001'],
    isActive: true,
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-01-10T08:00:00.000Z',
  },
];

function norm(value?: string): string {
  return (value ?? '').trim().toLowerCase();
}

function tokensMatch(candidate?: string, target?: string): boolean {
  const a = norm(candidate);
  const b = norm(target);
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
}

export function normalizeAuthorityLevel(
  level?: AuthorityLevel | string
): Exclude<AuthorityLevel, 'officer'> {
  if (level === 'department_head') return 'department_head';
  if (level === 'authority_officer') return 'authority_officer';
  return 'field_officer';
}

export function isFieldOfficerLevel(level?: AuthorityLevel | string): boolean {
  return normalizeAuthorityLevel(level) === 'field_officer';
}

export function isAuthorityOfficerOrHead(level?: AuthorityLevel | string): boolean {
  const normalized = normalizeAuthorityLevel(level);
  return normalized === 'authority_officer' || normalized === 'department_head';
}

export function isOrganizationVerifiedAndActive(org?: Pick<Organization, 'verificationStatus' | 'isActive'> | null): boolean {
  return Boolean(org && org.verificationStatus === 'verified' && org.isActive !== false);
}

export interface RouteComplaintInput {
  issue: {
    categoryId: string;
    stateUt?: string;
    district?: string;
    cityTown?: string;
    areaWard?: string;
    pinCode?: string;
  };
  organizations: Organization[];
  departments: Department[];
  jurisdictions?: Jurisdiction[];
  routingRules?: RoutingRule[];
  categories?: IssueCategory[];
}

function departmentSupportsCategory(department: Department, categoryId: string): boolean {
  if (department.isActive === false) return false;
  if (!Array.isArray(department.authorizedCategoryIds) || department.authorizedCategoryIds.length === 0) {
    return true;
  }
  return department.authorizedCategoryIds.includes(categoryId);
}

function pickDepartmentForCategory(
  departments: Department[],
  organizationId: string | undefined,
  categoryId: string,
  preferredDepartmentId?: string
): Department | undefined {
  const activeOrgDepts = departments.filter((d) => {
    if (d.isActive === false) return false;
    if (organizationId && d.organizationId && d.organizationId !== organizationId) return false;
    return true;
  });

  if (preferredDepartmentId) {
    const preferred = activeOrgDepts.find((d) => d.id === preferredDepartmentId);
    if (preferred && departmentSupportsCategory(preferred, categoryId)) {
      return preferred;
    }
  }

  // Prefer department scoped directly to the organization before shared global fallback departments
  const orgExact = activeOrgDepts.find(
    (d) => d.organizationId === organizationId && departmentSupportsCategory(d, categoryId)
  );
  if (orgExact) return orgExact;

  // Fallback to shared department template if organization uses default municipal wings
  return activeOrgDepts.find(
    (d) => !d.organizationId && departmentSupportsCategory(d, categoryId)
  );
}

export function routeComplaintToAuthority(input: RouteComplaintInput): ComplaintRoutingDecision {
  const {
    issue,
    organizations,
    departments,
    jurisdictions = [],
    routingRules = [],
    categories = [],
  } = input;

  const verifiedOrgById = new Map<string, Organization>();
  for (const org of organizations) {
    if (isOrganizationVerifiedAndActive(org)) {
      verifiedOrgById.set(org.id, org);
    }
  }

  const deptById = new Map<string, Department>();
  for (const dept of departments) {
    if (dept.isActive !== false) {
      deptById.set(dept.id, dept);
    }
  }

  const categoryDef = categories.find((c) => c.id === issue.categoryId);
  const issuePin = norm(issue.pinCode);
  const issueWard = norm(issue.areaWard);
  const issueCity = norm(issue.cityTown);
  const issueDistrict = norm(issue.district);
  const issueState = norm(issue.stateUt);

  // 1. Evaluate explicit active RoutingRules scoped to verified organizations & active departments
  const scoredRules: Array<{ rule: RoutingRule; score: number; reasons: string[] }> = [];
  for (const rule of routingRules) {
    if (!rule.isActive) continue;
    const org = verifiedOrgById.get(rule.organizationId);
    if (!org) continue;
    const dept = deptById.get(rule.departmentId);
    if (!dept) continue;
    if (dept.organizationId && dept.organizationId !== org.id) continue;

    if (Array.isArray(rule.categoryIds) && rule.categoryIds.length > 0 && !rule.categoryIds.includes(issue.categoryId)) {
      continue;
    }
    if (!departmentSupportsCategory(dept, issue.categoryId)) continue;

    if (rule.stateUt && issueState && !tokensMatch(rule.stateUt, issueState)) continue;
    if (rule.stateUt && !issueState) continue;

    let score = Number.isFinite(rule.priorityWeight) ? rule.priorityWeight : 10;
    const reasons: string[] = [];

    if (Array.isArray(rule.pinCodes) && rule.pinCodes.length > 0) {
      if (!issuePin || !rule.pinCodes.map(norm).includes(issuePin)) continue;
      score += 120;
      reasons.push(`PIN ${issue.pinCode}`);
    }

    if (Array.isArray(rule.wardKeywords) && rule.wardKeywords.length > 0) {
      const matchedWard = rule.wardKeywords.some((kw) => tokensMatch(kw, issueWard));
      if (!matchedWard) continue;
      score += 80;
      reasons.push(`ward ${issue.areaWard}`);
    }

    if (rule.cityTown) {
      if (!issueCity || !tokensMatch(rule.cityTown, issueCity)) continue;
      score += 50;
      reasons.push(`ULB ${issue.cityTown}`);
    }

    if (rule.district) {
      if (!issueDistrict || !tokensMatch(rule.district, issueDistrict)) continue;
      score += 30;
      reasons.push(`district ${issue.district}`);
    }

    if (rule.stateUt && issueState && tokensMatch(rule.stateUt, issueState)) {
      score += 20;
      reasons.push(`state ${issue.stateUt}`);
    }

    scoredRules.push({ rule, score, reasons });
  }

  if (scoredRules.length > 0) {
    scoredRules.sort((a, b) => b.score - a.score);
    const best = scoredRules[0];
    const org = verifiedOrgById.get(best.rule.organizationId)!;
    const dept = deptById.get(best.rule.departmentId)!;
    return {
      matched: true,
      routingStatus: 'auto_routed',
      resultingStatus: 'Under Review',
      organizationId: org.id,
      organizationName: org.name,
      departmentId: dept.id,
      departmentName: dept.departmentName,
      matchedRuleId: best.rule.id,
      reason: `Auto-routed via rule "${best.rule.name}" (${best.reasons.join(', ') || 'category match'}) to ${org.shortCode} · ${dept.departmentName}.`,
    };
  }

  // 2. Match against Jurisdictions belonging to verified organizations
  const scoredJurisdictions: Array<{ org: Organization; jur: Jurisdiction; score: number; matchedBy: string }> = [];
  for (const jur of jurisdictions) {
    if (!jur.isActive) continue;
    const org = verifiedOrgById.get(jur.organizationId);
    if (!org) continue;

    let score = 0;
    const hits: string[] = [];

    if (issuePin && Array.isArray(jur.pinCodes) && jur.pinCodes.map(norm).includes(issuePin)) {
      score += 100;
      hits.push(`PIN ${issue.pinCode}`);
    }
    if (issueWard && Array.isArray(jur.wardNames) && jur.wardNames.some((w) => tokensMatch(w, issueWard))) {
      score += 70;
      hits.push(`ward ${issue.areaWard}`);
    }
    if (issueCity && jur.cityTown && tokensMatch(jur.cityTown, issueCity)) {
      score += 45;
      hits.push(`city ${issue.cityTown}`);
    }
    if (issueDistrict && jur.district && tokensMatch(jur.district, issueDistrict)) {
      score += 25;
      hits.push(`district ${issue.district}`);
    }

    // Must match at least PIN, Ward, City, or District within the jurisdiction's State/UT (if specified)
    if (jur.stateUt && issueState && !tokensMatch(jur.stateUt, issueState)) {
      continue;
    }
    if (score > 0) {
      scoredJurisdictions.push({ org, jur, score, matchedBy: hits.join(', ') });
    }
  }

  if (scoredJurisdictions.length > 0) {
    scoredJurisdictions.sort((a, b) => b.score - a.score);
    for (const candidate of scoredJurisdictions) {
      const dept = pickDepartmentForCategory(
        departments,
        candidate.org.id,
        issue.categoryId,
        candidate.jur.departmentId || categoryDef?.defaultDepartmentId
      );
      if (dept) {
        return {
          matched: true,
          routingStatus: 'auto_routed',
          resultingStatus: 'Under Review',
          organizationId: candidate.org.id,
          organizationName: candidate.org.name,
          departmentId: dept.id,
          departmentName: dept.departmentName,
          reason: `Matched verified jurisdiction "${candidate.jur.name}" (${candidate.matchedBy}) and assigned to ${dept.departmentName}.`,
        };
      }
    }
  }

  // 3. Direct verified organization match by City/ULB + District
  const directOrgMatches = Array.from(verifiedOrgById.values())
    .map((org) => {
      if (org.stateUt && issueState && !tokensMatch(org.stateUt, issueState)) {
        return { org, score: 0 };
      }
      let score = 0;
      if (issueCity && org.cityTown && tokensMatch(org.cityTown, issueCity)) score += 60;
      if (issueDistrict && org.district && tokensMatch(org.district, issueDistrict)) score += 30;
      return { org, score };
    })
    .filter((entry) => entry.score >= 60)
    .sort((a, b) => b.score - a.score);

  for (const match of directOrgMatches) {
    const dept = pickDepartmentForCategory(
      departments,
      match.org.id,
      issue.categoryId,
      categoryDef?.defaultDepartmentId
    );
    if (dept) {
      return {
        matched: true,
        routingStatus: 'auto_routed',
        resultingStatus: 'Under Review',
        organizationId: match.org.id,
        organizationName: match.org.name,
        departmentId: dept.id,
        departmentName: dept.departmentName,
        reason: `Matched verified authority ${match.org.name} (${match.org.cityTown}) and routed to ${dept.departmentName}.`,
      };
    }
  }

  // 4. Honest unmatched fallback — never force-assign to an unrelated city/unverified org
  return {
    matched: false,
    routingStatus: 'unmatched_awaiting_routing',
    resultingStatus: 'Awaiting Authority Routing',
    reason:
      'No verified local authority organization currently covers this jurisdiction and category. Your complaint has been saved cleanly and queued for administrator routing.',
  };
}

export function computeOfficerOpenWorkload(
  issues: Pick<CivicIssue, 'assignedAuthorityId' | 'status'>[],
  officerUid: string
): number {
  const closedStates = new Set(['Resolved', 'Awaiting Citizen Confirmation', 'Verified', 'Closed', 'Rejected', 'Duplicate']);
  return issues.filter(
    (issue) => issue.assignedAuthorityId === officerUid && !closedStates.has(issue.status)
  ).length;
}

export function rankOfficersForAssignment(params: {
  officers: AuthorityMember[];
  issues: Pick<CivicIssue, 'assignedAuthorityId' | 'status'>[];
  organizationId?: string;
  departmentId: string;
}): Array<AuthorityMember & { activeWorkload: number; eligible: boolean; ineligibilityReason?: string }> {
  return params.officers
    .map((officer) => {
      const activeWorkload = computeOfficerOpenWorkload(params.issues, officer.uid);
      let eligible = true;
      let ineligibilityReason: string | undefined;

      if (!officer.isActive) {
        eligible = false;
        ineligibilityReason = 'Officer account suspended/inactive';
      } else if (officer.departmentId !== params.departmentId) {
        eligible = false;
        ineligibilityReason = 'Belongs to another department';
      } else if (
        params.organizationId &&
        officer.organizationId &&
        officer.organizationId !== params.organizationId
      ) {
        eligible = false;
        ineligibilityReason = 'Belongs to another organization';
      }

      return {
        ...officer,
        activeWorkload,
        eligible,
        ineligibilityReason,
      };
    })
    .sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      return a.activeWorkload - b.activeWorkload;
    });
}

export function evaluateClosureEligibility(params: {
  issue: Pick<CivicIssue, 'status' | 'resolvedAt'>;
  policy?: ClosurePolicy;
  confirmationWindowHours?: number;
  nowMs?: number;
}): {
  canAutoClose: boolean;
  requiresCitizenAction: boolean;
  requiresHeadApproval: boolean;
  hoursSinceResolution: number;
} {
  const policy = params.policy ?? 'citizen_or_head';
  const windowHours = params.confirmationWindowHours ?? 72;
  const nowMs = params.nowMs ?? Date.now();
  const resolvedMs = params.issue.resolvedAt ? Date.parse(params.issue.resolvedAt) : NaN;
  const hoursSinceResolution = Number.isNaN(resolvedMs)
    ? 0
    : Math.max(0, (nowMs - resolvedMs) / 3600000);

  const awaitingConfirmation =
    params.issue.status === 'Resolved' || params.issue.status === 'Awaiting Citizen Confirmation';

  return {
    canAutoClose:
      policy === 'auto_after_grace' && awaitingConfirmation && hoursSinceResolution >= windowHours,
    requiresCitizenAction: policy === 'citizen_or_head' && awaitingConfirmation,
    requiresHeadApproval: policy === 'authority_head_confirmed' && awaitingConfirmation,
    hoursSinceResolution: Math.round(hoursSinceResolution),
  };
}
