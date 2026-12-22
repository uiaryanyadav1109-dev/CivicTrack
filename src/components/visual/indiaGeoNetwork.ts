export interface IndiaNetworkCity {
  id: string;
  name: string;
  nameHi: string;
  lat: number;
  lng: number;
  labelDx: number;
  labelDy: number;
  labelAnchor: 'start' | 'middle' | 'end';
  primary?: boolean;
}

export interface IndiaNetworkRoute {
  from: string;
  to: string;
  tone: 'saffron' | 'green' | 'navy';
}

export const INDIA_VIEWBOX_WIDTH = 560;
export const INDIA_VIEWBOX_HEIGHT = 600;

const LNG_MIN = 67.5;
const LNG_MAX = 98.0;
const LAT_MIN = 6.2;
const LAT_MAX = 37.6;

/**
 * Projects verified WGS84 latitude/longitude coordinates within India's
 * geographic bounds into clean SVG coordinates.
 */
export function projectIndiaLatLng(lat: number, lng: number): { x: number; y: number } {
  const padX = 36;
  const padY = 28;
  const usableW = INDIA_VIEWBOX_WIDTH - padX * 2;
  const usableH = INDIA_VIEWBOX_HEIGHT - padY * 2;

  const normX = (lng - LNG_MIN) / (LNG_MAX - LNG_MIN);
  // Apply cosine latitude correction (~22 deg N) so India's proportions look natural
  const latFactor = Math.cos((22 * Math.PI) / 180);
  const adjustedW = usableW * latFactor;
  const offsetX = padX + (usableW - adjustedW) / 2;

  const x = offsetX + normX * adjustedW;
  const normY = (LAT_MAX - lat) / (LAT_MAX - LAT_MIN);
  const y = padY + normY * usableH;

  return {
    x: Number(x.toFixed(1)),
    y: Number(y.toFixed(1)),
  };
}

/**
 * Verified geographical coordinates for major Indian cities.
 */
export const INDIA_NETWORK_CITIES: IndiaNetworkCity[] = [
  {
    id: 'delhi',
    name: 'New Delhi',
    nameHi: 'नई दिल्ली',
    lat: 28.6139,
    lng: 77.209,
    labelDx: 0,
    labelDy: -12,
    labelAnchor: 'middle',
    primary: true,
  },
  {
    id: 'jaipur',
    name: 'Jaipur',
    nameHi: 'जयपुर',
    lat: 26.9124,
    lng: 75.7873,
    labelDx: -10,
    labelDy: 4,
    labelAnchor: 'end',
  },
  {
    id: 'lucknow',
    name: 'Lucknow',
    nameHi: 'लखनऊ',
    lat: 26.8467,
    lng: 80.9462,
    labelDx: 10,
    labelDy: -4,
    labelAnchor: 'start',
  },
  {
    id: 'guwahati',
    name: 'Guwahati',
    nameHi: 'गुवाहाटी',
    lat: 26.1445,
    lng: 91.7362,
    labelDx: 0,
    labelDy: -11,
    labelAnchor: 'middle',
  },
  {
    id: 'kolkata',
    name: 'Kolkata',
    nameHi: 'कोलकाता',
    lat: 22.5726,
    lng: 88.3639,
    labelDx: 10,
    labelDy: 5,
    labelAnchor: 'start',
    primary: true,
  },
  {
    id: 'mumbai',
    name: 'Mumbai',
    nameHi: 'मुंबई',
    lat: 19.076,
    lng: 72.8777,
    labelDx: -11,
    labelDy: 4,
    labelAnchor: 'end',
    primary: true,
  },
  {
    id: 'hyderabad',
    name: 'Hyderabad',
    nameHi: 'हैदराबाद',
    lat: 17.385,
    lng: 78.4867,
    labelDx: 10,
    labelDy: -4,
    labelAnchor: 'start',
  },
  {
    id: 'bengaluru',
    name: 'Bengaluru',
    nameHi: 'बेंगलुरु',
    lat: 12.9716,
    lng: 77.5946,
    labelDx: -11,
    labelDy: 5,
    labelAnchor: 'end',
    primary: true,
  },
  {
    id: 'chennai',
    name: 'Chennai',
    nameHi: 'चेन्नई',
    lat: 13.0827,
    lng: 80.2707,
    labelDx: 11,
    labelDy: 5,
    labelAnchor: 'start',
  },
];

