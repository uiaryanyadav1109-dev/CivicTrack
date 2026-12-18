export type PhotoEvidenceOrigin =
  | 'camera_gps'
  | 'exif_photo'
  | 'device_gps'
  | 'map_pin'
  | 'manual_address';

export interface PhotoEvidenceItem {
  url: string;
  caption?: string;
  origin: PhotoEvidenceOrigin;
  capturedAt: string;
  exifLatitude?: number;
  exifLongitude?: number;
}

export interface ExifGpsResult {
  status: 'found' | 'absent' | 'invalid';
  latitude: number | null;
  longitude: number | null;
  reason?: string;
}

function readUint16(view: DataView, offset: number, littleEndian: boolean): number {
  return view.getUint16(offset, littleEndian);
}

function readUint32(view: DataView, offset: number, littleEndian: boolean): number {
  return view.getUint32(offset, littleEndian);
}

function readRational(view: DataView, offset: number, littleEndian: boolean): number | null {
  if (offset + 8 > view.byteLength) return null;
  const num = view.getUint32(offset, littleEndian);
  const den = view.getUint32(offset + 4, littleEndian);
  if (den === 0) return null;
  const val = num / den;
  return Number.isFinite(val) ? val : null;
}

function dmsToDecimal(
  deg: number,
  min: number,
  sec: number,
  ref: string
): number | null {
  if (
    !Number.isFinite(deg) ||
    !Number.isFinite(min) ||
    !Number.isFinite(sec) ||
    deg < 0 ||
    min < 0 ||
    min >= 60 ||
    sec < 0 ||
    sec >= 60
  ) {
    return null;
  }
  let decimal = deg + min / 60 + sec / 3600;
  const upperRef = ref.toUpperCase();
  if (upperRef === 'S' || upperRef === 'W') {
    decimal = -decimal;
  } else if (upperRef !== 'N' && upperRef !== 'E') {
    return null;
  }
  return Number(decimal.toFixed(6));
}

/**
 * Pure JPEG EXIF APP1 TIFF GPS parser.
 * Never guesses coordinates: returns 'absent' if stripped or 'invalid' if malformed.
 */
