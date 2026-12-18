import test from 'node:test';
import assert from 'node:assert/strict';
import { extractJpegExifGps, getOriginProvenanceLabel } from './mediaCapture';

/**
 * Builds a minimal valid JPEG containing an APP1 EXIF TIFF block (big-endian "MM") with GPS IFD.
 */
function buildTestJpegWithGps(params: {
  latRef: 'N' | 'S';
  latDms: [number, number, number];
  lngRef: 'E' | 'W';
  lngDms: [number, number, number];
  zeroDenom?: boolean;
}): Uint8Array {
  // TIFF starts at offset 0 of TIFF buffer:
  // Header (8): "MM" 0x002A 0x00000008
  // IFD0 (offset 8): 1 entry (count=1 => 2 + 12 + 4 = 18 bytes => next at 26)
  // GPS IFD (offset 26): 4 entries (2 + 4*12 + 4 = 54 bytes => values at 80)
  // Values (offset 80): 2 * 3 rationals = 48 bytes => total TIFF size 128 bytes
  const tiff = new Uint8Array(128);
  const view = new DataView(tiff.buffer);

  // TIFF Header (Big Endian)
  tiff[0] = 0x4d; // M
  tiff[1] = 0x4d; // M
  view.setUint16(2, 42, false);
  view.setUint32(4, 8, false); // IFD0 at 8

  // IFD0 at offset 8
  view.setUint16(8, 1, false);
  view.setUint16(10, 0x8825, false); // GPSInfoIFDPointer
  view.setUint16(12, 4, false); // LONG
  view.setUint32(14, 1, false);
  view.setUint32(18, 26, false); // GPS IFD at 26
  view.setUint32(22, 0, false);

  // GPS IFD at offset 26 (4 entries)
  view.setUint16(26, 4, false);
  const writeEntry = (idx: number, tag: number, type: number, count: number, valueOrOffset: number) => {
    const pos = 28 + idx * 12;
    view.setUint16(pos, tag, false);
    view.setUint16(pos + 2, type, false);
    view.setUint32(pos + 4, count, false);
    view.setUint32(pos + 8, valueOrOffset, false);
  };

  // Tag 1: GPSLatitudeRef ASCII inline
  writeEntry(0, 1, 2, 2, (params.latRef.charCodeAt(0) << 24) | 0);
  // Tag 2: GPSLatitude RATIONAL[3] at offset 80
  writeEntry(1, 2, 5, 3, 80);
  // Tag 3: GPSLongitudeRef ASCII inline
  writeEntry(2, 3, 2, 2, (params.lngRef.charCodeAt(0) << 24) | 0);
  // Tag 4: GPSLongitude RATIONAL[3] at offset 104
  writeEntry(3, 4, 5, 3, 104);
  view.setUint32(28 + 4 * 12, 0, false);

  const writeRational = (pos: number, value: number, zeroDen = false) => {
    view.setUint32(pos, Math.round(value * 100), false);
    view.setUint32(pos + 4, zeroDen ? 0 : 100, false);
  };

  writeRational(80, params.latDms[0], Boolean(params.zeroDenom));
  writeRational(88, params.latDms[1]);
  writeRational(96, params.latDms[2]);
  writeRational(104, params.lngDms[0]);
  writeRational(112, params.lngDms[1]);
  writeRational(120, params.lngDms[2]);

  // Wrap in JPEG: SOI (2) + FFE1 (2) + Len (2) + "Exif\0\0" (6) + tiff (128) + EOI (2)
  const jpeg = new Uint8Array(12 + tiff.length + 2);
  const jv = new DataView(jpeg.buffer);
  jpeg[0] = 0xff;
  jpeg[1] = 0xd8;
  jpeg[2] = 0xff;
  jpeg[3] = 0xe1;
  jv.setUint16(4, 2 + 6 + tiff.length, false);
  jpeg.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 6);
  jpeg.set(tiff, 12);
  jpeg[12 + tiff.length] = 0xff;
  jpeg[13 + tiff.length] = 0xd9;
  return jpeg;
}

test('extractJpegExifGps parses authentic Indian GPS coordinates accurately', () => {
  // Bengaluru ~ 12.935200 N, 77.624500 E => 12d 56m 6.72s N, 77d 37m 28.2s E
  const bytes = buildTestJpegWithGps({
    latRef: 'N',
    latDms: [12, 56, 6.72],
    lngRef: 'E',
    lngDms: [77, 37, 28.2],
  });

  const res = extractJpegExifGps(bytes);
  assert.equal(res.status, 'found');
  assert.ok(res.latitude !== null && Math.abs(res.latitude - 12.9352) < 0.0001);
  assert.ok(res.longitude !== null && Math.abs(res.longitude - 77.6245) < 0.0001);
});

test('extractJpegExifGps rejects corrupted zero-denominator rational and non-JPEG buffers cleanly', () => {
  const broken = buildTestJpegWithGps({
    latRef: 'N',
    latDms: [12, 56, 6.72],
    lngRef: 'E',
    lngDms: [77, 37, 28.2],
    zeroDenom: true,
  });
  assert.equal(extractJpegExifGps(broken).status, 'absent');
  assert.equal(extractJpegExifGps(broken).latitude, null);

  const nonJpeg = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  assert.equal(extractJpegExifGps(nonJpeg).status, 'absent');
});

test('getOriginProvenanceLabel clearly distinguishes EXIF, GPS, and manual placement', () => {
  assert.match(getOriginProvenanceLabel('exif_photo').label, /EXIF/i);
  assert.match(getOriginProvenanceLabel('map_pin').label, /Map/i);
  assert.match(getOriginProvenanceLabel('camera_gps').label, /Camera/i);
});
