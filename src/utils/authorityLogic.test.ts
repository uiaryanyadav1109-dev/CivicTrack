import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAssignOfficerToDepartment,
  canDepartmentBeDeleted,
  canDepartmentHandleCategory,
  computeAuthorityMetrics,
  DEFAULT_PLATFORM_SETTINGS,
  evaluateEscalationTriggers,
  isAuthorityWithinDepartment,
  isIssueOverdueWithSettings,
} from './authorityLogic';
import type { AuthorityMember, CivicIssue, Department, InspectionRecord } from '../types/civic';

function makeIssue(overrides: Partial<CivicIssue> = {}): CivicIssue {
  return {
    id: 'issue-1',
    complaintNumber: 'CT-2026-0001',
    title: 'Collapsed storm drain grating',
    description: 'Grating collapsed near pedestrian crosswalk.',
    categoryId: 'drainage-waterlogging',
    categoryName: 'Drainage and waterlogging',
    citizenId: 'citizen-1',
    citizenName: 'Aarav Sharma',
    latitude: 28.6448,
    longitude: 77.1888,
    locationAddress: 'Ajmal Khan Road, Karol Bagh, Delhi',
    areaWard: 'Ward 82 — Karol Bagh',
    stateUt: 'Delhi',
    cityTown: 'Municipal Corporation of Delhi (MCD)',
    pinCode: '110005',
    priority: 'High',
    status: 'Assigned',
    assignedDepartmentId: 'dept-water',
    assignedDepartmentName: 'Water Supply & Drainage Department',
    supportCount: 4,
    imageUrls: [],
    citizenVerified: false,
    isDemoSeed: false,
    createdAt: '2026-12-10T00:00:00.000Z',
    updatedAt: '2026-12-10T12:00:00.000Z',
    ...overrides,
  };
}

test('computeAuthorityMetrics calculates all 8 operational KPIs accurately', () => {
  const nowMs = Date.parse('2026-12-17T12:00:00.000Z');
  const issues: CivicIssue[] = [
    makeIssue({ id: 'i1', status: 'Assigned', priority: 'Critical', createdAt: '2026-12-12T00:00:00.000Z' }), // overdue (>48h) & newly assigned
    makeIssue({ id: 'i2', status: 'In Progress', priority: 'Medium', createdAt: '2026-12-16T00:00:00.000Z' }),
    makeIssue({
      id: 'i3',
      status: 'Resolved',
      priority: 'High',
      createdAt: '2026-12-10T00:00:00.000Z',
      resolvedAt: '2026-12-11T00:00:00.000Z',
    }),
    makeIssue({
      id: 'i4',
      status: 'Submitted',
      assignedDepartmentId: undefined,
      assignedDepartmentName: undefined,
    }), // unassigned queue
    makeIssue({
      id: 'i5',
      assignedDepartmentId: 'dept-roads',
      status: 'Assigned',
    }), // other department - must be excluded from dept-water
  ];

  const inspections: InspectionRecord[] = [
    {
      id: 'insp-1',
      issueId: 'i2',
      departmentId: 'dept-water',
      officerId: 'off-1',
      officerName: 'Officer Sam',
      scheduledAt: '2026-12-18T10:00:00.000Z',
      status: 'scheduled',
      evidenceUrls: [],
      createdAt: '2026-12-16T10:00:00.000Z',
      updatedAt: '2026-12-16T10:00:00.000Z',
    },
    {
      id: 'insp-other',
      issueId: 'i5',
      departmentId: 'dept-roads',
      officerId: 'off-2',
      officerName: 'Officer Pat',
      scheduledAt: '2026-12-18T10:00:00.000Z',
      status: 'scheduled',
      evidenceUrls: [],
      createdAt: '2026-12-16T10:00:00.000Z',
      updatedAt: '2026-12-16T10:00:00.000Z',
    },
  ];

  const metrics = computeAuthorityMetrics({
    issues,
    inspections,
    departmentId: 'dept-water',
    settings: DEFAULT_PLATFORM_SETTINGS,
    nowMs,
  });

  assert.equal(metrics.totalAssigned, 3);
  assert.equal(metrics.newlyAssigned, 1);
  assert.equal(metrics.pendingInspections, 1);
  assert.equal(metrics.inProgress, 1);
  assert.equal(metrics.criticalCount, 1);
  assert.equal(metrics.overdueCount, 1);
  assert.equal(metrics.resolvedCount, 1);
  assert.equal(metrics.avgResolutionHours, 24);
  assert.equal(metrics.unassignedInQueue, 1);
});

