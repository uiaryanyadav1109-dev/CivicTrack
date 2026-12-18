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

test('firestore.rules protects AI analysis collections and enforces authority-only overrides', () => {
  assert.match(rulesText, /match\s+\/ai_analyses\/\{analysisId\}[\s\S]*allow\s+update:[\s\S]*isAuthority\(\)\s*\|\|\s*isAdmin\(\)/);
  assert.match(rulesText, /match\s+\/duplicate_candidates\/\{candidateId\}[\s\S]*allow\s+update:[\s\S]*isAuthority\(\)\s*\|\|\s*isAdmin\(\)/);
  assert.match(rulesText, /match\s+\/ai_priority_recommendations\/\{recId\}[\s\S]*allow\s+update:[\s\S]*isAuthority\(\)\s*\|\|\s*isAdmin\(\)/);
  assert.match(rulesText, /match\s+\/recurring_issue_insights\/\{insightId\}[\s\S]*allow\s+read:[\s\S]*isAuthority\(\)\s*\|\|\s*isAdmin\(\)/);
});

test('firestore.rules enforces department-level isolation on assignments, inspections, internal notes, and escalations', () => {
  assert.match(rulesText, /function\s+isAuthorityInDept\(deptId\)/);
  assert.match(rulesText, /match\s+\/issue_assignments\/\{assignmentId\}[\s\S]*isAuthorityInDept\(resource\.data\.departmentId\)/);
  assert.match(rulesText, /match\s+\/inspections\/\{inspectionId\}[\s\S]*isAuthorityInDept\(resource\.data\.departmentId\)/);
  assert.match(rulesText, /match\s+\/internal_notes\/\{noteId\}[\s\S]*allow\s+update,\s*delete:\s*if\s+false;/);
  assert.match(rulesText, /match\s+\/escalations\/\{escalationId\}[\s\S]*isAuthorityInDept\(resource\.data\.departmentId\)/);
  assert.match(rulesText, /match\s+\/platform_settings\/\{settingId\}[\s\S]*allow\s+create,\s*update:[\s\S]*isAdmin\(\)/);
});

test('firestore.rules enforces notification preference ownership, outbox integrity, and authority-only comment types', () => {
  assert.match(rulesText, /match\s+\/notification_preferences\/\{userId\}[\s\S]*allow\s+list:\s*if\s+isAdmin\(\)/);
  assert.match(rulesText, /match\s+\/notification_preferences\/\{userId\}[\s\S]*incoming\(\)\.uid\s*==\s*userId/);
  assert.match(rulesText, /match\s+\/notification_outbox\/\{eventId\}[\s\S]*incoming\(\)\.actorUid\s*==\s*request\.auth\.uid/);
  assert.match(rulesText, /match\s+\/notifications\/\{notificationId\}[\s\S]*affectedKeys\(\)\.hasOnly\(\['isRead',\s*'readAt'\]\)/);
  assert.match(rulesText, /match\s+\/comments\/\{commentId\}[\s\S]*incoming\(\)\.commentType\s*==\s*'public_comment'\s*\|\|\s*isAuthority\(\)\s*\|\|\s*isAdmin\(\)/);
  assert.match(rulesText, /incoming\(\)\.notificationType\s*==\s*'comment'/);
  assert.match(rulesText, /match\s+\/notification_preferences\/\{userId\}[\s\S]*allow\s+get:[\s\S]*\(isOwner\(userId\)\s*\|\|\s*isAdmin\(\)\)/);
});

test('firestore.rules whitelists all 12 India civic categories, India location fields, and citizen verification notifications', () => {
  assert.match(rulesText, /'garbage-sanitation'/);
  assert.match(rulesText, /'drainage-waterlogging'/);
  assert.match(rulesText, /'footpaths-pedestrian'/);
  assert.match(rulesText, /'stray-animals'/);
  assert.match(rulesText, /'pinCode'/);
  assert.match(rulesText, /'stateUt'/);
  assert.match(rulesText, /'municipalityType'/);
  assert.match(rulesText, /incoming\(\)\.notificationType\s+in\s+\['verification',\s*'status_update',\s*'resolution'\]/);
});

