import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AuthorityOpError,
  authorizeAuthorityIssueAction,
  validateAdminDepartmentMutation,
  validateAssignmentRequest,
  validateEscalationSubmission,
  validateInspectionSubmission,
  validatePlatformSettingsInput,
  validateStatusAndPriorityUpdate,
} from './authorityOps';
import type { AuthorityMember, CivicIssue, Department } from '../src/types/civic';

const roadsDept: Department = {
  id: 'dept-roads',
  departmentName: 'Roads & Civil Engineering',
  description: 'Roads and bridges',
  contactEmail: 'roads@civictrack.city',
  isActive: true,
  authorizedCategoryIds: ['roads-potholes'],
  createdAt: '2026-01-01T00:00:00.000Z',
};

const roadsOfficer: AuthorityMember = {
  uid: 'officer-roads-1',
  departmentId: 'dept-roads',
  title: 'Civil Inspector',
  officerName: 'Elena Vance',
  authorityLevel: 'officer',
  permissions: [],
  isActive: true,
  assignedAt: '2026-01-01T00:00:00.000Z',
};

const waterOfficer: AuthorityMember = {
  uid: 'officer-water-1',
  departmentId: 'dept-water',
  title: 'Hydrology Tech',
  officerName: 'Marcus Reed',
  authorityLevel: 'officer',
  permissions: [],
  isActive: true,
  assignedAt: '2026-01-01T00:00:00.000Z',
};

const roadIssue: CivicIssue = {
  id: 'issue-roads-1',
  complaintNumber: 'CT-2026-9001',
  title: 'Collapsed curb asphalt',
  description: 'Asphalt edge crumbled near transit stop.',
  categoryId: 'roads-potholes',
  categoryName: 'Roads & Potholes',
  citizenId: 'citizen-99',
  citizenName: 'Sam',
  latitude: 37.77,
  longitude: -122.41,
  locationAddress: '500 Oak St',
  areaWard: 'Ward 1 — Downtown',
  priority: 'High',
  status: 'Under Review',
  assignedDepartmentId: 'dept-roads',
  assignedDepartmentName: 'Roads & Civil Engineering',
  supportCount: 2,
  imageUrls: [],
  citizenVerified: false,
  isDemoSeed: false,
  createdAt: '2026-12-15T10:00:00.000Z',
  updatedAt: '2026-12-15T10:00:00.000Z',
};

test('Blocks citizen role escalation on authority operations', () => {
  assert.throws(
    () =>
      authorizeAuthorityIssueAction({
        actor: { uid: 'cit-1', role: 'citizen', isActive: true },
        issue: roadIssue,
      }),
    (err: unknown) => err instanceof AuthorityOpError && err.statusCode === 403
  );
});

test('Enforces strict department isolation between departments', () => {
  assert.throws(
    () =>
      authorizeAuthorityIssueAction({
        actor: { uid: 'auth-w', role: 'authority', departmentId: 'dept-water', authorityLevel: 'department_head' },
        issue: roadIssue,
      }),
    (err: unknown) => err instanceof AuthorityOpError && err.statusCode === 403
  );
});

test('Blocks regular field officer from reassigning complaints and blocks cross-department officer assignment', () => {
  assert.throws(
    () =>
      validateAssignmentRequest({
        actor: { uid: 'off-r', role: 'authority', departmentId: 'dept-roads', authorityLevel: 'officer' },
        issue: roadIssue,
        department: roadsDept,
        officer: roadsOfficer,
      }),
    (err: unknown) => err instanceof AuthorityOpError && err.statusCode === 403
  );

  assert.throws(
    () =>
      validateAssignmentRequest({
        actor: { uid: 'head-r', role: 'authority', departmentId: 'dept-roads', authorityLevel: 'department_head' },
        issue: roadIssue,
        department: roadsDept,
        officer: waterOfficer,
      }),
    (err: unknown) => err instanceof AuthorityOpError && err.statusCode === 400
  );

  const ok = validateAssignmentRequest({
    actor: { uid: 'head-r', role: 'authority', departmentId: 'dept-roads', authorityLevel: 'department_head' },
    issue: roadIssue,
    department: roadsDept,
    officer: roadsOfficer,
    inspectionDeadline: '2026-12-20T12:00:00.000Z',
    assignmentNote: 'Inspect drainage under curb slab.',
  });
  assert.equal(ok.assignedOfficerId, 'officer-roads-1');
});

