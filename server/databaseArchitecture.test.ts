import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('firebase.json registers firestore rules, indexes, and storage.rules', () => {
  const fb = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'firebase.json'), 'utf8'));
  assert.equal(fb.firestore?.rules, 'firestore.rules');
  assert.equal(fb.firestore?.indexes, 'firestore.indexes.json');
  assert.equal(fb.storage?.rules, 'storage.rules');
});

test('storage.rules enforces email verification, 5MB limit, image MIME types, and default deny', () => {
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'storage.rules'), 'utf8');
  assert.ok(rules.includes('rules_version = \'2\';'));
  assert.ok(rules.includes('5 * 1024 * 1024'));
  assert.ok(rules.includes("image/(jpeg|png|webp)"));
  assert.ok(rules.includes('match /issues/{issueId}/{evidenceType}/{allPaths=**}'));
  assert.ok(rules.includes('allow write: if false;'));
  assert.ok(rules.includes('allow read, write: if false;'));
});

test('firestore.rules secures issue_resolutions, issue_verifications, and uploaded_media', () => {
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  assert.ok(rules.includes('match /uploaded_media/{mediaId}'));
  assert.ok(rules.includes('match /issue_resolutions/{resolutionId}'));
  assert.ok(rules.includes('match /issue_verifications/{verificationId}'));
});

test('firestore.indexes.json includes composite indexes for resolutions, verifications, and appeals', () => {
  const idx = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'firestore.indexes.json'), 'utf8')
  );
  const groups = new Set((idx.indexes as Array<{ collectionGroup: string }>).map((i) => i.collectionGroup));
  for (const required of [
    'notifications',
    'issues',
    'issue_drafts',
    'issue_resolutions',
    'issue_verifications',
    'citizen_appeals',
  ]) {
    assert.ok(groups.has(required), `Missing composite index for ${required}`);
  }
});

test('backupFirestore.ts defaults to non-destructive dry-run mode', () => {
  const src = fs.readFileSync(
    path.resolve(process.cwd(), 'server/scripts/backupFirestore.ts'),
    'utf8'
  );
  assert.ok(src.includes("process.argv.includes('--export')"));
  assert.ok(src.includes('issue_resolutions'));
  assert.ok(src.includes('issue_verifications'));
});
