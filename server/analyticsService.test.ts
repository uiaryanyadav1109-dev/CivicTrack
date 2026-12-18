import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AnalyticsQueryError,
  getAuthorizedAnalyticsService,
  getPublicAnalyticsService,
  getTrendsAnalyticsService,
  invalidateAnalyticsCache,
  parseAnalyticsFiltersFromQuery,
  type AnalyticsDataset,
} from './analyticsService';
import { DEFAULT_CATEGORIES, DEFAULT_DEPARTMENTS } from '../src/utils/civicLogic';
import { DEFAULT_PLATFORM_SETTINGS } from '../src/utils/authorityLogic';
import type { CivicIssue } from '../src/types/civic';

const NOW_MS = Date.parse('2026-12-17T12:00:00.000Z');

const sampleIssues: CivicIssue[] = [
  {
    id: 'a1',
    complaintNumber: 'CT-2026-1001',
    title: 'Blocked sewer line near MG Road junction',
    description: 'Overflowing storm drain creating traffic risk.',
    categoryId: 'drainage-waterlogging',
    categoryName: 'Drainage and waterlogging',
    citizenId: 'citizen-uid-secret',
    citizenName: 'Priya Nair',
    latitude: 12.975123,
    longitude: 77.605234,
    locationAddress: '742 Private Residency Road Flat 9',
    areaWard: 'Ward 111 — Shanthala Nagar',
    stateUt: 'Karnataka',
    cityTown: 'Bengaluru (BBMP)',
    pinCode: '560001',
    priority: 'Critical',
    status: 'In Progress',
    assignedDepartmentId: 'dept-water',
    assignedDepartmentName: 'Water Supply & Drainage Department',
    assignedAuthorityId: 'off-water-1',
    assignedOfficerName: 'Officer Water Lead',
    officialRemarks: 'Internal repair crew dispatched with super-sucker tanker.',
    supportCount: 14,
    imageUrls: [],
    citizenVerified: false,
    isDemoSeed: false,
    createdAt: '2026-12-14T08:00:00.000Z',
    updatedAt: '2026-12-16T08:00:00.000Z',
  },
  {
    id: 'a2',
    complaintNumber: 'CT-2026-1002',
    title: 'Sinkhole repair completed on FC Road',
    description: 'Pavement collapsed near PMPL bus shelter.',
    categoryId: 'roads-potholes',
    categoryName: 'Road damage and potholes',
    citizenId: 'citizen-uid-secret-2',
    citizenName: 'Siddharth Deshpande',
    latitude: 18.521234,
    longitude: 73.841123,
    locationAddress: '99 Private Lane Deccan',
    areaWard: 'Ward 14 — Deccan Gymkhana',
    stateUt: 'Maharashtra',
    cityTown: 'Pune (PMC)',
    pinCode: '411004',
    priority: 'High',
    status: 'Resolved',
    assignedDepartmentId: 'dept-roads',
    assignedDepartmentName: 'Roads & Infrastructure Department',
    assignedAuthorityId: 'off-roads-1',
    assignedOfficerName: 'Officer Roads One',
    officialRemarks: 'Resurfaced overnight.',
    supportCount: 8,
    imageUrls: [],
    citizenVerified: true,
    isDemoSeed: false,
    createdAt: '2026-12-10T08:00:00.000Z',
    updatedAt: '2026-12-11T08:00:00.000Z',
    resolvedAt: '2026-12-11T08:00:00.000Z',
  },
];

const fakeDataset: AnalyticsDataset = {
  issues: sampleIssues,
  source: 'firestore',
  departments: DEFAULT_DEPARTMENTS,
  categories: DEFAULT_CATEGORIES,
  authorities: [
    {
      uid: 'off-water-1',
      departmentId: 'dept-water',
      title: 'Water Head',
      officerName: 'Officer Water Lead',
      authorityLevel: 'department_head',
      permissions: [],
      isActive: true,
      assignedAt: '2026-01-01T00:00:00.000Z',
    },
    {
      uid: 'off-roads-1',
      departmentId: 'dept-roads',
      title: 'Road Engineer',
      officerName: 'Officer Roads One',
      authorityLevel: 'officer',
      permissions: [],
      isActive: true,
      assignedAt: '2026-01-01T00:00:00.000Z',
    },
  ],
  settings: DEFAULT_PLATFORM_SETTINGS,
};

