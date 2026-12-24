import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getAdminFirestore, getAdminStorageBucket } from './adminFirestore';
import {
  getMimeForSafeFilename,
  isSafeUploadFilename,
  validateImageBuffer,
  type AllowedImageMime,
} from '../validation';

export interface StripMetadataResult {
  buffer: Buffer;
  metadataStripped: boolean;
  strippedSegmentsCount: number;
}

export interface StoredUploadRecord {
  filename: string;
  url: string;
  mimeType: AllowedImageMime;
  size: number;
  ownerUid: string;
  metadataStripped: boolean;
  createdAt: string;
}

const DEFAULT_UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const MANIFEST_FILENAME = '.upload-manifest.json';
const UPLOADED_MEDIA_COLLECTION = 'uploaded_media';
const MAX_FIRESTORE_MEDIA_BYTES = 700 * 1024;

/**
 * Removes JPEG APP1-APP15 (including EXIF GPS/device & XMP/IPTC) and COM comment segments
 * cleanly while preserving SOF, DHT, DQT, DRI, APP0 (JFIF), and SOS entropy stream.
 */
export function stripJpegMetadata(input: Buffer): StripMetadataResult {
  if (input.length < 4 || input[0] !== 0xff || input[1] !== 0xd8) {
    return { buffer: input, metadataStripped: false, strippedSegmentsCount: 0 };
  }

  const out: Buffer[] = [Buffer.from([0xff, 0xd8])];
  let offset = 2;
  let stripped = 0;

  while (offset < input.length) {
    if (input[offset] !== 0xff) {
      // Unexpected framing; copy remaining payload conservatively
      out.push(input.subarray(offset));
      break;
    }

    // Skip fill bytes 0xFF
    while (offset < input.length && input[offset] === 0xff) {
      offset++;
    }
    if (offset >= input.length) break;

    const marker = input[offset];
    offset++;

    // EOI (0xD9)
    if (marker === 0xd9) {
      out.push(Buffer.from([0xff, 0xd9]));
      break;
    }

    // Standalone markers (TEM 0x01 or RST0-RST7 0xD0-0xD7)
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      out.push(Buffer.from([0xff, marker]));
      continue;
    }

    // SOS (0xDA): header length followed by compressed scan payload through EOI
    if (marker === 0xda) {
      out.push(Buffer.from([0xff, marker]));
      out.push(input.subarray(offset));
      break;
    }

    if (offset + 2 > input.length) {
      out.push(Buffer.from([0xff, marker]));
      out.push(input.subarray(offset));
      break;
    }

    const segmentLen = input.readUInt16BE(offset);
    if (segmentLen < 2 || offset + segmentLen > input.length) {
      out.push(Buffer.from([0xff, marker]));
      out.push(input.subarray(offset));
      break;
    }

    // APP1..APP15 (0xE1..0xEF) and COM (0xFE) hold EXIF, XMP, GPS, IPTC, ICC, comments
    const isSensitiveMetadataSegment =
      (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;

    if (isSensitiveMetadataSegment) {
      stripped++;
    } else {
      out.push(Buffer.from([0xff, marker]));
      out.push(input.subarray(offset, offset + segmentLen));
    }

    offset += segmentLen;
  }

  return {
    buffer: stripped > 0 ? Buffer.concat(out) : input,
    metadataStripped: stripped > 0,
    strippedSegmentsCount: stripped,
  };
}

/**
 * Removes non-essential PNG metadata chunks (`eXIf`, `tEXt`, `zTXt`, `iTXt`, `tIME`, `pHYs`, `sRGB`, `iCCP`, `cHRM`)
 * while preserving critical structural and transparency chunks (`IHDR`, `PLTE`, `IDAT`, `IEND`, `tRNS`).
 */