export function extractJpegExifGps(bytes: Uint8Array): ExifGpsResult {
  if (bytes.byteLength < 12) {
    return { status: 'absent', latitude: null, longitude: null, reason: 'File too small for EXIF.' };
  }
  // Check JPEG SOI marker 0xFF 0xD8
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return { status: 'absent', latitude: null, longitude: null, reason: 'Non-JPEG file has no JPEG EXIF APP1 block.' };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;

  while (offset + 4 <= bytes.byteLength) {
    if (bytes[offset] !== 0xff) {
      break;
    }
    const marker = bytes[offset + 1];
    // EOI or SOS (start of image scan data)
    if (marker === 0xd9 || marker === 0xda) {
      break;
    }
    // Standalone markers without length
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }

    const segmentLength = view.getUint16(offset + 2, false);
    if (segmentLength < 2 || offset + 2 + segmentLength > bytes.byteLength) {
      break;
    }

    // APP1 0xFFE1 with "Exif\0\0"
    if (
      marker === 0xe1 &&
      segmentLength >= 14 &&
      bytes[offset + 4] === 0x45 && // E
      bytes[offset + 5] === 0x78 && // x
      bytes[offset + 6] === 0x69 && // i
      bytes[offset + 7] === 0x66 && // f
      bytes[offset + 8] === 0x00 &&
      bytes[offset + 9] === 0x00
    ) {
      const tiffStart = offset + 10;
      const tiffEnd = offset + 2 + segmentLength;
      if (tiffStart + 8 > tiffEnd) {
        return { status: 'invalid', latitude: null, longitude: null, reason: 'Truncated EXIF TIFF header.' };
      }

      const byteOrder0 = bytes[tiffStart];
      const byteOrder1 = bytes[tiffStart + 1];
      const littleEndian = byteOrder0 === 0x49 && byteOrder1 === 0x49; // "II"
      const bigEndian = byteOrder0 === 0x4d && byteOrder1 === 0x4d; // "MM"
      if (!littleEndian && !bigEndian) {
        return { status: 'invalid', latitude: null, longitude: null, reason: 'Unknown TIFF byte order.' };
      }

      if (readUint16(view, tiffStart + 2, littleEndian) !== 42) {
        return { status: 'invalid', latitude: null, longitude: null, reason: 'Invalid TIFF magic number.' };
      }

      const ifd0Offset = readUint32(view, tiffStart + 4, littleEndian);
      const ifd0Pos = tiffStart + ifd0Offset;
      if (ifd0Pos + 2 > tiffEnd) {
        return { status: 'absent', latitude: null, longitude: null };
      }

      const ifd0Count = readUint16(view, ifd0Pos, littleEndian);
      let gpsIfdOffset: number | null = null;
      for (let i = 0; i < ifd0Count; i++) {
        const entryPos = ifd0Pos + 2 + i * 12;
        if (entryPos + 12 > tiffEnd) break;
        const tag = readUint16(view, entryPos, littleEndian);
        if (tag === 0x8825) {
          gpsIfdOffset = readUint32(view, entryPos + 8, littleEndian);
          break;
        }
      }

      if (gpsIfdOffset === null) {
        return {
          status: 'absent',
          latitude: null,
          longitude: null,
          reason: 'No EXIF GPS metadata found in image.',
        };
      }

      const gpsPos = tiffStart + gpsIfdOffset;
      if (gpsPos + 2 > tiffEnd) {
        return { status: 'invalid', latitude: null, longitude: null, reason: 'Truncated GPS IFD.' };
      }

      const gpsCount = readUint16(view, gpsPos, littleEndian);
      let latRef = '';
      let lngRef = '';
      let latDms: [number, number, number] | null = null;
      let lngDms: [number, number, number] | null = null;

      for (let i = 0; i < gpsCount; i++) {
        const entryPos = gpsPos + 2 + i * 12;
        if (entryPos + 12 > tiffEnd) break;
        const tag = readUint16(view, entryPos, littleEndian);
        const type = readUint16(view, entryPos + 2, littleEndian);
        const count = readUint32(view, entryPos + 4, littleEndian);

        if (tag === 1 && type === 2 && count >= 1) {
          // GPSLatitudeRef ASCII (stored inline in 4 bytes when <= 4 bytes)
          const ch = bytes[entryPos + 8];
          latRef = String.fromCharCode(ch);
        } else if (tag === 3 && type === 2 && count >= 1) {
          // GPSLongitudeRef ASCII
          const ch = bytes[entryPos + 8];
          lngRef = String.fromCharCode(ch);
        } else if ((tag === 2 || tag === 4) && (type === 5 || type === 10) && count >= 3) {
          const valOffset = tiffStart + readUint32(view, entryPos + 8, littleEndian);
          if (valOffset + 24 <= tiffEnd) {
            const d = readRational(view, valOffset, littleEndian);
            const m = readRational(view, valOffset + 8, littleEndian);
            const s = readRational(view, valOffset + 16, littleEndian);
            if (d !== null && m !== null && s !== null) {
              if (tag === 2) latDms = [d, m, s];
              if (tag === 4) lngDms = [d, m, s];
            }
          }
        }
      }

      if (!latDms || !lngDms || !latRef || !lngRef) {
        return {
          status: 'absent',
          latitude: null,
          longitude: null,
          reason: 'Incomplete EXIF GPS tags (metadata stripped or unavailable).',
        };
      }

      const lat = dmsToDecimal(latDms[0], latDms[1], latDms[2], latRef);
      const lng = dmsToDecimal(lngDms[0], lngDms[1], lngDms[2], lngRef);
      if (
        lat === null ||
        lng === null ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180 ||
        (lat === 0 && lng === 0)
      ) {
        return {
          status: 'invalid',
          latitude: null,
          longitude: null,
          reason: 'EXIF GPS coordinates failed range validation.',
        };
      }

      return { status: 'found', latitude: lat, longitude: lng };
    }

    offset += 2 + segmentLength;
  }

  return {
    status: 'absent',
    latitude: null,
    longitude: null,
    reason: 'No EXIF GPS block found (browser or gallery may have stripped location tags).',
  };
}

