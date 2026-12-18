import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateImageBuffer,
  sanitizePlainText,
  isSafeUploadFilename,
  buildOpenApiSpec,
} from './validation';

test('validateImageBuffer accepts valid PNG magic bytes', () => {
  const pngHeader = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);
  const res = validateImageBuffer(pngHeader, 'image/png');
  assert.equal(res.valid, true);
  assert.equal(res.detectedMime, 'image/png');
  assert.equal(res.extension, 'png');
});

test('validateImageBuffer accepts valid JPEG magic bytes', () => {
  const jpgHeader = Buffer.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  ]);
  const res = validateImageBuffer(jpgHeader, 'image/jpeg');
  assert.equal(res.valid, true);
  assert.equal(res.extension, 'jpg');
});

test('validateImageBuffer rejects executable or disguised HTML payloads', () => {
  const fakePayload = Buffer.from('<script>alert(1)</script>html payload');
  const res = validateImageBuffer(fakePayload, 'image/png');
  assert.equal(res.valid, false);
  assert.match(res.error ?? '', /Executable, markup, or SVG payloads are strictly prohibited/i);
});

test('validateImageBuffer rejects MIME spoofing mismatch', () => {
  const pngHeader = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);
  const res = validateImageBuffer(pngHeader, 'image/jpeg');
  assert.equal(res.valid, false);
  assert.match(res.error ?? '', /MIME mismatch/i);
});

test('isSafeUploadFilename blocks path traversal and non-UUID names', () => {
  assert.equal(isSafeUploadFilename('550e8400-e29b-41d4-a716-446655440000.jpg'), true);
  assert.equal(isSafeUploadFilename('../etc/passwd'), false);
  assert.equal(isSafeUploadFilename('evil.svg'), false);
});

test('sanitizePlainText strips control characters and enforces max length', () => {
  const dirty = '  Broken lamp\u0000 on 5th Ave\u0007  ';
  assert.equal(sanitizePlainText(dirty, 14), 'Broken lamp on');
});

test('buildOpenApiSpec documents auth, upload, and AI routes', () => {
  const spec = buildOpenApiSpec('http://localhost:3000');
  assert.ok(spec.paths['/api/ai/analyze']);
  assert.ok(spec.paths['/api/uploads/image']);
  assert.ok(spec.paths['/api/auth/me']);
});