test('evaluateEscalationTriggers detects critical unreviewed, SLA overdue, repeated reopen, and inactivity', () => {
  const nowMs = Date.parse('2026-12-17T12:00:00.000Z');
  const issues: CivicIssue[] = [
    makeIssue({
      id: 'crit-unreviewed',
      status: 'Submitted',
      priority: 'Critical',
      createdAt: '2026-12-16T20:00:00.000Z', // 16h ago >= 12h
    }),
    makeIssue({
      id: 'reopened-twice',
      status: 'Reopened',
      priority: 'Medium',
      reopenCount: 2,
      createdAt: '2026-12-15T12:00:00.000Z',
    }),
    makeIssue({
      id: 'sla-breached',
      status: 'In Progress',
      priority: 'High',
      createdAt: '2026-12-09T00:00:00.000Z', // > 120h
      updatedAt: '2026-12-17T00:00:00.000Z',
    }),
    makeIssue({
      id: 'idle-issue',
      status: 'Assigned',
      priority: 'Low',
      createdAt: '2026-12-13T00:00:00.000Z', // 108h (<360h SLA), idle 108h (>=72h)
      updatedAt: '2026-12-13T00:00:00.000Z',
    }),
  ];

  const triggers = evaluateEscalationTriggers(issues, DEFAULT_PLATFORM_SETTINGS, nowMs);
  assert.equal(triggers.length, 4);
  assert.ok(triggers.some((t) => t.issueId === 'crit-unreviewed' && t.triggerType === 'critical_unreviewed'));
  assert.ok(triggers.some((t) => t.issueId === 'reopened-twice' && t.triggerType === 'repeated_reopen'));
  assert.ok(triggers.some((t) => t.issueId === 'sla-breached' && t.triggerType === 'sla_overdue'));
  assert.ok(triggers.some((t) => t.issueId === 'idle-issue' && t.triggerType === 'prolonged_inactivity'));
});

test('isIssueOverdueWithSettings respects custom SLA configuration', () => {
  const nowMs = Date.parse('2026-12-17T12:00:00.000Z');
  const issue = makeIssue({
    priority: 'Critical',
    status: 'In Progress',
    createdAt: '2026-12-16T00:00:00.000Z', // 36h old
  });
  assert.equal(isIssueOverdueWithSettings(issue, DEFAULT_PLATFORM_SETTINGS, nowMs), false);
  assert.equal(
    isIssueOverdueWithSettings(issue, { ...DEFAULT_PLATFORM_SETTINGS, criticalSlaHours: 24 }, nowMs),
    true
  );
});

test('Department isolation, category authorization, officer matching, and safe deletion checks work', () => {
  const dept: Department = {
    id: 'dept-roads',
    departmentName: 'Roads & Infrastructure Department',
    description: 'Roads',
    contactEmail: 'roads-infra@civictrack.in',
    municipalityType: 'Municipal Corporation',
    isActive: true,
    authorizedCategoryIds: ['roads-potholes', 'footpaths-pedestrian'],
    createdAt: '2026-01-01T00:00:00.000Z',
  };
  assert.equal(canDepartmentHandleCategory(dept, 'roads-potholes').allowed, true);
  assert.equal(canDepartmentHandleCategory(dept, 'streetlights').allowed, false);
  assert.equal(canDepartmentHandleCategory({ ...dept, isActive: false }, 'roads-potholes').allowed, false);

  const officer: AuthorityMember = {
    uid: 'off-roads',
    departmentId: 'dept-roads',
    title: 'Field Engineer',
    authorityLevel: 'officer',
    permissions: [],
    isActive: true,
    assignedAt: '2026-01-01T00:00:00.000Z',
  };
  assert.equal(canAssignOfficerToDepartment(officer, 'dept-roads').allowed, true);
  assert.equal(canAssignOfficerToDepartment(officer, 'dept-water').allowed, false);
  assert.equal(canAssignOfficerToDepartment({ ...officer, isActive: false }, 'dept-roads').allowed, false);

  assert.equal(
    isAuthorityWithinDepartment({ role: 'authority', actorDepartmentId: 'dept-roads', targetDepartmentId: 'dept-roads' }),
    true
  );
  assert.equal(
    isAuthorityWithinDepartment({ role: 'authority', actorDepartmentId: 'dept-roads', targetDepartmentId: 'dept-water' }),
    false
  );
  assert.equal(
    isAuthorityWithinDepartment({ role: 'citizen', actorDepartmentId: 'dept-roads', targetDepartmentId: 'dept-roads' }),
    false
  );

  const deletionCheck = canDepartmentBeDeleted('dept-water', [makeIssue({ assignedDepartmentId: 'dept-water' })]);
  assert.equal(deletionCheck.allowed, false);
  assert.equal(deletionCheck.referencedCount, 1);
  assert.equal(canDepartmentBeDeleted('dept-unused', [makeIssue({ assignedDepartmentId: 'dept-water' })]).allowed, true);
});
