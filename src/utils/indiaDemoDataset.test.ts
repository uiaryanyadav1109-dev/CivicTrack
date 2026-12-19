import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateSyntheticIndiaComplaints,
  generateSyntheticIndiaUsers,
  getExpandedDemoIssues,
  INDIA_DEMO_DATASET_METADATA,
} from './indiaDemoDataset';

test('generateSyntheticIndiaUsers produces isolated synthetic roles with @example.com emails', () => {
  const users = generateSyntheticIndiaUsers();
  assert.equal(users.citizens.length, 72);
  assert.equal(users.authorityOfficers.length, 12);
  assert.equal(users.fieldOfficers.length, 16);
  assert.equal(users.departmentHeads.length, 6);

  const all = [
    ...users.citizens,
    ...users.authorityOfficers,
    ...users.fieldOfficers,
    ...users.departmentHeads,
  ];
  const uids = new Set(all.map((u) => u.uid));
  assert.equal(uids.size, all.length);

  for (const u of all) {
    assert.equal(u.isDemoSeed, true);
    assert.ok(u.email.endsWith('@example.com'));
    assert.notEqual(u.role, 'admin');
  }
});

test('generateSyntheticIndiaComplaints produces 180 India-wide demo issues with valid coordinates', () => {
  const issues = generateSyntheticIndiaComplaints(180);
  assert.equal(issues.length, 180);

  const ids = new Set(issues.map((i) => i.id));
  assert.equal(ids.size, 180);

  for (const issue of issues) {
    assert.equal(issue.isDemoSeed, true);
    assert.equal(issue.country, 'India');
    assert.ok(issue.latitude >= 6 && issue.latitude <= 37);
    assert.ok(issue.longitude >= 68 && issue.longitude <= 98);
    assert.ok(issue.complaintNumber.startsWith('CT-2026-'));
  }

  const expanded = getExpandedDemoIssues();
  assert.ok(expanded.length >= 180);
  assert.equal(INDIA_DEMO_DATASET_METADATA.isSynthetic, true);
});
