import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('Navbar uses clean editorial chrome, shared LanguageSwitcher, and Escape drawer close', () => {
  const src = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Navbar.tsx'), 'utf8');
  assert.ok(!src.includes('ct-tricolour-strip'));
  assert.ok(src.includes('LanguageSwitcher'));
  assert.ok(src.includes("e.key === 'Escape'"));
  assert.ok(src.includes("to: '/map'"));
  assert.ok(src.includes("to: '/analytics'"));
  assert.ok(src.includes("to: '/help'"));
  assert.ok(src.includes('to="/login"'));
  assert.ok(src.includes('to="/register"'));
});

test('DashboardLayout removes decorative heritage chrome and supports tooltips, Escape, and RBAC groups', () => {
  const src = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/DashboardLayout.tsx'),
    'utf8'
  );
  assert.ok(!src.includes('HeritageBackgroundController'));
  assert.ok(!src.includes('ct-tricolour-strip'));
  assert.ok(src.includes('LanguageSwitcher'));
  assert.ok(src.includes('role="tooltip"'));
  assert.ok(src.includes("e.key === 'Escape'"));
  assert.ok(src.includes("role === 'authority' || role === 'admin'"));
  assert.ok(src.includes("role === 'admin'"));
});

test('LandingPage uses shared PublicFooter instead of duplicate inline footer', () => {
  const src = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/LandingPage.tsx'), 'utf8');
  assert.ok(src.includes('<PublicFooter />'));
  assert.ok(!src.includes('<footer'));
});
