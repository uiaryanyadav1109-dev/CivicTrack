import test from 'node:test';
import assert from 'node:assert/strict';
import { COLOR_THEMES } from '../context/ThemePreferencesContext';
import { sanitizeUserSettingsPayload } from '../../server/services/settingsService';

test('COLOR_THEMES includes Indian Tricolour alongside all existing themes', () => {
  const ids = COLOR_THEMES.map((t) => t.id);
  assert.deepEqual(ids, ['tricolour', 'aurora', 'emerald', 'sunset', 'midnight', 'paper']);

  const tricolour = COLOR_THEMES.find((t) => t.id === 'tricolour');
  assert.ok(tricolour);
  assert.equal(tricolour.name, 'Indian Tricolour');
  assert.equal(tricolour.nativeName, 'तिरंगा थीम');
  assert.deepEqual(tricolour.swatches, ['#FF9933', '#138808', '#000080']);
});

test('sanitizeUserSettingsPayload accepts tricolour and rejects unknown colorTheme', () => {
  const accepted = sanitizeUserSettingsPayload('user-1', { colorTheme: 'tricolour' });
  assert.equal(accepted.colorTheme, 'tricolour');

  const fallback = sanitizeUserSettingsPayload('user-1', { colorTheme: 'invalid-theme' });
  assert.equal(fallback.colorTheme, 'aurora');
});