test('Requires justification on priority override and after-repair photo on resolution', () => {
  assert.throws(
    () =>
      validateStatusAndPriorityUpdate({
        actor: { uid: 'off-r', role: 'authority', departmentId: 'dept-roads', authorityLevel: 'officer' },
        issue: roadIssue,
        nextStatus: 'In Progress',
        nextPriority: 'Critical',
        officialRemarks: 'Crews en route.',
        priorityOverrideReason: '',
      }),
    (err: unknown) => err instanceof AuthorityOpError && err.statusCode === 400
  );

  assert.throws(
    () =>
      validateStatusAndPriorityUpdate({
        actor: { uid: 'off-r', role: 'authority', departmentId: 'dept-roads', authorityLevel: 'officer' },
        issue: roadIssue,
        nextStatus: 'Resolved',
        nextPriority: 'High',
        officialRemarks: 'Patched pothole.',
        resolutionDescription: 'Completed full hot-mix asphalt repair.',
        afterImageUrl: '',
      }),
    (err: unknown) => err instanceof AuthorityOpError && err.statusCode === 400
  );

  const validResolve = validateStatusAndPriorityUpdate({
    actor: { uid: 'off-r', role: 'authority', departmentId: 'dept-roads', authorityLevel: 'officer' },
    issue: roadIssue,
    nextStatus: 'Resolved',
    nextPriority: 'Critical',
    priorityOverrideReason: 'Adjacent to school bus lane creating immediate risk.',
    officialRemarks: 'Repaired and inspected.',
    resolutionDescription: 'Replaced damaged curb section and compacted hot-mix asphalt.',
    afterImageUrl: '/api/uploads/12345678-1234-1234-1234-123456789012.jpg',
  });
  assert.equal(validResolve.nextStatus, 'Resolved');
  assert.equal(validResolve.priorityChanged, true);
});

test('Completing inspection never automatically marks issue resolved', () => {
  const insp = validateInspectionSubmission({
    actor: { uid: 'off-r', role: 'authority', departmentId: 'dept-roads', authorityLevel: 'officer' },
    issue: roadIssue,
    mode: 'complete',
    findings: 'Sub-base erosion detected beneath 1.4m slab.',
    locationObservations: 'Adjacent inlet shows minor silt buildup.',
    recommendedNextAction: 'Dispatch heavy asphalt crew.',
  });
  assert.equal(insp.status, 'completed');
  assert.equal(insp.marksIssueResolved, false);
});

test('Admin department deletion guard & platform settings validation', () => {
  assert.throws(
    () =>
      validateAdminDepartmentMutation({
        actor: { uid: 'admin-1', role: 'admin' },
        action: 'delete',
        departmentId: 'dept-roads',
        issues: [roadIssue],
      }),
    (err: unknown) => err instanceof AuthorityOpError && err.statusCode === 400
  );

  assert.throws(
    () =>
      validateEscalationSubmission({
        actor: { uid: 'off-r', role: 'authority', departmentId: 'dept-roads', authorityLevel: 'officer' },
        issue: { ...roadIssue, status: 'Resolved' },
        level: 2,
        reason: 'Already fixed',
      }),
    (err: unknown) => err instanceof AuthorityOpError && err.statusCode === 400
  );

  const settings = validatePlatformSettingsInput(
    { uid: 'admin-1', role: 'admin' },
    {
      criticalSlaHours: 24,
      highSlaHours: 72,
      mediumSlaHours: 168,
      lowSlaHours: 336,
      inactivityEscalationHours: 48,
      repeatedReopenThreshold: 2,
      autoEscalateCriticalAfterHours: 6,
      notifyOnAssignment: true,
      notifyOnEscalation: true,
      notifyOnResolution: true,
      notifyOnReopen: true,
    }
  );
  assert.equal(settings.criticalSlaHours, 24);
  assert.equal(settings.id, 'global');
});
