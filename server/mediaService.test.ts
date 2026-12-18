import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  deleteUploadedMediaFile,
  MediaUploadError,
  processAndSaveUpload,
  resolveSafeUploadFile,
  stripJpegMetadata,
  stripPngMetadata,
  stripWebpMetadata,
} from './services/mediaService';
import { validateImageBuffer } from './validation';

function buildSyntheticJpegWithExifAndCom(): Buffer {
  const soi = Buffer.from([0xff, 0xd8]);
  // APP0 JFIF (kept)
  const app0Data = Buffer.from('JFIF\0\x01\x01\x00\x00\x01\x00\x01\x00\x00', 'binary');
  const app0 = Buffer.concat([
    Buffer.from([0xff, 0xe0, 0x00, app0Data.length + 2]),
    app0Data,
  ]);
  // APP1 EXIF with fake GPS / phone tag (stripped)
  const app1Payload = Buffer.from('Exif\0\0GPSLatitude:28.6139N;Device=Pixel9', 'utf8');
  const app1 = Buffer.concat([
    Buffer.from([0xff, 0xe1, 0x00, app1Payload.length + 2]),
    app1Payload,
  ]);
  // COM comment (stripped)
  const comPayload = Buffer.from('Sensitive camera comment', 'utf8');
  const com = Buffer.concat([
    Buffer.from([0xff, 0xfe, 0x00, comPayload.length + 2]),
    comPayload,
  ]);
  // Minimal SOF0 frame header (kept)
  const sof0Data = Buffer.from([0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00]);
  const sof0 = Buffer.concat([
    Buffer.from([0xff, 0xc0, 0x00, sof0Data.length + 2]),
    sof0Data,
  ]);
  // SOS + scan + EOI
  const sos = Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0xaa, 0xff, 0xd9]);

  return Buffer.concat([soi, app0, app1, com, sof0, sos]);
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); // synthetic test CRC placeholder
  return Buffer.concat([len, typeBuf, data, crc]);
}

function buildSyntheticPngWithMetadata(): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdrData = Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0]);
  const ihdr = makePngChunk('IHDR', ihdrData);
  const exif = makePngChunk('eXIf', Buffer.from('GPS=12.9352,77.6245', 'utf8'));
  const text = makePngChunk('tEXt', Buffer.from('Software\0SpyCam', 'utf8'));
  const itxt = makePngChunk('iTXt', Buffer.from('XML:com.adobe.xmp\0<xmp/>', 'utf8'));
  const idat = makePngChunk('IDAT', Buffer.from([0x78, 0x9c, 0x63, 0x00, 0x00, 0x00, 0x02, 0x00, 0x01]));
  const iend = makePngChunk('IEND', Buffer.alloc(0));
  return Buffer.concat([sig, ihdr, exif, text, itxt, idat, iend]);
}

function makeWebpChunk(fourCc: string, payload: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.write(fourCc, 0, 'ascii');
  head.writeUInt32LE(payload.length, 4);
  const pad = payload.length % 2 === 1 ? Buffer.from([0x00]) : Buffer.alloc(0);
  return Buffer.concat([head, payload, pad]);
}

function buildSyntheticWebpWithExif(): Buffer {
  const vp8 = makeWebpChunk('VP8 ', Buffer.from([0x30, 0x01, 0x00, 0x9d, 0x01, 0x2a, 0x01, 0x00, 0x01, 0x00]));
  const exif = makeWebpChunk('EXIF', Buffer.from('Exif\0\0GPS=19.0760,72.8777', 'utf8'));
  const xmp = makeWebpChunk('XMP ', Buffer.from('<x:xmpmeta>UserLocation</x:xmpmeta>', 'utf8'));
  const body = Buffer.concat([Buffer.from('WEBP', 'ascii'), vp8, exif, xmp]);
  const riff = Buffer.alloc(8);
  riff.write('RIFF', 0, 'ascii');
  riff.writeUInt32LE(body.length, 4);
  return Buffer.concat([riff, body]);
}

test('stripJpegMetadata removes EXIF APP1 and COM markers while keeping valid JPEG header & scan data', () => {
  const raw = buildSyntheticJpegWithExifAndCom();
  const res = stripJpegMetadata(raw);

  assert.equal(res.metadataStripped, true);
  assert.equal(res.strippedSegmentsCount, 2);
  assert.equal(res.buffer.includes(Buffer.from('Exif')), false);
  assert.equal(res.buffer.includes(Buffer.from('Pixel9')), false);
  assert.equal(res.buffer.includes(Buffer.from('Sensitive camera comment')), false);
  assert.equal(res.buffer.includes(Buffer.from('JFIF')), true);
  assert.equal(validateImageBuffer(res.buffer, 'image/jpeg').valid, true);
});

