import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectUnsafeViteSecrets,
  isOriginAllowed,
  validateServerEnv,
} from './env';
import {
  buildOpenApiSpec,
  isSafeMediaUrl,
  redactSensitiveData,
  redactSensitiveText,
  sanitizeInternalErrorMessage,
  validateImageBuffer,
} from './validation';
import { evaluateIssueAbuseRisk } from './services/abuseGuard';
import {
  buildUserIssuesCsv,
  getConnectedServicesStatus,
  sanitizeUserSettingsPayload,
} from './services/settingsService';
import { sanitizePreferencePayload } from './services/notificationService';
import { resolveDashboardRouteForRole } from './routes/authRoutes';
import { renderAuthEmailTemplate } from './services/authEmailTemplates';
import { sanitizeRedirectPath } from '../src/utils/civicLogic';

test('env validation catches VITE_-prefixed secrets and wildcard CORS origins', () => {
  const unsafe = detectUnsafeViteSecrets({
    VITE_GEMINI_API_KEY: 'AIzaTestFakeValue1234567890',
    VITE_FIREBASE_PUBLIC: 'safe-value',
    GEMINI_API_KEY: 'server-only-key',
  });
  assert.deepEqual(unsafe, ['VITE_GEMINI_API_KEY']);

  const report = validateServerEnv(
    {
      NODE_ENV: 'production',
      VITE_RESEND_API_KEY: 're_live_12345',
      CORS_ALLOWED_ORIGINS: '*',
    },
    'solar-optics-mkhlb'
  );
  assert.equal(report.valid, false);
  assert.ok(report.errors.some((e) => e.includes('VITE_RESEND_API_KEY')));
  assert.ok(report.errors.some((e) => e.includes('wildcard')));
});

test('isOriginAllowed strictly enforces allowlist in production', () => {
  const allowlist = ['https://civictrack.example.gov'];
  assert.equal(isOriginAllowed('https://civictrack.example.gov', allowlist, 'production'), true);
  assert.equal(isOriginAllowed('https://evil.run.app', allowlist, 'production'), false);
  assert.equal(isOriginAllowed('http://localhost:3000', allowlist, 'production'), false);
  assert.equal(isOriginAllowed('http://localhost:5173', allowlist, 'development'), true);
});

test('validateImageBuffer rejects SVG, HTML, PE, and ELF spoofed payloads while accepting valid PNG/JPEG signatures', () => {
  const svgSpoof = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  assert.equal(validateImageBuffer(svgSpoof, 'image/png').valid, false);

  const htmlSpoof = Buffer.from('<!DOCTYPE html><html><script>alert(1)</script></html>');
  assert.equal(validateImageBuffer(htmlSpoof, 'image/jpeg').valid, false);

  const peExe = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00, 0xff]);
  assert.equal(validateImageBuffer(peExe, 'image/png').valid, false);

  const validPng = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  ]);
  const ok = validateImageBuffer(validPng, 'image/png');
  assert.equal(ok.valid, true);
  assert.equal(ok.extension, 'png');
});

test('sanitizeRedirectPath and isSafeMediaUrl reject open redirects and javascript/svg URIs', () => {
  assert.equal(sanitizeRedirectPath('/citizen/dashboard'), '/citizen/dashboard');
  assert.equal(sanitizeRedirectPath('https://evil.com/phish'), '/dashboard');
  assert.equal(sanitizeRedirectPath('//evil.com/phish'), '/dashboard');
  assert.equal(sanitizeRedirectPath('javascript:alert(1)'), '/dashboard');

  assert.equal(isSafeMediaUrl('/api/uploads/123e4567-e89b-12d3-a456-426614174000.jpg'), true);
  assert.equal(isSafeMediaUrl('javascript:alert(1)'), false);
  assert.equal(isSafeMediaUrl('http://insecure.example.com/photo.jpg'), false);
  assert.equal(isSafeMediaUrl('https://cdn.example.com/vector.svg'), false);
});

