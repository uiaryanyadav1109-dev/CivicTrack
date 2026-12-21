import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { COLOR_THEMES } from '../context/ThemePreferencesContext';

test('Every color theme defines both light and dark CSS blocks in src/index.css', () => {
  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');

  for (const theme of COLOR_THEMES) {
    assert.ok(
      css.includes(`[data-color-theme="${theme.id}"]`),
      `Missing light mode CSS block for ${theme.id}`
    );
    assert.ok(
      css.includes(`.dark[data-color-theme="${theme.id}"]`),
      `Missing dark mode CSS block for ${theme.id}`
    );
  }
});

test('src/index.css defines centralized semantic tokens and theme-aware cursor variables', () => {
  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  const requiredTokens = [
    '--background:',
    '--background-secondary:',
    '--surface:',
    '--surface-elevated:',
    '--foreground:',
    '--foreground-muted:',
    '--border:',
    '--primary:',
    '--secondary:',
    '--accent:',
    '--danger:',
    '--ct-cursor-ring:',
    '--ct-cursor-dot:',
    '--ct-cursor-hover:',
  ];

  for (const token of requiredTokens) {
    assert.ok(css.includes(token), `Missing centralized semantic token ${token}`);
  }
});

test('public/theme-init.js validates stored colorTheme against all 6 themes', () => {
  const script = fs.readFileSync(path.resolve(process.cwd(), 'public/theme-init.js'), 'utf8');
  for (const theme of COLOR_THEMES) {
    assert.ok(script.includes(`'${theme.id}'`), `theme-init.js missing theme id ${theme.id}`);
  }
  assert.ok(script.includes('civictrack_theme'));
  assert.ok(script.includes('civictrack_color_theme'));
});