test('stripPngMetadata removes eXIf, tEXt, iTXt chunks and preserves IHDR, IDAT, IEND', () => {
  const raw = buildSyntheticPngWithMetadata();
  const res = stripPngMetadata(raw);

  assert.equal(res.metadataStripped, true);
  assert.equal(res.strippedSegmentsCount, 3);
  assert.equal(res.buffer.includes(Buffer.from('eXIf')), false);
  assert.equal(res.buffer.includes(Buffer.from('SpyCam')), false);
  assert.equal(res.buffer.includes(Buffer.from('xmp')), false);
  assert.equal(res.buffer.includes(Buffer.from('IHDR')), true);
  assert.equal(res.buffer.includes(Buffer.from('IDAT')), true);
  assert.equal(res.buffer.includes(Buffer.from('IEND')), true);
  assert.equal(validateImageBuffer(res.buffer, 'image/png').valid, true);
});

test('stripWebpMetadata removes EXIF and XMP RIFF chunks and updates RIFF byte size', () => {
  const raw = buildSyntheticWebpWithExif();
  const res = stripWebpMetadata(raw);

  assert.equal(res.metadataStripped, true);
  assert.equal(res.strippedSegmentsCount, 2);
  assert.equal(res.buffer.includes(Buffer.from('EXIF')), false);
  assert.equal(res.buffer.includes(Buffer.from('UserLocation')), false);
  assert.equal(res.buffer.includes(Buffer.from('VP8 ')), true);
  assert.equal(res.buffer.readUInt32LE(4), res.buffer.length - 8);
  assert.equal(validateImageBuffer(res.buffer, 'image/webp').valid, true);
});

test('processAndSaveUpload rejects spoofed SVG, executables, and MIME mismatches', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'civictrack-media-test-'));
  try {
    await assert.rejects(
      () =>
        processAndSaveUpload({
          buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
          declaredMime: 'image/png',
          ownerUid: 'user-1',
          uploadsDir: tempDir,
        }),
      (err: unknown) => err instanceof MediaUploadError && err.statusCode === 400
    );

    const validJpeg = buildSyntheticJpegWithExifAndCom();
    await assert.rejects(
      () =>
        processAndSaveUpload({
          buffer: validJpeg,
          declaredMime: 'image/png', // MIME mismatch
          ownerUid: 'user-1',
          uploadsDir: tempDir,
        }),
      (err: unknown) => err instanceof MediaUploadError && err.statusCode === 400
    );
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('processAndSaveUpload strips metadata, persists cleanly, and enforces owner/admin deletion & traversal protection', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'civictrack-media-test-'));
  try {
    const rawJpeg = buildSyntheticJpegWithExifAndCom();
    const stored = await processAndSaveUpload({
      buffer: rawJpeg,
      declaredMime: 'image/jpeg',
      ownerUid: 'citizen-owner-1',
      uploadsDir: tempDir,
    });

    assert.equal(stored.metadataStripped, true);
    assert.equal(stored.mimeType, 'image/jpeg');
    assert.match(stored.filename, /^[a-f0-9-]{36}\.jpg$/);
    assert.equal(stored.url, `/api/uploads/${stored.filename}`);

    // Confirm persisted bytes do not contain EXIF
    const resolved = resolveSafeUploadFile(stored.filename, tempDir);
    assert.ok(resolved);
    const savedBytes = fs.readFileSync(resolved!.targetPath);
    assert.equal(savedBytes.includes(Buffer.from('Pixel9')), false);

    // Reject path traversal
    assert.equal(resolveSafeUploadFile('../package.json', tempDir), null);
    await assert.rejects(
      () =>
        deleteUploadedMediaFile({
          filename: '../secret.jpg',
          actorUid: 'citizen-owner-1',
          isAdmin: false,
          uploadsDir: tempDir,
        }),
      (err: unknown) => err instanceof MediaUploadError && err.statusCode === 400
    );

    // Non-owner non-admin receives 403
    await assert.rejects(
      () =>
        deleteUploadedMediaFile({
          filename: stored.filename,
          actorUid: 'other-user-2',
          isAdmin: false,
          uploadsDir: tempDir,
        }),
      (err: unknown) => err instanceof MediaUploadError && err.statusCode === 403
    );

    // Owner deletes cleanly
    const deleted = await deleteUploadedMediaFile({
      filename: stored.filename,
      actorUid: 'citizen-owner-1',
      isAdmin: false,
      uploadsDir: tempDir,
    });
    assert.equal(deleted.deleted, true);
    assert.equal(resolveSafeUploadFile(stored.filename, tempDir), null);

    // Admin can delete another user's upload
    const second = await processAndSaveUpload({
      buffer: buildSyntheticPngWithMetadata(),
      declaredMime: 'image/png',
      ownerUid: 'citizen-owner-2',
      uploadsDir: tempDir,
    });
    const adminDeleted = await deleteUploadedMediaFile({
      filename: second.filename,
      actorUid: 'admin-uid',
      isAdmin: true,
      uploadsDir: tempDir,
    });
    assert.equal(adminDeleted.deleted, true);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