export async function readPhotoExifGps(file: File): Promise<ExifGpsResult> {
  if (!file || file.type === 'image/png') {
    return {
      status: 'absent',
      latitude: null,
      longitude: null,
      reason: 'PNG uploads typically do not carry EXIF GPS metadata.',
    };
  }
  try {
    // Only need the first 128 KB where EXIF APP1 headers live
    const headSlice = file.slice(0, 128 * 1024);
    const buffer = await headSlice.arrayBuffer();
    return extractJpegExifGps(new Uint8Array(buffer));
  } catch {
    return {
      status: 'absent',
      latitude: null,
      longitude: null,
      reason: 'Could not read image metadata.',
    };
  }
}

export interface CompressedImageResult {
  file: File;
  wasCompressed: boolean;
  originalBytes: number;
  compressedBytes: number;
  width?: number;
  height?: number;
}

/**
 * Browser-side lossless-orientation canvas compression so mobile photos upload reliably
 * on 3G/4G connections while remaining under the 5 MB server cap.
 */
export async function compressImageFile(
  file: File,
  options: { maxEdgePx?: number; quality?: number; maxTargetBytes?: number } = {}
): Promise<CompressedImageResult> {
  const maxEdgePx = options.maxEdgePx ?? 1600;
  const quality = options.quality ?? 0.84;
  const maxTargetBytes = options.maxTargetBytes ?? 1_500_000;

  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return {
      file,
      wasCompressed: false,
      originalBytes: file.size,
      compressedBytes: file.size,
    };
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = objectUrl;
    });
    URL.revokeObjectURL(objectUrl);

    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;
    if (!origW || !origH) {
      return { file, wasCompressed: false, originalBytes: file.size, compressedBytes: file.size };
    }

    const largestEdge = Math.max(origW, origH);
    const needsResize = largestEdge > maxEdgePx || file.size > maxTargetBytes;
    if (!needsResize) {
      return {
        file,
        wasCompressed: false,
        originalBytes: file.size,
        compressedBytes: file.size,
        width: origW,
        height: origH,
      };
    }

    const scale = largestEdge > maxEdgePx ? maxEdgePx / largestEdge : 1;
    const targetW = Math.max(1, Math.round(origW * scale));
    const targetH = Math.max(1, Math.round(origH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { file, wasCompressed: false, originalBytes: file.size, compressedBytes: file.size };
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const targetMime = file.type === 'image/png' && file.size <= maxTargetBytes ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, targetMime, quality)
    );
    if (!blob || blob.size >= file.size) {
      return {
        file,
        wasCompressed: false,
        originalBytes: file.size,
        compressedBytes: file.size,
        width: origW,
        height: origH,
      };
    }

    const baseName = file.name.replace(/\.[^.]+$/, '');
    const ext = targetMime === 'image/png' ? 'png' : 'jpg';
    const compressedFile = new File([blob], `${baseName}.${ext}`, {
      type: targetMime,
      lastModified: file.lastModified,
    });

    return {
      file: compressedFile,
      wasCompressed: true,
      originalBytes: file.size,
      compressedBytes: compressedFile.size,
      width: targetW,
      height: targetH,
    };
  } catch {
    return {
      file,
      wasCompressed: false,
      originalBytes: file.size,
      compressedBytes: file.size,
    };
  }
}

export function getOriginProvenanceLabel(origin: PhotoEvidenceOrigin): {
  label: string;
  hiLabel: string;
  detail: string;
} {
  switch (origin) {
    case 'camera_gps':
      return {
        label: 'Camera + Live Device GPS',
        hiLabel: 'कैमरा + लाइव डिवाइस GPS',
        detail: 'Captured in-session with browser geolocation permission.',
      };
    case 'exif_photo':
      return {
        label: 'Photo EXIF GPS',
        hiLabel: 'फ़ोटो EXIF GPS',
        detail: 'Coordinates read from JPEG EXIF metadata (citizen confirmed on map).',
      };
    case 'device_gps':
      return {
        label: 'Device GPS',
        hiLabel: 'डिवाइस GPS',
        detail: 'Captured from current browser/device GPS location.',
      };
    case 'map_pin':
      return {
        label: 'Selected on Map',
        hiLabel: 'मानचित्र पिन',
        detail: 'Placed manually on the interactive CivicTrack map.',
      };
    case 'manual_address':
    default:
      return {
        label: 'Manual India Address',
        hiLabel: 'मैनुअल पता',
        detail: 'Entered using Indian State, District, ULB, Ward, and PIN fields.',
      };
  }
}
