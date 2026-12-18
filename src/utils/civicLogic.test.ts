import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canTransitionStatus,
  computeCivicAnalytics,
  DEMONSTRATION_ISSUES,
  generateComplaintNumber,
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

test('canTransitionStatus locks Verified issues from non-admin modification', () => {
  const authEdit = canTransitionStatus({
    role: 'authority',
    currentStatus: 'Verified',
    nextStatus: 'In Progress',
    isIssueOwner: false,
  });
  assert.equal(authEdit.allowed, false);

  const adminOverride = canTransitionStatus({
    role: 'admin',
    currentStatus: 'Verified',
    nextStatus: 'Reopened',
    isIssueOwner: false,
  });
  assert.equal(adminOverride.allowed, true);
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