test('redaction and OpenAPI spec exclude secrets and document analytics routes', () => {
  const scrubbed = redactSensitiveText('Failed with Bearer eyJhbGciOiJIUzI1NiJ9.abc.def for citizen@example.com');
  assert.ok(!scrubbed.includes('eyJhbGciOiJIUzI1NiJ9'));
  assert.ok(!scrubbed.includes('citizen@example.com'));

  const obj = redactSensitiveData({ authorization: 'secret-token', userEmail: 'test@civic.org', status: 'ok' }) as Record<string, unknown>;
  assert.equal(obj.authorization, '[REDACTED]');
  assert.equal(obj.userEmail, '[REDACTED]');
  assert.equal(obj.status, 'ok');

  assert.equal(
    sanitizeInternalErrorMessage(new Error('DB secret details'), 'Internal failure.', 'production'),
    'Internal failure.'
  );

  const spec = buildOpenApiSpec('http://localhost:3000');
  assert.ok('/api/analytics/public' in spec.paths);
  assert.ok('/api/analytics/admin' in spec.paths);
  assert.ok('/api/analytics/export' in spec.paths);
});

test('evaluateIssueAbuseRisk flags spam links and repeated bursts while keeping genuine reports low risk', () => {
  const genuine = evaluateIssueAbuseRisk({
    title: 'Broken streetlight near Sector 18 metro',
    description: 'Two LED poles have been dark for 4 nights near the pedestrian crossing.',
    uid: 'user-clean-1',
  });
  assert.equal(genuine.riskLevel, 'low');
  assert.equal(genuine.requiresHumanReview, false);

  const spam = evaluateIssueAbuseRisk({
    title: 'Buy cheap links nowaaaaaaaaaaaa',
    description: 'Visit https://spam.example.com and https://promo.example.com immediately!',
    uid: 'user-spam-1',
  });
  assert.equal(spam.riskLevel, 'high');
  assert.equal(spam.requiresHumanReview, true);
  assert.ok(spam.signals.includes('multiple_external_links'));
  assert.ok(spam.signals.includes('repeated_character_spam'));
});

test('sanitizeUserSettingsPayload prevents mass assignment and enforces bounds', () => {
  const sanitized = sanitizeUserSettingsPayload('auth-user-123', {
    uid: 'attacker-uid',
    role: 'admin',
    organizationId: 'org-hijack',
    departmentId: 'dept-hijack',
    colorTheme: 'sunset',
    defaultMapZoom: 99,
    dateOfBirth: 'invalid-date',
    profileVisibility: 'invalid_mode',
  }) as unknown as Record<string, unknown>;

  assert.equal(sanitized.uid, 'auth-user-123');
  assert.equal('role' in sanitized, false);
  assert.equal('organizationId' in sanitized, false);
  assert.equal('departmentId' in sanitized, false);
  assert.equal(sanitized.colorTheme, 'sunset');
  assert.equal(sanitized.defaultMapZoom, 18);
  assert.equal(sanitized.dateOfBirth, '');
  assert.equal(sanitized.profileVisibility, 'authority_only');
});

test('getConnectedServicesStatus never leaks secrets and buildUserIssuesCsv prevents formula injection', () => {
  const services = getConnectedServicesStatus();
  const serialized = JSON.stringify(services);
  assert.ok(services.length >= 4);
  assert.ok(!/AIza[0-9A-Za-z_-]{15,}/.test(serialized));
  assert.ok(!/gnf_[0-9A-Za-z_-]{10,}/.test(serialized));

  const csv = buildUserIssuesCsv([
    {
      complaintNumber: 'CT-2026-001',
      title: '=CMD("calc")',
      categoryName: 'Roads',
      status: 'Submitted',
      priority: 'High',
    },
  ]);
  assert.ok(csv.includes("'=CMD"));

  const prefs = sanitizePreferencePayload('user-1', { securityAlerts: false }) as {
    securityAlerts?: boolean;
  };
  assert.equal(prefs.securityAlerts, true);
});

test('resolveDashboardRouteForRole and renderAuthEmailTemplate enforce role routing and XSS escaping', () => {
  assert.equal(resolveDashboardRouteForRole('admin'), '/admin/dashboard');
  assert.equal(resolveDashboardRouteForRole('authority'), '/authority/dashboard');
  assert.equal(resolveDashboardRouteForRole('authority', 'field_officer'), '/field-officer/dashboard');
  assert.equal(resolveDashboardRouteForRole('authority', 'department_head'), '/department/dashboard');
  assert.equal(resolveDashboardRouteForRole('citizen'), '/citizen/dashboard');

  const email = renderAuthEmailTemplate('welcome', {
    recipientName: '<script>alert(1)</script>',
    actionUrl: 'https://civictrack.in/login',
  });
  assert.ok(!email.html.includes('<script>'));
  assert.ok(email.html.includes('&lt;script&gt;'));
  assert.ok(email.subject.includes('CivicTrack India'));
});
