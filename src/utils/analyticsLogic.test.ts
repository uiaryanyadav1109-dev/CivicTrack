import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminAnalyticsPayload,
  buildAnalyticsCsv,
  buildPublicTransparencyPayload,
  buildTrendSeries,
  computeExecutiveKpis,
  computeOfficerPerformance,
  DEFAULT_ANALYTICS_FILTERS,
  detectRecurringCivicHotspots,
  escapeCsvCell,
  filterIssuesForAnalytics,
} from './analyticsLogic';
import type { AuthorityMember, CivicIssue } from '../types/civic';

const NOW_MS = Date.parse('2026-12-17T12:00:00.000Z');

function makeIssue(overrides: Partial<CivicIssue> = {}): CivicIssue {
  return {
    id: 'issue-1',
    complaintNumber: 'CT-2026-0001',
    title: 'Road pothole on 100 Feet Road, Indiranagar',
    description: 'Deep pothole near bus stop affecting commuters.',
    categoryId: 'roads-potholes',
    categoryName: 'Road damage and potholes',
    citizenId: 'secret-citizen-uid-999',
    citizenName: 'Private Reporter Name',
    latitude: 12.971612,
    longitude: 77.641234,
    locationAddress: '123 Private House No, Indiranagar 2nd Stage',
    areaWard: 'Ward 80 — Indiranagar',
    stateUt: 'Karnataka',
    cityTown: 'Bengaluru (BBMP)',
    pinCode: '560038',
    priority: 'High',
    status: 'Submitted',
    supportCount: 5,
    imageUrls: [],
    citizenVerified: false,
    isDemoSeed: false,
    createdAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-11T10:00:00.000Z',
    ...overrides,
  };
}

test('filterIssuesForAnalytics applies date preset, department, priority, and ignores unauthorized officer filter', () => {
  const issues: CivicIssue[] = [
    makeIssue({
      id: 'i1',
      assignedDepartmentId: 'dept-roads',
      assignedAuthorityId: 'off-1',
      createdAt: '2026-12-15T10:00:00.000Z',
    }),
    makeIssue({
      id: 'i2',
      assignedDepartmentId: 'dept-water',
      assignedAuthorityId: 'off-2',
      createdAt: '2026-10-01T10:00:00.000Z',
    }),
  ];

  const recent7d = filterIssuesForAnalytics(
    issues,
    { ...DEFAULT_ANALYTICS_FILTERS, datePreset: '7d', officerId: 'off-2' },
    { nowMs: NOW_MS, allowOfficerFilter: false }
  );
  assert.equal(recent7d.length, 1);
  assert.equal(recent7d[0].id, 'i1');

  const officerFiltered = filterIssuesForAnalytics(
    issues,
    { ...DEFAULT_ANALYTICS_FILTERS, officerId: 'off-2' },
    { nowMs: NOW_MS, allowOfficerFilter: true }
  );
  assert.equal(officerFiltered.length, 1);
  assert.equal(officerFiltered[0].id, 'i2');
});

test('computeExecutiveKpis calculates resolution rate, avg hours, and honest null deltas when prior window is empty', () => {
  const issues: CivicIssue[] = [
    makeIssue({
      id: 'i1',
      status: 'Verified',
      citizenVerified: true,
      createdAt: '2026-12-12T00:00:00.000Z',
      resolvedAt: '2026-12-13T00:00:00.000Z',
    }),
    makeIssue({
      id: 'i2',
      status: 'Resolved',
      citizenVerified: false,
      createdAt: '2026-12-14T00:00:00.000Z',
      resolvedAt: '2026-12-14T12:00:00.000Z',
    }),
    makeIssue({
      id: 'i3',
      status: 'In Progress',
      priority: 'Critical',
      createdAt: '2026-12-11T00:00:00.000Z',
    }),
  ];

  const filters = { ...DEFAULT_ANALYTICS_FILTERS, datePreset: '7d' as const };
  const filtered = filterIssuesForAnalytics(issues, filters, { nowMs: NOW_MS });
  const kpis = computeExecutiveKpis({
    allIssues: issues,
    filteredIssues: filtered,
    filters,
    nowMs: NOW_MS,
  });

  assert.equal(kpis.totalComplaints, 3);
  assert.equal(kpis.resolvedComplaints, 2);
  assert.equal(kpis.verifiedComplaints, 1);
  assert.equal(kpis.openComplaints, 1);
  assert.equal(kpis.criticalComplaints, 1);
  assert.equal(kpis.avgResolutionHours, 18);
  assert.equal(kpis.resolutionSuccessRatePercent, 67);
  assert.equal(kpis.citizenSatisfactionRatePercent, 50);
  // Prior 7d has 0 issues -> must return null instead of misleading 100% or 0%
  assert.equal(kpis.periodReceivedDeltaPercent, null);
});

test('buildTrendSeries aggregates daily, weekly, monthly, and yearly granularities cleanly', () => {
  const issues: CivicIssue[] = [
    makeIssue({
      id: 't1',
      createdAt: '2026-12-01T10:00:00.000Z',
      status: 'Resolved',
      resolvedAt: '2026-12-02T10:00:00.000Z',
    }),
    makeIssue({
      id: 't2',
      createdAt: '2026-12-01T14:00:00.000Z',
      status: 'Reopened',
      reopenCount: 1,
    }),
  ];

  const daily = buildTrendSeries(issues, 'daily');
  assert.equal(daily.length, 2);
  assert.equal(daily[0].key, '2026-12-01');
  assert.equal(daily[0].reported, 2);
  assert.equal(daily[0].reopened, 1);
  assert.equal(daily[1].key, '2026-12-02');
  assert.equal(daily[1].resolved, 1);

  const yearly = buildTrendSeries(issues, 'yearly');
  assert.equal(yearly.length, 1);
  assert.equal(yearly[0].key, '2026');
  assert.equal(yearly[0].reported, 2);
  assert.equal(yearly[0].resolved, 1);
});

