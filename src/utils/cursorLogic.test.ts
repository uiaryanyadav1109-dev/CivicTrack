import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveCursorStateFromDescriptor,
  shouldEnableCustomCursor,
} from './cursorLogic';

test('shouldEnableCustomCursor enables only on fine-pointer hover-capable desktop without reduced motion or high contrast', () => {
  assert.equal(
    shouldEnableCustomCursor({
      finePointer: true,
      hoverCapable: true,
      prefersReducedMotion: false,
      appReducedMotion: false,
      highContrast: false,
    }),
    true
  );

  assert.equal(
    shouldEnableCustomCursor({
      finePointer: false,
      hoverCapable: false,
      prefersReducedMotion: false,
      appReducedMotion: false,
      highContrast: false,
    }),
    false
  );

  assert.equal(
    shouldEnableCustomCursor({
      finePointer: true,
      hoverCapable: true,
      prefersReducedMotion: true,
      appReducedMotion: false,
      highContrast: false,
    }),
    false
  );

  assert.equal(
    shouldEnableCustomCursor({
      finePointer: true,
      hoverCapable: true,
      prefersReducedMotion: false,
      appReducedMotion: false,
      highContrast: true,
    }),
    false
  );
});

test('resolveCursorStateFromDescriptor resolves all interactive and semantic cursor states', () => {
  assert.equal(resolveCursorStateFromDescriptor(null), 'default');
  assert.equal(resolveCursorStateFromDescriptor({ ariaBusy: 'true' }), 'loading');
  assert.equal(resolveCursorStateFromDescriptor({ disabled: true }), 'disabled');
  assert.equal(resolveCursorStateFromDescriptor({ draggable: true }), 'drag');
  assert.equal(resolveCursorStateFromDescriptor({ isTextInput: true }), 'text');
  assert.equal(resolveCursorStateFromDescriptor({ isImage: true }), 'hover-image');
  assert.equal(resolveCursorStateFromDescriptor({ isButton: true }), 'hover-button');
  assert.equal(resolveCursorStateFromDescriptor({ isLink: true }), 'hover-link');
  assert.equal(resolveCursorStateFromDescriptor({ isCard: true }), 'hover-card');
});