export function stripPngMetadata(input: Buffer): StripMetadataResult {
  const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (input.length < 8 || !input.subarray(0, 8).equals(PNG_SIG)) {
    return { buffer: input, metadataStripped: false, strippedSegmentsCount: 0 };
  }

  const KEEP_CHUNKS = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS']);
  const out: Buffer[] = [PNG_SIG];
  let offset = 8;
  let stripped = 0;

  while (offset + 12 <= input.length) {
    const dataLen = input.readUInt32BE(offset);
    const totalChunkLen = 12 + dataLen;
    if (offset + totalChunkLen > input.length) {
      // Truncated chunk: preserve remainder verbatim
      out.push(input.subarray(offset));
      break;
    }

    const type = input.subarray(offset + 4, offset + 8).toString('ascii');
    if (KEEP_CHUNKS.has(type)) {
      out.push(input.subarray(offset, offset + totalChunkLen));
    } else {
      stripped++;
    }

    offset += totalChunkLen;
    if (type === 'IEND') break;
  }

  return {
    buffer: stripped > 0 ? Buffer.concat(out) : input,
    metadataStripped: stripped > 0,
    strippedSegmentsCount: stripped,
  };
}

/**
 * Removes WebP RIFF `EXIF`, `XMP `, and `ICCP` metadata chunks while updating RIFF size cleanly.
 */
export function stripWebpMetadata(input: Buffer): StripMetadataResult {
  if (
    input.length < 12 ||
    input.subarray(0, 4).toString('ascii') !== 'RIFF' ||
    input.subarray(8, 12).toString('ascii') !== 'WEBP'
  ) {
    return { buffer: input, metadataStripped: false, strippedSegmentsCount: 0 };
  }

  const STRIP_CHUNKS = new Set(['EXIF', 'XMP ', 'ICCP']);
  const bodyChunks: Buffer[] = [Buffer.from('WEBP', 'ascii')];
  let offset = 12;
  let stripped = 0;

  while (offset + 8 <= input.length) {
    const fourCc = input.subarray(offset, offset + 4).toString('ascii');
    const chunkSize = input.readUInt32LE(offset + 4);
    const paddedSize = chunkSize + (chunkSize % 2);
    const totalChunkLen = 8 + paddedSize;

    if (offset + 8 + chunkSize > input.length) {
      bodyChunks.push(input.subarray(offset));
      break;
    }

    const sliceEnd = Math.min(input.length, offset + totalChunkLen);
    if (STRIP_CHUNKS.has(fourCc)) {
      stripped++;
    } else {
      bodyChunks.push(input.subarray(offset, sliceEnd));
    }
    offset += totalChunkLen;
  }

  if (stripped === 0) {
    return { buffer: input, metadataStripped: false, strippedSegmentsCount: 0 };
  }

  const body = Buffer.concat(bodyChunks);
  const riffHeader = Buffer.alloc(8);
  riffHeader.write('RIFF', 0, 'ascii');
  riffHeader.writeUInt32LE(body.length, 4);
  return {
    buffer: Buffer.concat([riffHeader, body]),
    metadataStripped: true,
    strippedSegmentsCount: stripped,
  };
}

export function stripImageMetadata(
  buffer: Buffer,
  mime: AllowedImageMime
): StripMetadataResult {
  if (mime === 'image/jpeg') return stripJpegMetadata(buffer);
  if (mime === 'image/png') return stripPngMetadata(buffer);
  if (mime === 'image/webp') return stripWebpMetadata(buffer);
  return { buffer, metadataStripped: false, strippedSegmentsCount: 0 };
}

function getManifestPath(uploadsDir: string): string {
  return path.resolve(uploadsDir, MANIFEST_FILENAME);
}

