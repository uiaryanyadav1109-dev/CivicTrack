import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HELP_ARTICLES,
  ONBOARDING_TOURS,
  STATUS_HELP_DEFINITIONS,
  WALKTHROUGH_UI_LABELS,
  type OnboardingTourId,
} from '../data/onboardingTours';

test('ONBOARDING_TOURS defines all 6 role & visitor tours with unique steps and valid checkpoints', () => {
  const expectedTours: OnboardingTourId[] = [
    'visitor',
    'citizen',
    'authority',
    'field_officer',
    'department_head',
    'admin',
  ];

  const allStepIds = new Set<string>();
  for (const id of expectedTours) {
    const tour = ONBOARDING_TOURS[id];
    assert.ok(tour, `Missing tour ${id}`);
    assert.ok(tour.steps.length >= 3, `Tour ${id} should have at least 3 steps`);

    for (const step of tour.steps) {
      assert.ok(!allStepIds.has(step.id), `Duplicate step id ${step.id}`);
      allStepIds.add(step.id);
      if (step.route) {
        assert.ok(step.route.startsWith('/'), `Invalid route ${step.route}`);
      }
      if (step.checkpoint) {
        assert.ok(step.checkpoint.options.length >= 2);
        assert.ok(
          step.checkpoint.correctIndex >= 0 &&
            step.checkpoint.correctIndex < step.checkpoint.options.length
        );
      }
    }
  }
});

test('WALKTHROUGH_UI_LABELS supports en, hi, and bn, and HELP_ARTICLES cover core categories', () => {
  for (const lang of ['en', 'hi', 'bn'] as const) {
    const labels = WALKTHROUGH_UI_LABELS[lang];
    assert.ok(labels.next.length > 0);
    assert.ok(labels.previous.length > 0);
    assert.ok(labels.skip.length > 0);
    assert.ok(labels.pause.length > 0);
    assert.ok(labels.resume.length > 0);
    assert.ok(labels.completedTitle.length > 0);
  }
  assert.ok(HELP_ARTICLES.length >= 10);
  assert.ok(STATUS_HELP_DEFINITIONS.length >= 5);
});
