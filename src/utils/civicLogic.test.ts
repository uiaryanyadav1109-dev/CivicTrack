import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canTransitionStatus,
  computeCivicAnalytics,
  computeDescriptionQualityScore,
  DEMONSTRATION_ISSUES,
  generateComplaintNumber,
  getCategoryPromptHints,
  isIssueOverdue,
  validateReportStep,
} from './civicLogic';

test('generateComplaintNumber produces blueprint-compliant IDs', () => {
  const id = generateComplaintNumber(new Date('2026-12-17T00:00:00Z'), 'AB12CD');
  assert.match(id, /^CT-2026-[A-Z0-9]{4,8}$/);
  assert.equal(id, 'CT-2026-AB12CD');
});

test('canTransitionStatus blocks citizens from resolving or bypassing authority workflow', () => {
  const citizenResolve = canTransitionStatus({
    role: 'citizen',
    currentStatus: 'Submitted',
    nextStatus: 'Resolved',
    isIssueOwner: true,
  });
  assert.equal(citizenResolve.allowed, false);

  const citizenVerify = canTransitionStatus({
    role: 'citizen',
    currentStatus: 'Resolved',
    nextStatus: 'Verified',
    isIssueOwner: true,
  });
  assert.equal(citizenVerify.allowed, true);

  const nonOwnerVerify = canTransitionStatus({
    role: 'citizen',
    currentStatus: 'Resolved',
    nextStatus: 'Verified',
    isIssueOwner: false,
  });
  assert.equal(nonOwnerVerify.allowed, false);
});

test('canTransitionStatus locks Verified and Closed issues from non-admin modification', () => {
  const authEdit = canTransitionStatus({
    role: 'authority',
    authorityLevel: 'authority_officer',
    currentStatus: 'Verified',
    nextStatus: 'In Progress',
    isIssueOwner: false,
  });
  assert.equal(authEdit.allowed, false);

  const authClosedEdit = canTransitionStatus({
    role: 'authority',
    authorityLevel: 'department_head',
    currentStatus: 'Closed',
    nextStatus: 'Reopened',
    isIssueOwner: false,
  });
  assert.equal(authClosedEdit.allowed, false);

  const adminOverride = canTransitionStatus({
    role: 'admin',
    currentStatus: 'Verified',
    nextStatus: 'Reopened',
    isIssueOwner: false,
  });
  assert.equal(adminOverride.allowed, true);
});

test('canTransitionStatus enforces field_officer vs authority_officer vs citizen workflow boundaries', () => {
  // Field officer cannot reject intake complaints
  const fieldReject = canTransitionStatus({
    role: 'authority',
    authorityLevel: 'field_officer',
    currentStatus: 'Assigned',
    nextStatus: 'Rejected',
    isIssueOwner: false,
    remarks: 'Invalid complaint details provided.',
  });
  assert.equal(fieldReject.allowed, false);

  // Field officer can report Unable to Resolve with reason, blocked without reason
  assert.equal(
    canTransitionStatus({
      role: 'authority',
      authorityLevel: 'field_officer',
      currentStatus: 'In Progress',
      nextStatus: 'Unable to Resolve',
      isIssueOwner: false,
      remarks: 'bad',
    }).allowed,
    false
  );
  assert.equal(
    canTransitionStatus({
      role: 'authority',
      authorityLevel: 'field_officer',
      currentStatus: 'In Progress',
      nextStatus: 'Unable to Resolve',
      isIssueOwner: false,
      remarks: 'Requires heavy storm sewer machinery from PWD contractor.',
    }).allowed,
    true
  );

  // Citizen can respond to Awaiting Citizen Information and close/reopen Resolved/Awaiting Citizen Confirmation
  assert.equal(
    canTransitionStatus({
      role: 'citizen',
      currentStatus: 'Awaiting Citizen Information',
      nextStatus: 'Under Review',
      isIssueOwner: true,
    }).allowed,
    true
  );
  assert.equal(
    canTransitionStatus({
      role: 'citizen',
      currentStatus: 'Awaiting Citizen Confirmation',
      nextStatus: 'Closed',
      isIssueOwner: true,
    }).allowed,
    true
  );
});

