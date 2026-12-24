import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  deleteUploadedMediaFile,
  MediaUploadError,
  processAndSaveUpload,
  resolveUploadMedia,
} from './services/mediaService';
import { validateImageBuffer } from './validation';

// Minimal valid 1x1 PNG buffer
const VALID_1X1_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c636060606000000005000187713d020000000049454e44ae426082',
  'hex'
);

test('validateImageBuffer accepts real PNG and rejects SVG/script payloads', () => {
  const ok = validateImageBuffer(VALID_1X1_PNG, 'image/png');
  assert.equal(ok.valid, true);
  assert.equal(ok.detectedMime, 'image/png');

  const svgBuf = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  const bad = validateImageBuffer(svgBuf, 'image/png');
  assert.equal(bad.valid, false);
});

test('processAndSaveUpload, resolveUploadMedia, and deleteUploadedMediaFile enforce ownership and safe paths', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ct-media-test-'));
  try {
    const saved = await processAndSaveUpload({
      buffer: VALID_1X1_PNG,
      declaredMime: 'image/png',
      ownerUid: 'citizen-uid-1',
      uploadsDir: tmpDir,
    });
    assert.ok(saved.url.startsWith('/api/uploads/'));
    assert.equal(saved.mimeType, 'image/png');

    const resolved = await resolveUploadMedia(saved.filename, tmpDir);
    assert.ok(resolved);
    assert.equal(resolved.mimeType, 'image/png');

    // Path traversal / invalid filename rejected cleanly
    assert.equal(await resolveUploadMedia('../secret.png', tmpDir), null);

    // Cross-user deletion denied
    await assert.rejects(
      () =>
        deleteUploadedMediaFile({
          filename: saved.filename,
          actorUid: 'other-citizen',
          isAdmin: false,
          uploadsDir: tmpDir,
        }),
      (err: unknown) => err instanceof MediaUploadError && err.statusCode === 403
    );

    // Owner deletion succeeds
    const deleted = await deleteUploadedMediaFile({
      filename: saved.filename,
      actorUid: 'citizen-uid-1',
      isAdmin: false,
      uploadsDir: tmpDir,
    });
    assert.equal(deleted.deleted, true);
    assert.equal(await resolveUploadMedia(saved.filename, tmpDir), null);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('IssueCard uses CivicImage fallback and CivicEvidenceGallery supports keyboard lightbox', () => {
  const cardSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/IssueCard.tsx'), 'utf8');
  assert.ok(cardSrc.includes('<CivicImage'));

  const gallerySrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/CivicEvidenceGallery.tsx'),
    'utf8'
  );
  assert.ok(gallerySrc.includes("e.key === 'Escape'"));
  assert.ok(gallerySrc.includes("e.key === 'ArrowRight'"));
  assert.ok(gallerySrc.includes("e.key === 'ArrowLeft'"));

  const detailsSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/pages/IssueDetailsPage.tsx'),
    'utf8'
  );
  assert.ok(detailsSrc.includes('<CivicEvidenceGallery'));
  assert.ok(detailsSrc.includes('<BeforeAfterComparison'));

  const reportSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/pages/ReportIssuePage.tsx'),
    'utf8'
  );
  assert.ok(reportSrc.includes('<CivicImage'));
  assert.ok(reportSrc.includes('URL.revokeObjectURL'));
});