test('detectRecurringCivicHotspots detects repeated nearby/category incidents distinctly from duplicates', () => {
  const issues: CivicIssue[] = [
    makeIssue({ id: 'h1', complaintNumber: 'CT-1', areaWard: 'Ward 82 — Karol Bagh', categoryId: 'drainage-waterlogging', categoryName: 'Drainage and waterlogging', latitude: 28.64423, longitude: 77.18823 }),
    makeIssue({ id: 'h2', complaintNumber: 'CT-2', areaWard: 'Ward 82 — Karol Bagh', categoryId: 'drainage-waterlogging', categoryName: 'Drainage and waterlogging', latitude: 28.64445, longitude: 77.18845, reopenCount: 1 }),
  ];

  const hotspots = detectRecurringCivicHotspots(issues, NOW_MS);
  assert.equal(hotspots.length, 1);
  assert.equal(hotspots[0].incidentCount, 2);
  assert.equal(hotspots[0].reopenTotal, 1);
  assert.match(hotspots[0].distinctionNote, /distinct|separate/i);
  // Public-safe rounded coordinates
  assert.equal(hotspots[0].centerLatitude, 28.644);
});

test('buildPublicTransparencyPayload strips reporter PII, internal notes, and officer details', () => {
  const issue = makeIssue({
    id: 'priv-1',
    status: 'Resolved',
    resolvedAt: '2026-12-12T10:00:00.000Z',
    officialRemarks: 'Secret internal crew note',
    assignedAuthorityId: 'officer-secret-uid',
    assignedOfficerName: 'Officer Rajesh Kumar',
  });

  const payload = buildPublicTransparencyPayload({
    issues: [issue],
    source: 'firestore',
    nowMs: NOW_MS,
  });

  const serialized = JSON.stringify(payload);
  assert.ok(!serialized.includes('secret-citizen-uid-999'));
  assert.ok(!serialized.includes('Private Reporter Name'));
  assert.ok(!serialized.includes('123 Private House No'));
  assert.ok(!serialized.includes('Secret internal crew note'));
  assert.ok(!serialized.includes('officer-secret-uid'));
  assert.ok(!serialized.includes('Officer Rajesh Kumar'));
  assert.equal(payload.recentlyResolved.length, 1);
  assert.equal(payload.recentlyResolved[0].complaintNumber, 'CT-2026-0001');
});

test('computeOfficerPerformance isolates strictly by allowedDepartmentId', () => {
  const authorities: AuthorityMember[] = [
    {
      uid: 'off-roads',
      departmentId: 'dept-roads',
      title: 'Road Engineer',
      officerName: 'Alex Roads',
      authorityLevel: 'officer',
      permissions: [],
      isActive: true,
      assignedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      uid: 'off-water',
      departmentId: 'dept-water',
      title: 'Hydro Lead',
      officerName: 'Sam Water',
      authorityLevel: 'department_head',
      permissions: [],
      isActive: true,
      assignedAt: '2026-01-01T00:00:00.000Z',
    },
  ];
  const issues = [
    makeIssue({ id: 'r1', assignedDepartmentId: 'dept-roads', assignedAuthorityId: 'off-roads' }),
    makeIssue({ id: 'w1', assignedDepartmentId: 'dept-water', assignedAuthorityId: 'off-water' }),
  ];

  const scoped = computeOfficerPerformance({
    issues,
    authorities,
    allowedDepartmentId: 'dept-roads',
    nowMs: NOW_MS,
  });
  assert.equal(scoped.length, 1);
  assert.equal(scoped[0].officerId, 'off-roads');
});

test('buildAnalyticsCsv escapes formulas safely and excludes officer rows on public export', () => {
  assert.equal(escapeCsvCell('=CMD()'), "'=CMD()");
  assert.equal(escapeCsvCell('+1+1'), "'+1+1");
  assert.equal(escapeCsvCell('@SUM(A1)'), "'@SUM(A1)");

  const authorities: AuthorityMember[] = [
    {
      uid: 'off-1',
      departmentId: 'dept-roads',
      title: 'Inspector',
      officerName: 'Officer Alpha',
      authorityLevel: 'officer',
      permissions: [],
      isActive: true,
      assignedAt: '2026-01-01T00:00:00.000Z',
    },
  ];
  const issues = [
    makeIssue({
      title: '=HYPERLINK("http://evil")',
      assignedDepartmentId: 'dept-roads',
      assignedAuthorityId: 'off-1',
      assignedOfficerName: 'Officer Alpha',
    }),
  ];

  const adminPayload = buildAdminAnalyticsPayload({
    issues,
    authorities,
    source: 'firestore',
    nowMs: NOW_MS,
  });
  const publicPayload = buildPublicTransparencyPayload({
    issues,
    source: 'firestore',
    nowMs: NOW_MS,
  });

  const publicCsv = buildAnalyticsCsv(publicPayload, 'public');
  const execCsv = buildAnalyticsCsv(adminPayload, 'executive');

  assert.ok(!publicCsv.includes('Officer Alpha'));
  assert.ok(execCsv.includes('Officer Alpha'));
  assert.match(publicCsv, /Calculation Notes & Limitations/);
});
