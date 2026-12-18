import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOfficerOpenWorkload,
  DEFAULT_JURISDICTIONS,
  DEFAULT_ORGANIZATIONS,
  evaluateClosureEligibility,
  normalizeAuthorityLevel,
  rankOfficersForAssignment,
  routeComplaintToAuthority,
} from './routingLogic';
import { DEFAULT_CATEGORIES, DEFAULT_DEPARTMENTS } from './civicLogic';
import type { AuthorityMember, CivicIssue, Department, Organization, RoutingRule } from '../types/civic';

test('routeComplaintToAuthority matches explicit PIN & category rule on verified org and active dept', () => {
  const customOrgs: Organization[] = [
    ...DEFAULT_ORGANIZATIONS,
    {
      id: 'org-unverified',
      name: 'Unverified Municipal Trust',
      shortCode: 'UMT',
      organizationType: 'Municipal Council',
      officialEmail: 'info@umt.in',
      stateUt: 'Karnataka',
      cityTown: 'Bengaluru',
      verificationStatus: 'pending',
      isActive: true,
      createdAt: '2026-01-10T08:00:00.000Z',
      updatedAt: '2026-01-10T08:00:00.000Z',
    },
  ];
  const rules: RoutingRule[] = [
    {
      id: 'rule-unverified',
      organizationId: 'org-unverified',
      departmentId: 'dept-roads',
      name: 'Unverified Org Rule',
      pinCodes: ['560034'],
      categoryIds: ['roads-potholes'],
      priorityWeight: 999,
      isActive: true,
      createdAt: '2026-01-10T08:00:00.000Z',
      updatedAt: '2026-01-10T08:00:00.000Z',
    },
    {
      id: 'rule-bbmp-roads',
      organizationId: 'org-bbmp',
      departmentId: 'dept-roads',
      name: 'BBMP Koramangala Roads',
      stateUt: 'Karnataka',
      cityTown: 'Bengaluru',
      pinCodes: ['560034'],
      categoryIds: ['roads-potholes'],
      priorityWeight: 100,
      isActive: true,
      createdAt: '2026-01-10T08:00:00.000Z',
      updatedAt: '2026-01-10T08:00:00.000Z',
    },
  ];

  const decision = routeComplaintToAuthority({
    issue: {
      categoryId: 'roads-potholes',
      stateUt: 'Karnataka',
      district: 'Bengaluru Urban',
      cityTown: 'Bengaluru',
      areaWard: 'Ward 151 — Koramangala',
      pinCode: '560034',
    },
    organizations: customOrgs,
    departments: DEFAULT_DEPARTMENTS,
    jurisdictions: DEFAULT_JURISDICTIONS,
    routingRules: rules,
    categories: DEFAULT_CATEGORIES,
  });

  assert.equal(decision.matched, true);
  assert.equal(decision.organizationId, 'org-bbmp');
  assert.equal(decision.departmentId, 'dept-roads');
  assert.equal(decision.routingStatus, 'auto_routed');
  assert.equal(decision.resultingStatus, 'Under Review');
  assert.equal(decision.matchedRuleId, 'rule-bbmp-roads');
});

test('routeComplaintToAuthority falls back honestly to Awaiting Authority Routing when no verified jurisdiction matches', () => {
  const decision = routeComplaintToAuthority({
    issue: {
      categoryId: 'water-supply',
      stateUt: 'Sikkim',
      district: 'Gangtok',
      cityTown: 'Gangtok',
      areaWard: 'MG Marg Ward',
      pinCode: '737101',
    },
    organizations: DEFAULT_ORGANIZATIONS,
    departments: DEFAULT_DEPARTMENTS,
    jurisdictions: DEFAULT_JURISDICTIONS,
    routingRules: [],
    categories: DEFAULT_CATEGORIES,
  });

  assert.equal(decision.matched, false);
  assert.equal(decision.routingStatus, 'unmatched_awaiting_routing');
  assert.equal(decision.resultingStatus, 'Awaiting Authority Routing');
  assert.equal(decision.organizationId, undefined);
  assert.equal(decision.departmentId, undefined);
});

test('routeComplaintToAuthority never routes into inactive departments', () => {
  const depts: Department[] = DEFAULT_DEPARTMENTS.map((d) =>
    d.id === 'dept-sanitation' ? { ...d, isActive: false } : d
  );

  const decision = routeComplaintToAuthority({
    issue: {
      categoryId: 'garbage-sanitation',
      stateUt: 'Tamil Nadu',
      district: 'Chennai',
      cityTown: 'Chennai',
      areaWard: 'Ward 136 — T. Nagar',
      pinCode: '600017',
    },
    organizations: DEFAULT_ORGANIZATIONS,
    departments: depts,
    jurisdictions: DEFAULT_JURISDICTIONS,
    categories: DEFAULT_CATEGORIES,
  });

  assert.equal(decision.matched, false);
  assert.equal(decision.resultingStatus, 'Awaiting Authority Routing');
});

test('rankOfficersForAssignment orders eligible officers by lowest active workload and flags cross-org/dept mismatches', () => {
  const officers: AuthorityMember[] = [
    {
      uid: 'off-busy',
      organizationId: 'org-bbmp',
      departmentId: 'dept-roads',
      title: 'Field Officer A',
      authorityLevel: 'field_officer',
      permissions: [],
      isActive: true,
      assignedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      uid: 'off-free',
      organizationId: 'org-bbmp',
      departmentId: 'dept-roads',
      title: 'Field Officer B',
      authorityLevel: 'field_officer',
      permissions: [],
      isActive: true,
      assignedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      uid: 'off-other-org',
      organizationId: 'org-bmc',
      departmentId: 'dept-roads',
      title: 'BMC Officer',
      authorityLevel: 'field_officer',
      permissions: [],
      isActive: true,
      assignedAt: '2026-01-01T00:00:00.000Z',
    },
  ];
  const issues: Pick<CivicIssue, 'assignedAuthorityId' | 'status'>[] = [
    { assignedAuthorityId: 'off-busy', status: 'Assigned' },
    { assignedAuthorityId: 'off-busy', status: 'In Progress' },
    { assignedAuthorityId: 'off-free', status: 'Closed' },
  ];

  assert.equal(computeOfficerOpenWorkload(issues, 'off-busy'), 2);
  assert.equal(computeOfficerOpenWorkload(issues, 'off-free'), 0);

  const ranked = rankOfficersForAssignment({
    officers,
    issues,
    organizationId: 'org-bbmp',
    departmentId: 'dept-roads',
  });
  assert.equal(ranked[0].uid, 'off-free');
  assert.equal(ranked[0].eligible, true);
  assert.equal(ranked[2].uid, 'off-other-org');
  assert.equal(ranked[2].eligible, false);
});

test('normalizeAuthorityLevel maps legacy officer to field_officer and closure policy evaluates grace window', () => {
  assert.equal(normalizeAuthorityLevel('officer'), 'field_officer');
  assert.equal(normalizeAuthorityLevel('authority_officer'), 'authority_officer');
  assert.equal(normalizeAuthorityLevel('department_head'), 'department_head');

  const nowMs = Date.parse('2026-12-18T00:00:00.000Z');
  const autoClose = evaluateClosureEligibility({
    issue: { status: 'Awaiting Citizen Confirmation', resolvedAt: '2026-12-14T00:00:00.000Z' },
    policy: 'auto_after_grace',
    confirmationWindowHours: 72,
    nowMs,
  });
  assert.equal(autoClose.canAutoClose, true);
  assert.equal(autoClose.hoursSinceResolution, 96);
});