test('firestore.rules secures issue followers, abuse reports, citizen appeals, field check-ins, and category SLA overrides', () => {
  assert.match(rulesText, /match\s+\/followers\/\{followerId\}/);
  assert.match(rulesText, /'photoEvidence'/);
  assert.match(rulesText, /'resolutionRating'/);
  assert.match(rulesText, /'categorySlaOverrides'/);
  assert.match(rulesText, /match\s+\/abuse_reports\/\{reportId\}[\s\S]*incoming\(\)\.status\s*==\s*'open'/);
  assert.match(rulesText, /match\s+\/appeals\/\{appealId\}[\s\S]*isIssueCitizenOwner\(incoming\(\)\.issueId\)/);
  assert.match(rulesText, /match\s+\/field_checkins\/\{checkInId\}[\s\S]*allow\s+update,\s*delete:\s*if\s+false;/);
});

test('firestore.rules supports atomic writeBatch creation for initial issue history and AI triage records', () => {
  assert.match(
    rulesText,
    /match\s+\/history\/\{historyId\}[\s\S]*existsAfter\(\/databases\/\$\(database\)\/documents\/issues\/\$\(issueId\)\)[\s\S]*getAfter\(\/databases\/\$\(database\)\/documents\/issues\/\$\(issueId\)\)\.data\.citizenId\s*==\s*request\.auth\.uid/
  );
  assert.match(
    rulesText,
    /match\s+\/ai_analyses\/\{analysisId\}[\s\S]*existsAfter\(\/databases\/\$\(database\)\/documents\/issues\/\$\(incoming\(\)\.issueId\)\)/
  );
  assert.match(
    rulesText,
    /match\s+\/duplicate_candidates\/\{candidateId\}[\s\S]*existsAfter\(\/databases\/\$\(database\)\/documents\/issues\/\$\(incoming\(\)\.sourceIssueId\)\)/
  );
  assert.match(
    rulesText,
    /match\s+\/ai_priority_recommendations\/\{recId\}[\s\S]*existsAfter\(\/databases\/\$\(database\)\/documents\/issues\/\$\(incoming\(\)\.issueId\)\)/
  );
});

test('firestore.rules enforces case-insensitive bootstrap admin email verification and strict user profile updates', () => {
  assert.match(
    rulesText,
    /function\s+isBootstrapAdmin\(\)[\s\S]*request\.auth\.token\.email\.lower\(\)\s*==\s*'uiaryanyadav1109@gmail\.com'/
  );
  assert.match(
    rulesText,
    /match\s+\/users\/\{userId\}[\s\S]*incoming\(\)\.uid\s*==\s*existing\(\)\.uid[\s\S]*incoming\(\)\.createdAt\s*==\s*existing\(\)\.createdAt/
  );
});

test('firestore.rules enforces verified organization gating, onboarding applications, and routing governance', () => {
  assert.match(rulesText, /function\s+isOrganizationVerified\(orgId\)/);
  assert.match(rulesText, /match\s+\/organizations\/\{organizationId\}[\s\S]*allow\s+create:[\s\S]*isAdmin\(\)/);
  assert.match(rulesText, /match\s+\/authority_applications\/\{applicationId\}[\s\S]*incoming\(\)\.status\s*==\s*'pending'/);
  assert.match(rulesText, /match\s+\/authority_applications\/\{applicationId\}[\s\S]*allow\s+update:[\s\S]*isAdmin\(\)/);
  assert.match(rulesText, /match\s+\/jurisdictions\/\{jurisdictionId\}/);
  assert.match(rulesText, /match\s+\/routing_rules\/\{ruleId\}/);
  assert.match(rulesText, /isOrganizationVerified\(incoming\(\)\.assignedOrganizationId\)/);
});

test('firestore.rules enforces single-use email-bound officer invitations and multi-org tenant isolation', () => {
  assert.match(rulesText, /function\s+isValidAuthorityInviteAcceptance\(userId,\s*inviteId,\s*orgId,\s*deptId,\s*authLevel\)/);
  assert.match(rulesText, /match\s+\/officer_invitations\/\{invitationId\}[\s\S]*incoming\(\)\.targetAuthorityLevel\s*!=\s*'department_head'/);
  assert.match(rulesText, /existing\(\)\.invitedEmail\.lower\(\)\s*==\s*request\.auth\.token\.email\.lower\(\)/);
  assert.match(rulesText, /existing\(\)\.status\s*!=\s*'Verified'\s*&&\s*existing\(\)\.status\s*!=\s*'Closed'/);
  assert.match(rulesText, /'Awaiting Authority Routing'/);
  assert.match(rulesText, /'Awaiting Citizen Information'/);
  assert.match(rulesText, /'Unable to Resolve'/);
  assert.match(rulesText, /'Awaiting Citizen Confirmation'/);
});