test('parseAnalyticsFiltersFromQuery rejects invalid presets, granularities, and reversed date ranges', () => {
  const valid = parseAnalyticsFiltersFromQuery({
    datePreset: '30d',
    granularity: 'weekly',
    departmentId: 'dept-roads',
  });
  assert.equal(valid.datePreset, '30d');
  assert.equal(valid.granularity, 'weekly');
  assert.equal(valid.departmentId, 'dept-roads');

  assert.throws(
    () => parseAnalyticsFiltersFromQuery({ datePreset: '999d' }),
    (err: unknown) => err instanceof AnalyticsQueryError && err.statusCode === 400
  );
  assert.throws(
    () => parseAnalyticsFiltersFromQuery({ granularity: 'hourly' }),
    (err: unknown) => err instanceof AnalyticsQueryError && err.statusCode === 400
  );
  assert.throws(
    () => parseAnalyticsFiltersFromQuery({ fromDate: '2026-12-15', toDate: '2026-12-01' }),
    (err: unknown) => err instanceof AnalyticsQueryError && err.statusCode === 400
  );
});

test('getPublicAnalyticsService caches responses cleanly and supports invalidation while stripping PII', async () => {
  invalidateAnalyticsCache();
  let loads = 0;
  const loader = async () => {
    loads += 1;
    return fakeDataset;
  };

  const filters = parseAnalyticsFiltersFromQuery({});
  const first = await getPublicAnalyticsService({ filters, datasetLoader: loader, nowMs: NOW_MS });
  const second = await getPublicAnalyticsService({ filters, datasetLoader: loader, nowMs: NOW_MS + 1000 });

  assert.equal(first.cached, false);
  assert.equal(second.cached, true);
  assert.equal(loads, 1);

  const rawJson = JSON.stringify(first);
  assert.ok(!rawJson.includes('citizen-uid-secret'));
  assert.ok(!rawJson.includes('Priya Nair'));
  assert.ok(!rawJson.includes('742 Private Residency Road Flat 9'));
  assert.ok(!rawJson.includes('Internal repair crew dispatched'));

  invalidateAnalyticsCache();
  const third = await getPublicAnalyticsService({ filters, datasetLoader: loader, nowMs: NOW_MS + 2000 });
  assert.equal(third.cached, false);
  assert.equal(loads, 2);
});

test('getAuthorizedAnalyticsService enforces strict RBAC for citizens, field officers, department heads, and admins', async () => {
  invalidateAnalyticsCache();
  const filters = parseAnalyticsFiltersFromQuery({});
  const loader = async () => fakeDataset;

  // Citizen blocked from admin, departments, officers
  await assert.rejects(
    () =>
      getAuthorizedAnalyticsService({
        actor: { uid: 'c1', role: 'citizen', isActive: true },
        filters,
        scope: 'admin',
        datasetLoader: loader,
        nowMs: NOW_MS,
      }),
    (err: unknown) => err instanceof AnalyticsQueryError && err.statusCode === 403
  );

  // Field officer blocked from admin and officers scope
  await assert.rejects(
    () =>
      getAuthorizedAnalyticsService({
        actor: {
          uid: 'off-roads-1',
          role: 'authority',
          departmentId: 'dept-roads',
          authorityLevel: 'officer',
          isActive: true,
        },
        filters,
        scope: 'officers',
        datasetLoader: loader,
        nowMs: NOW_MS,
      }),
    (err: unknown) => err instanceof AnalyticsQueryError && err.statusCode === 403
  );

  // Field officer calling departments gets department aggregates without officerPerformance rows
  const deptView = await getAuthorizedAnalyticsService({
    actor: {
      uid: 'off-roads-1',
      role: 'authority',
      departmentId: 'dept-roads',
      authorityLevel: 'officer',
      isActive: true,
    },
    filters,
    scope: 'departments',
    datasetLoader: loader,
    nowMs: NOW_MS,
  });
  assert.equal(deptView.officerPerformance.length, 0);

  // Department head calling officers sees ONLY officers inside their department
  const headView = await getAuthorizedAnalyticsService({
    actor: {
      uid: 'off-water-1',
      role: 'authority',
      departmentId: 'dept-water',
      authorityLevel: 'department_head',
      isActive: true,
    },
    filters,
    scope: 'officers',
    datasetLoader: loader,
    nowMs: NOW_MS,
  });
  assert.equal(headView.officerPerformance.length, 1);
  assert.equal(headView.officerPerformance[0].departmentId, 'dept-water');

  // Admin gets full cross-department officer performance
  const adminView = await getAuthorizedAnalyticsService({
    actor: {
      uid: 'admin-1',
      role: 'admin',
      isActive: true,
    },
    filters,
    scope: 'admin',
    datasetLoader: loader,
    nowMs: NOW_MS,
  });
  assert.equal(adminView.officerPerformance.length, 2);
});

test('getTrendsAnalyticsService scopes authority hotspot queries to actor department', async () => {
  const filters = parseAnalyticsFiltersFromQuery({});
  const res = await getTrendsAnalyticsService({
    filters,
    actor: {
      role: 'authority',
      departmentId: 'dept-water',
      authorityLevel: 'officer',
      isActive: true,
    },
    datasetLoader: async () => fakeDataset,
    nowMs: NOW_MS,
  });
  assert.equal(res.totalAnalyzed, 1);
});