test('isIssueOverdue evaluates SLA by priority correctly', () => {
  const now = Date.parse('2026-12-18T00:00:00.000Z');
  assert.equal(
    isIssueOverdue(
      { status: 'Submitted', priority: 'Critical', createdAt: '2026-12-14T00:00:00.000Z' },
      now
    ),
    true
  );
  assert.equal(
    isIssueOverdue(
      { status: 'Resolved', priority: 'Critical', createdAt: '2026-12-10T00:00:00.000Z' },
      now
    ),
    false
  );
});

test('computeCivicAnalytics aggregates totals, categories, and resolution rate accurately', () => {
  const now = Date.parse('2026-12-18T00:00:00.000Z');
  const summary = computeCivicAnalytics(DEMONSTRATION_ISSUES, now);
  assert.equal(summary.total, 6);
  assert.equal(summary.resolved, 2);
  assert.equal(summary.verified, 1);
  assert.equal(summary.inProgress, 1);
  assert.equal(summary.resolutionRatePercent, 33);
  assert.ok(summary.byCategory.length >= 5);
});

test('validateReportStep enforces 5-step photo-first wizard rules without silent fallback', () => {
  const step1Fail = validateReportStep(1, {
    title: '',
    priority: 'High',
    categoryId: '',
    description: '',
    locationAddress: '',
    areaWard: '',
    latitude: null,
    longitude: null,
  });
  assert.equal(step1Fail.valid, false);
  assert.ok(step1Fail.errors.categoryId);

  const step3Fail = validateReportStep(3, {
    title: 'Bad',
    priority: 'High',
    categoryId: 'streetlights',
    description: 'Too short',
    locationAddress: '',
    areaWard: '',
    latitude: null,
    longitude: null,
  });
  assert.equal(step3Fail.valid, false);
  assert.ok(step3Fail.errors.title);
  assert.ok(step3Fail.errors.description);

  const step4Fail = validateReportStep(4, {
    title: 'Broken streetlight on 80 Feet Road',
    priority: 'High',
    categoryId: 'streetlights',
    description: 'Lamp has been dark for three nights near Koramangala BDA complex.',
    locationAddress: '80 Feet Road, Koramangala',
    areaWard: 'Ward 151 — Koramangala',
    pinCode: '56003',
    latitude: null,
    longitude: null,
  });
  assert.equal(step4Fail.valid, false);
  assert.ok(step4Fail.errors.pinCode);
  assert.ok(step4Fail.errors.coordinates);
});

test('getCategoryPromptHints and computeDescriptionQualityScore guide actionable complaints', () => {
  const roadHints = getCategoryPromptHints('roads-potholes');
  assert.equal(roadHints.photoShots.length, 3);
  assert.ok(roadHints.detailChecklist.length >= 2);

  const fallbackHints = getCategoryPromptHints('other-civic');
  assert.equal(fallbackHints.photoShots.length, 3);

  const weak = computeDescriptionQualityScore({
    title: 'Bad',
    description: 'Short',
    photoCount: 0,
    hasCoordinates: false,
  });
  assert.equal(weak.tier, 'Basic');
  assert.ok(weak.missingTips.length >= 3);

  const strong = computeDescriptionQualityScore({
    title: 'Deep sunken pothole near Sony World Signal',
    description:
      'A wide sunken asphalt patch next to the stormwater grate forces two-wheelers to swerve sharply every evening.',
    photoCount: 2,
    hasCoordinates: true,
    whenStarted: '2_3_days',
  });
  assert.equal(strong.score, 100);
  assert.equal(strong.tier, 'Actionable');
  assert.equal(strong.missingTips.length, 0);
});
