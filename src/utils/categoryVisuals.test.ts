import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_CATEGORIES } from './civicLogic';
import { ALL_CATEGORY_VISUAL_IDS, getCategoryVisual } from './categoryVisuals';

test('Every DEFAULT_CATEGORIES entry and extended alias maps to a cohesive visual identity', () => {
  for (const cat of DEFAULT_CATEGORIES) {
    assert.ok(
      ALL_CATEGORY_VISUAL_IDS.includes(cat.id),
      `Expected category ${cat.id} in ALL_CATEGORY_VISUAL_IDS`
    );
    const meta = getCategoryVisual(cat.id);
    assert.equal(meta.id, cat.id);
    assert.ok(meta.accentHex.startsWith('#'));
    assert.ok(meta.badgeClass.includes('dark:'));
    assert.ok(meta.iconSurfaceClass.length > 0);
  }

  for (const alias of ['electricity', 'public-safety', 'encroachment', 'air-noise-pollution']) {
    const meta = getCategoryVisual(alias);
    assert.equal(meta.id, alias);
  }

  assert.equal(getCategoryVisual('unknown-fallback').id, 'other-civic');
});

test('ReportIssuePage and IssueCard integrate CategorySelectionCard, CategoryIllustration, and CategoryBadge', () => {
  const reportSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/pages/ReportIssuePage.tsx'),
    'utf8'
  );
  assert.ok(reportSrc.includes('<CategorySelectionCard'));
  assert.ok(reportSrc.includes('<CategoryIllustration'));

  const cardSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/IssueCard.tsx'),
    'utf8'
  );
  assert.ok(cardSrc.includes('<CategoryBadge'));
  assert.ok(cardSrc.includes('<CivicImage'));

  const imgSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/CivicImage.tsx'),
    'utf8'
  );
  assert.ok(imgSrc.includes("loading = 'lazy'"));
});
