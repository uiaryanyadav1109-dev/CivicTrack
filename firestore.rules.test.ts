import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf-8');

test('firestore.rules starts with rules_version 2 and global default-deny safety net', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2'/);
  assert.match(rulesText, /match\s*\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;/);
});

test('firestore.rules isolates PII under users/{userId}/private/{docId}', () => {
  assert.match(rulesText, /match\s+\/private\/\{docId\}/);
  assert.match(rulesText, /docId\s*==\s*'info'/);
  assert.match(rulesText, /allow\s+list:\s*if\s+false;/);
});

test('firestore.rules blocks self-assigned admin or authority roles on user creation', () => {
  assert.match(rulesText, /incoming\(\)\.role\s*==\s*'citizen'\s*\|\|\s*isBootstrapAdmin\(\)/);
  assert.match(rulesText, /match\s+\/admins\/\{userId\}[\s\S]*allow\s+create:[\s\S]*isAdmin\(\)/);
  assert.match(rulesText, /match\s+\/authorities\/\{userId\}[\s\S]*allow\s+create:[\s\S]*isAdmin\(\)/);
});

test('firestore.rules enforces terminal state lock and citizen verification rules on issues', () => {
  assert.match(rulesText, /existing\(\)\.status\s*!=\s*'Verified'/);
  assert.match(rulesText, /incoming\(\)\.status\s*==\s*'Verified'\s*&&\s*incoming\(\)\.citizenVerified\s*==\s*true/);
  assert.match(rulesText, /existsAfter\(\/databases\/\$\(database\)\/documents\/issues\/\$\(issueId\)\/supporters\/\$\(request\.auth\.uid\)\)/);
});

test('firestore.rules enforces immutable audit logs and owner-scoped notification list queries', () => {
  assert.match(rulesText, /match\s+\/audit_logs\/\{logId\}[\s\S]*allow\s+update,\s*delete:\s*if\s+false;/);
  assert.match(rulesText, /match\s+\/notifications\/\{notificationId\}[\s\S]*allow\s+list:[\s\S]*resource\.data\.userId\s*==\s*request\.auth\.uid/);
});
