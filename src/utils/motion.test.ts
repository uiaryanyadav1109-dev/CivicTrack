import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getStaggerStyle,
  isReducedMotionActive,
  MOTION_CLASSES,
  MOTION_DURATIONS,
} from './motion';

test('Motion tokens define consistent durations and reusable class presets', () => {
  assert.ok(MOTION_DURATIONS.microMs >= 120 && MOTION_DURATIONS.microMs <= 180);
  assert.ok(MOTION_DURATIONS.controlMs >= 180 && MOTION_DURATIONS.controlMs <= 250);
  assert.ok(MOTION_DURATIONS.menuMs >= 200 && MOTION_DURATIONS.menuMs <= 300);
  assert.ok(MOTION_DURATIONS.pageMs >= 250 && MOTION_DURATIONS.pageMs <= 400);
  assert.ok(MOTION_DURATIONS.revealMs >= 400 && MOTION_DURATIONS.revealMs <= 650);

  assert.equal(MOTION_CLASSES.pageEnter, 'ct-page-enter');
  assert.equal(MOTION_CLASSES.drawer, 'ct-drawer-in');
  assert.equal(MOTION_CLASSES.overlay, 'ct-overlay-in');
  assert.equal(MOTION_CLASSES.skeleton, 'ct-skeleton-shimmer');
});

test('getStaggerStyle caps delay at 240ms and isReducedMotionActive honors user preference', () => {
  assert.deepEqual(getStaggerStyle(0), { animationDelay: '0ms' });
  assert.deepEqual(getStaggerStyle(3), { animationDelay: '120ms' });
  assert.deepEqual(getStaggerStyle(20), { animationDelay: '240ms' });
  assert.equal(isReducedMotionActive(true), true);
});

test('App.tsx wires RouteTransitionShell around Routes and index.css defines reduced-motion fallback', () => {
  const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('RouteTransitionShell'));
  assert.ok(appSrc.includes('<RouteTransitionShell>'));

  const cssSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  assert.ok(cssSrc.includes('.ct-page-enter'));
  assert.ok(cssSrc.includes('.ct-route-progress'));
  assert.ok(cssSrc.includes('.ct-drawer-in'));
  assert.ok(cssSrc.includes('prefers-reduced-motion: reduce'));
});