function readManifest(uploadsDir: string): Record<string, { ownerUid: string; createdAt: string }> {
  try {
    const p = getManifestPath(uploadsDir);
    if (!fs.existsSync(p)) return {};
    const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeManifest(
  uploadsDir: string,
  manifest: Record<string, { ownerUid: string; createdAt: string }>
): void {
  try {
    fs.writeFileSync(getManifestPath(uploadsDir), JSON.stringify(manifest, null, 2), {
      mode: 0o640,
    });
  } catch {
    // Manifest persistence should never crash active requests
  }
}

export async function processAndSaveUpload(params: {
  buffer: Buffer;
  declaredMime?: string;
  ownerUid: string;
  uploadsDir?: string;
}): Promise<StoredUploadRecord> {
  const uploadsDir = params.uploadsDir ?? DEFAULT_UPLOADS_DIR;
  fs.mkdirSync(uploadsDir, { recursive: true });

  const validation = validateImageBuffer(params.buffer, params.declaredMime);
  if (!validation.valid || !validation.detectedMime || !validation.extension) {
    throw new MediaUploadError(validation.error || 'Invalid image payload.', 400);
  }

  const sanitized = stripImageMetadata(params.buffer, validation.detectedMime);
  const recheck = validateImageBuffer(sanitized.buffer, validation.detectedMime);
  if (!recheck.valid) {
    throw new MediaUploadError('Image failed integrity check after metadata scrubbing.', 400);
  }

  const filename = `${crypto.randomUUID()}.${validation.extension}`;
  const destination = path.resolve(uploadsDir, filename);
  if (!destination.startsWith(uploadsDir + path.sep)) {
    throw new MediaUploadError('Invalid upload destination.', 400);
  }

  await fs.promises.writeFile(destination, sanitized.buffer, { mode: 0o640 });

  const createdAt = new Date().toISOString();
  const manifest = readManifest(uploadsDir);
  manifest[filename] = { ownerUid: params.ownerUid, createdAt };
  writeManifest(uploadsDir, manifest);

  // Persist to Firebase Storage bucket when FIREBASE_STORAGE_BUCKET is configured
  let storedInBucket = false;
  try {
    const bucket = getAdminStorageBucket();
    if (bucket) {
      await bucket.file(`issues/uploads/${filename}`).save(sanitized.buffer, {
        contentType: validation.detectedMime,
        metadata: {
          cacheControl: 'public, max-age=86400',
          metadata: { ownerUid: params.ownerUid },
        },
      });
      storedInBucket = true;
    }
  } catch {
    storedInBucket = false;
  }

  // Persist compressed image in Firestore when Storage bucket is unavailable
  if (!storedInBucket && sanitized.buffer.length <= MAX_FIRESTORE_MEDIA_BYTES) {
    try {
      const db = getAdminFirestore();
      if (db) {
        await db.collection(UPLOADED_MEDIA_COLLECTION).doc(filename).set({
          filename,
          mimeType: validation.detectedMime,
          size: sanitized.buffer.length,
          ownerUid: params.ownerUid,
          metadataStripped: sanitized.metadataStripped,
          dataBase64: sanitized.buffer.toString('base64'),
          createdAt,
        });
      }
    } catch {
      // Non-fatal: local disk copy remains available for current instance
    }
  }

  return {
    filename,
    url: `/api/uploads/${filename}`,
    mimeType: validation.detectedMime,
    size: sanitized.buffer.length,
    ownerUid: params.ownerUid,
    metadataStripped: sanitized.metadataStripped,
    createdAt,
  };
}

export async function resolveUploadMedia(
  filename: string,
  uploadsDir = DEFAULT_UPLOADS_DIR
): Promise<{ targetPath?: string; buffer?: Buffer; mimeType: AllowedImageMime } | null> {
  const local = resolveSafeUploadFile(filename, uploadsDir);
  if (local) {
    return local;
  }

  const mimeType = getMimeForSafeFilename(filename);
  if (!mimeType || !isSafeUploadFilename(filename)) {
    return null;
  }

  // Try Firebase Storage bucket first when configured
  try {
    const bucket = getAdminStorageBucket();
    if (bucket) {
      const file = bucket.file(`issues/uploads/${filename}`);
      const [exists] = await file.exists();
      if (exists) {
        const [buffer] = await file.download();
        const integrity = validateImageBuffer(buffer, mimeType);
        if (integrity.valid) {
          return { buffer, mimeType };
        }
      }
    }
  } catch {
    // Fall through to Firestore uploaded_media backup
  }

  try {
    const db = getAdminFirestore();
    if (!db) return null;
    const snap = await db.collection(UPLOADED_MEDIA_COLLECTION).doc(filename).get();
    if (!snap.exists) return null;
    const data = snap.data() as { dataBase64?: unknown; mimeType?: unknown } | undefined;
    if (!data || typeof data.dataBase64 !== 'string' || !data.dataBase64) {
      return null;
    }
    const buffer = Buffer.from(data.dataBase64, 'base64');
    if (buffer.length === 0) return null;
    const integrity = validateImageBuffer(buffer, mimeType);
    if (!integrity.valid) return null;

    // Best-effort re-warm local disk cache
    try {
      fs.mkdirSync(uploadsDir, { recursive: true });
      const targetPath = path.resolve(uploadsDir, filename);
      if (targetPath.startsWith(uploadsDir + path.sep)) {
        void fs.promises.writeFile(targetPath, buffer, { mode: 0o640 }).catch(() => {});
      }
    } catch {
      // Ignore cache warm error
    }

    return { buffer, mimeType };
  } catch {
    return null;
  }
}

export function resolveSafeUploadFile(
  filename: string,
  uploadsDir = DEFAULT_UPLOADS_DIR
): { targetPath: string; mimeType: AllowedImageMime } | null {
  const mimeType = getMimeForSafeFilename(filename);
  if (!mimeType || !isSafeUploadFilename(filename)) {
    return null;
  }
  const targetPath = path.resolve(uploadsDir, filename);
  if (!targetPath.startsWith(uploadsDir + path.sep) || !fs.existsSync(targetPath)) {
    return null;
  }
  return { targetPath, mimeType };
}

export async function deleteUploadedMediaFile(params: {
  filename: string;
  actorUid: string;
  isAdmin: boolean;
  uploadsDir?: string;
}): Promise<{ deleted: true; filename: string }> {
  const uploadsDir = params.uploadsDir ?? DEFAULT_UPLOADS_DIR;
  if (!isSafeUploadFilename(params.filename)) {
    throw new MediaUploadError('Invalid filename format.', 400);
  }

  const resolved = resolveSafeUploadFile(params.filename, uploadsDir);
  const manifest = readManifest(uploadsDir);
  let record = manifest[params.filename];

  const db = getAdminFirestore();
  let firestoreSnapExists = false;
  if (db) {
    try {
      const snap = await db.collection(UPLOADED_MEDIA_COLLECTION).doc(params.filename).get();
      if (snap.exists) {
        firestoreSnapExists = true;
        const data = snap.data() as { ownerUid?: string; createdAt?: string } | undefined;
        if (!record && data?.ownerUid) {
          record = { ownerUid: data.ownerUid, createdAt: data.createdAt || '' };
        }
      }
    } catch {
      // Ignore Firestore lookup error when deleting local file
    }
  }

  if (!resolved && !firestoreSnapExists) {
    throw new MediaUploadError('Image not found.', 404);
  }

  if (!params.isAdmin) {
    if (!record || record.ownerUid !== params.actorUid) {
      throw new MediaUploadError('Only the uploader or an administrator can delete this image.', 403);
    }
  }

  if (resolved) {
    await fs.promises.unlink(resolved.targetPath);
  }
  if (record) {
    delete manifest[params.filename];
    writeManifest(uploadsDir, manifest);
  }
  if (db && firestoreSnapExists) {
    await db.collection(UPLOADED_MEDIA_COLLECTION).doc(params.filename).delete().catch(() => {});
  }

  return { deleted: true, filename: params.filename };
}

export class MediaUploadError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}