export const INDIA_NETWORK_ROUTES: IndiaNetworkRoute[] = [
  { from: 'delhi', to: 'jaipur', tone: 'saffron' },
  { from: 'delhi', to: 'lucknow', tone: 'saffron' },
  { from: 'lucknow', to: 'kolkata', tone: 'navy' },
  { from: 'kolkata', to: 'guwahati', tone: 'green' },
  { from: 'jaipur', to: 'mumbai', tone: 'saffron' },
  { from: 'mumbai', to: 'hyderabad', tone: 'navy' },
  { from: 'delhi', to: 'hyderabad', tone: 'navy' },
  { from: 'hyderabad', to: 'kolkata', tone: 'green' },
  { from: 'hyderabad', to: 'bengaluru', tone: 'green' },
  { from: 'hyderabad', to: 'chennai', tone: 'green' },
  { from: 'mumbai', to: 'bengaluru', tone: 'saffron' },
  { from: 'bengaluru', to: 'chennai', tone: 'green' },
];

/**
 * Simplified, geographically accurate mainland India boundary (lat, lng)
 * projected through projectIndiaLatLng.
 */
export const INDIA_BOUNDARY_COORDS: ReadonlyArray<readonly [number, number]> = [
  [35.5, 74.0],
  [37.0, 74.8],
  [36.5, 76.5],
  [35.4, 78.2],
  [34.3, 79.4],
  [32.6, 78.9],
  [31.1, 79.0],
  [30.1, 80.2],
  [28.8, 80.5],
  [27.9, 82.0],
  [27.4, 84.5],
  [26.7, 87.2],
  [27.9, 88.2],
  [27.9, 88.9],
  [26.9, 89.8],
  [27.3, 91.6],
  [28.0, 93.0],
  [29.1, 95.3],
  [28.2, 97.1],
  [27.0, 96.2],
  [25.8, 95.1],
  [24.4, 94.6],
  [22.1, 93.2],
  [23.2, 92.3],
  [24.1, 91.2],
  [25.1, 92.1],
  [25.3, 89.9],
  [24.4, 88.6],
  [22.9, 88.9],
  [21.6, 88.2],
  [21.5, 87.0],
  [20.2, 86.5],
  [18.9, 84.6],
  [17.7, 83.3],
  [16.1, 81.2],
  [14.5, 80.2],
  [13.0, 80.3],
  [10.8, 79.9],
  [9.2, 79.3],
  [8.1, 77.55],
  [8.9, 76.5],
  [10.5, 76.0],
  [12.4, 75.0],
  [14.8, 74.1],
  [16.8, 73.3],
  [19.1, 72.8],
  [21.1, 72.6],
  [22.2, 72.2],
  [20.8, 70.9],
  [21.6, 69.6],
  [22.8, 69.0],
  [23.8, 68.4],
  [24.4, 70.2],
  [25.4, 70.5],
  [27.0, 69.6],
  [28.2, 70.6],
  [29.8, 73.2],
  [31.1, 74.5],
  [32.4, 74.6],
  [33.8, 74.0],
];

export function buildIndiaOutlineSvgPath(): string {
  return (
    INDIA_BOUNDARY_COORDS.map(([lat, lng], idx) => {
      const { x, y } = projectIndiaLatLng(lat, lng);
      return `${idx === 0 ? 'M' : 'L'}${x} ${y}`;
    }).join(' ') + ' Z'
  );
}

export function buildCurvedArcPath(
  from: { x: number; y: number },
  to: { x: number; y: number }
): string {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy) || 1;
  const curveOffset = Math.min(26, dist * 0.14);
  const cx = mx - (dy / dist) * curveOffset;
  const cy = my + (dx / dist) * curveOffset;
  return `M${from.x} ${from.y} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${to.x} ${to.y}`;
}
