import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatIndianAddress,
  INDIA_MUNICIPALITY_TYPES,
  INDIA_STATES_AND_UTS,
  isValidIndianMobile,
  isValidIndianPinCode,
  normalizeIndianMobile,
} from './indiaGeo';
import { formatIndianNumber, formatInrCurrency, formatIstDate } from './indiaFormat';

test('INDIA_STATES_AND_UTS includes all 28 States and 8 Union Territories cleanly', () => {
  const states = INDIA_STATES_AND_UTS.filter((r) => r.type === 'state');
  const uts = INDIA_STATES_AND_UTS.filter((r) => r.type === 'ut');
  assert.equal(states.length, 28);
  assert.equal(uts.length, 8);
  assert.equal(INDIA_STATES_AND_UTS.length, 36);
  const codes = new Set(INDIA_STATES_AND_UTS.map((r) => r.code));
  assert.equal(codes.size, 36);
});

test('INDIA_MUNICIPALITY_TYPES includes standard Indian ULB types', () => {
  assert.deepEqual(INDIA_MUNICIPALITY_TYPES, [
    'Municipal Corporation',
    'Municipal Council',
    'Nagar Panchayat',
    'Urban Local Body',
  ]);
});

test('isValidIndianPinCode validates 6-digit Indian PIN codes strictly', () => {
  assert.equal(isValidIndianPinCode('560034'), true);
  assert.equal(isValidIndianPinCode('110001'), true);
  assert.equal(isValidIndianPinCode('400053'), true);
  assert.equal(isValidIndianPinCode('012345'), false); // First digit cannot be 0
  assert.equal(isValidIndianPinCode('56003'), false);
  assert.equal(isValidIndianPinCode('5600341'), false);
  assert.equal(isValidIndianPinCode('56A034'), false);
});

test('isValidIndianMobile and normalizeIndianMobile enforce Indian +91 mobile numbers', () => {
  assert.equal(isValidIndianMobile('9876543210'), true);
  assert.equal(isValidIndianMobile('+91 98765 43210'), true);
  assert.equal(isValidIndianMobile('09876543210'), true);
  assert.equal(isValidIndianMobile('5876543210'), false); // Indian mobile starts 6-9
  assert.equal(isValidIndianMobile('12345'), false);
  assert.equal(normalizeIndianMobile('9876543210'), '+91 98765 43210');
});

test('formatIndianAddress builds authentic Indian civic address with PIN and India', () => {
  const addr = formatIndianAddress({
    houseNumber: '42',
    streetOrLocality: '80 Feet Road, 4th Block',
    landmark: 'Sony World Junction',
    areaWard: 'Ward 151 — Koramangala',
    cityTown: 'Bengaluru (BBMP)',
    district: 'Bengaluru Urban',
    stateUt: 'Karnataka',
    pinCode: '560034',
  });
  assert.ok(addr.includes('42, 80 Feet Road, 4th Block'));
  assert.ok(addr.includes('Near Sony World Junction'));
  assert.ok(addr.includes('Ward 151 — Koramangala'));
  assert.ok(addr.includes('PIN 560034'));
  assert.ok(addr.endsWith('India'));
});

test('formatIstDate renders DD/MM/YYYY and IST timestamps accurately', () => {
  // 2026-12-17T06:00:00.000Z = 11:30 AM IST on 17/12/2026
  const d = formatIstDate('2026-12-17T06:00:00.000Z', false);
  assert.equal(d, '17/12/2026');

  const dt = formatIstDate('2026-12-17T06:00:00.000Z', true);
  assert.match(dt, /^17\/12\/2026, 11:30 AM IST$/i);
});

test('formatInrCurrency and formatIndianNumber use Indian lakh/crore grouping', () => {
  assert.equal(formatIndianNumber(100000), '1,00,000');
  assert.equal(formatInrCurrency(1250000), '₹12,50,000');
});
