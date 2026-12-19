import type { AuthorityLevel, CivicIssue, IssuePriority, IssueStatus, UserProfile, UserRole } from '../types/civic';
import { DEFAULT_CATEGORIES, DEFAULT_DEPARTMENTS, DEMONSTRATION_ISSUES } from './civicLogic';

export interface SyntheticUserRecord extends UserProfile {
  email: string;
  cityTown: string;
  stateUt: string;
  isDemoSeed: true;
}

export interface IndiaCitySeedNode {
  cityTown: string;
  district: string;
  stateUt: string;
  municipalityType: 'Municipal Corporation' | 'Municipal Council';
  pinCode: string;
  ward: string;
  lat: number;
  lng: number;
}

export const INDIA_SEED_CITIES: IndiaCitySeedNode[] = [
  { cityTown: 'Kolkata (KMC)', district: 'Kolkata', stateUt: 'West Bengal', municipalityType: 'Municipal Corporation', pinCode: '700016', ward: 'Ward 63 — Park Street', lat: 22.5535, lng: 88.3523 },
  { cityTown: 'Mumbai (BMC)', district: 'Mumbai Suburban', stateUt: 'Maharashtra', municipalityType: 'Municipal Corporation', pinCode: '400053', ward: 'K/West Ward — Andheri West', lat: 19.1364, lng: 72.8277 },
  { cityTown: 'Bengaluru (BBMP)', district: 'Bengaluru Urban', stateUt: 'Karnataka', municipalityType: 'Municipal Corporation', pinCode: '560034', ward: 'Ward 151 — Koramangala', lat: 12.9352, lng: 77.6245 },
  { cityTown: 'Delhi (MCD)', district: 'Central Delhi', stateUt: 'Delhi', municipalityType: 'Municipal Corporation', pinCode: '110005', ward: 'Ward 82 — Karol Bagh', lat: 28.6448, lng: 77.1888 },
  { cityTown: 'Chennai (GCC)', district: 'Chennai', stateUt: 'Tamil Nadu', municipalityType: 'Municipal Corporation', pinCode: '600017', ward: 'Ward 136 — T. Nagar', lat: 13.0418, lng: 80.2341 },
  { cityTown: 'Lucknow (LMC)', district: 'Lucknow', stateUt: 'Uttar Pradesh', municipalityType: 'Municipal Corporation', pinCode: '226010', ward: 'Gomti Nagar Zone 4', lat: 26.8548, lng: 80.9961 },
  { cityTown: 'Hyderabad (GHMC)', district: 'Hyderabad', stateUt: 'Telangana', municipalityType: 'Municipal Corporation', pinCode: '500081', ward: 'Ward 104 — Madhapur', lat: 17.4483, lng: 78.3915 },
  { cityTown: 'Pune (PMC)', district: 'Pune', stateUt: 'Maharashtra', municipalityType: 'Municipal Corporation', pinCode: '411038', ward: 'Ward 10 — Kothrud', lat: 18.5074, lng: 73.8077 },
  { cityTown: 'Jaipur (JMC)', district: 'Jaipur', stateUt: 'Rajasthan', municipalityType: 'Municipal Corporation', pinCode: '302001', ward: 'Ward 44 — MI Road', lat: 26.9124, lng: 75.7873 },
  { cityTown: 'Ahmedabad (AMC)', district: 'Ahmedabad', stateUt: 'Gujarat', municipalityType: 'Municipal Corporation', pinCode: '380009', ward: 'Navrangpura Ward', lat: 23.0372, lng: 72.5612 },
  { cityTown: 'Kochi (KMC)', district: 'Ernakulam', stateUt: 'Kerala', municipalityType: 'Municipal Corporation', pinCode: '682011', ward: 'Division 61 — Ernakulam South', lat: 9.9674, lng: 76.2882 },
  { cityTown: 'Guwahati (GMC)', district: 'Kamrup Metropolitan', stateUt: 'Assam', municipalityType: 'Municipal Corporation', pinCode: '781006', ward: 'Ward 18 — Dispur', lat: 26.1445, lng: 91.7898 },
  { cityTown: 'Patna (PMC)', district: 'Patna', stateUt: 'Bihar', municipalityType: 'Municipal Corporation', pinCode: '800001', ward: 'Ward 27 — Boring Road', lat: 25.6119, lng: 85.1181 },
];

const FIRST_NAMES = [
  'Aarav', 'Ananya', 'Rohan', 'Meera', 'Vikram', 'Kavitha', 'Siddharth', 'Priya',
  'Arjun', 'Sneha', 'Aditya', 'Nandini', 'Karthik', 'Ishita', 'Devansh', 'Pooja',
  'Nikhil', 'Riya', 'Pranav', 'Tanvi', 'Suresh', 'Deepika', 'Manish', 'Shreya',
];

const LAST_NAMES = [
  'Sharma', 'Deshmukh', 'Kulkarni', 'Chatterjee', 'Subramanian', 'Verma', 'Nair', 'Patel',
  'Banerjee', 'Reddy', 'Joshi', 'Gupta', 'Sen', 'Rao', 'Mishra', 'Das',
];

const DEMO_STATUS_CYCLE: IssueStatus[] = [
  'Submitted',
  'Awaiting Authority Routing',
  'Under Review',
  'Accepted',
  'Assigned',
  'In Progress',
  'Resolved',
  'Awaiting Citizen Confirmation',
  'Verified',
  'Closed',
  'Reopened',
];

const DEMO_PRIORITIES: IssuePriority[] = ['Low', 'Medium', 'High', 'Critical'];

const BUNDLED_DEMO_IMAGES = [
  '/src/assets/images/road_repair_before_1797565661616.jpg',
  '/src/assets/images/indian_civic_avenue_1797571626952.jpg',
  '/src/assets/images/streetlight_resolved_1797565664460.jpg',
];

function createSyntheticName(index: number): string {
  const first = FIRST_NAMES[index % FIRST_NAMES.length];
  const last = LAST_NAMES[Math.floor(index / FIRST_NAMES.length) % LAST_NAMES.length];
  return `${first} ${last}`;
}

function buildSyntheticUserGroup(params: {
  count: number;
  prefix: string;
  role: UserRole;
  authorityLevel?: AuthorityLevel;
  offset: number;
}): SyntheticUserRecord[] {
  const out: SyntheticUserRecord[] = [];
  for (let i = 0; i < params.count; i++) {
    const num = String(i + 1).padStart(3, '0');
    const city = INDIA_SEED_CITIES[(i + params.offset) % INDIA_SEED_CITIES.length];
    const dept = DEFAULT_DEPARTMENTS[(i + params.offset) % DEFAULT_DEPARTMENTS.length];
    const uid = `${params.prefix}-${num}`;
    out.push({
      uid,
      fullName: createSyntheticName(i + params.offset),
      role: params.role,
      authorityLevel: params.authorityLevel,
      departmentId: params.role === 'authority' ? dept.id : undefined,
      organizationName: params.role === 'authority' ? `${city.cityTown} (Demo)` : undefined,
      email: `${params.prefix}.${num}@example.com`,
      cityTown: city.cityTown,
      stateUt: city.stateUt,
      isActive: true,
      isDemoSeed: true,
      createdAt: '2026-11-01T09:00:00.000Z',
      updatedAt: '2026-12-01T09:00:00.000Z',
    });
  }
  return out;
}

export function generateSyntheticIndiaUsers(): {
  citizens: SyntheticUserRecord[];
  authorityOfficers: SyntheticUserRecord[];
  fieldOfficers: SyntheticUserRecord[];
  departmentHeads: SyntheticUserRecord[];
} {
  return {
    citizens: buildSyntheticUserGroup({ count: 72, prefix: 'demo-citizen', role: 'citizen', offset: 0 }),
    authorityOfficers: buildSyntheticUserGroup({ count: 12, prefix: 'demo-auth', role: 'authority', authorityLevel: 'authority_officer', offset: 3 }),
    fieldOfficers: buildSyntheticUserGroup({ count: 16, prefix: 'demo-field', role: 'authority', authorityLevel: 'field_officer', offset: 7 }),
    departmentHeads: buildSyntheticUserGroup({ count: 6, prefix: 'demo-depthead', role: 'authority', authorityLevel: 'department_head', offset: 11 }),
  };
}

export function generateSyntheticIndiaComplaints(count = 180): CivicIssue[] {
  const { citizens, fieldOfficers } = generateSyntheticIndiaUsers();
  const out: CivicIssue[] = [];

  for (let i = 0; i < count; i++) {
    const city = INDIA_SEED_CITIES[i % INDIA_SEED_CITIES.length];
    const cat = DEFAULT_CATEGORIES[i % DEFAULT_CATEGORIES.length];
    const dept =
      DEFAULT_DEPARTMENTS.find((d) => d.id === cat.defaultDepartmentId) ?? DEFAULT_DEPARTMENTS[0];
    const citizen = citizens[i % citizens.length];
    const officer = fieldOfficers[i % fieldOfficers.length];
    const status = DEMO_STATUS_CYCLE[i % DEMO_STATUS_CYCLE.length];
    const priority = DEMO_PRIORITIES[(i * 3) % DEMO_PRIORITIES.length];
    const subcatList =
      cat.subcategories && cat.subcategories.length > 0 ? cat.subcategories : [cat.name];
    const subcat = subcatList[i % subcatList.length];

    // Deterministic small offset within city bounds (~0.002 to 0.015 deg)
    const latOffset = (((i * 17) % 29) - 14) * 0.0012;
    const lngOffset = (((i * 23) % 29) - 14) * 0.0012;

    const dayOffset = i % 28;
    const createdDate = new Date(Date.UTC(2026, 10, 15 + dayOffset, 6 + (i % 10), 15, 0));
    const updatedDate = new Date(createdDate.getTime() + (12 + (i % 72)) * 3600 * 1000);

    const isResolvedLike =
      status === 'Resolved' ||
      status === 'Awaiting Citizen Confirmation' ||
      status === 'Verified' ||
      status === 'Closed';

    const num = 2001 + i;
    const beforeImg = BUNDLED_DEMO_IMAGES[i % BUNDLED_DEMO_IMAGES.length];

    out.push({
      id: `demo-ct-2026-${num}`,
      complaintNumber: `CT-2026-${num}`,
      title: `[Demo] ${subcat} reported in ${city.ward}`,
      description: `Synthetic India demonstration complaint for ${cat.name.toLowerCase()} (${subcat.toLowerCase()}) near ${city.ward}, ${city.cityTown}.`,
      categoryId: cat.id,
      categoryName: cat.name,
      subcategory: subcat,
      citizenId: citizen.uid,
      citizenName: citizen.fullName,
      latitude: Number((city.lat + latOffset).toFixed(5)),
      longitude: Number((city.lng + lngOffset).toFixed(5)),
      locationAddress: `${city.ward}, ${city.cityTown}, ${city.stateUt}, PIN ${city.pinCode}, India`,
      areaWard: city.ward,
      country: 'India',
      stateUt: city.stateUt,
      district: city.district,
      cityTown: city.cityTown,
      municipalityType: city.municipalityType,
      pinCode: city.pinCode,
      priority,
      status,
      assignedDepartmentId: status === 'Awaiting Authority Routing' ? undefined : dept.id,
      assignedDepartmentName: status === 'Awaiting Authority Routing' ? undefined : dept.departmentName,
      assignedAuthorityId:
        status === 'Assigned' || status === 'In Progress' || isResolvedLike ? officer.uid : undefined,
      assignedOfficerName:
        status === 'Assigned' || status === 'In Progress' || isResolvedLike ? officer.fullName : undefined,
      supportCount: 2 + ((i * 5) % 45),
      imageUrls: [beforeImg],
      beforeImageUrl: isResolvedLike ? beforeImg : undefined,
      afterImageUrl: isResolvedLike
        ? '/src/assets/images/road_repair_after_1797565659263.jpg'
        : undefined,
      resolutionDescription: isResolvedLike
        ? `Synthetic demonstration resolution recorded by ${dept.departmentName}.`
        : undefined,
      resolvedAt: isResolvedLike ? updatedDate.toISOString() : undefined,
      citizenVerified: status === 'Verified' || status === 'Closed',
      resolutionRating: status === 'Verified' ? 4 + (i % 2) : undefined,
      isDemoSeed: true,
      createdAt: createdDate.toISOString(),
      updatedAt: updatedDate.toISOString(),
    });
  }

  return out;
}

export function getExpandedDemoIssues(): CivicIssue[] {
  return [...DEMONSTRATION_ISSUES, ...generateSyntheticIndiaComplaints(180)];
}

export const INDIA_DEMO_DATASET_METADATA = {
  datasetName: 'CivicTrack India Synthetic Civic Dataset',
  generatedDate: '2026-12-19',
  isSynthetic: true,
  geoSources: [
    'Government of India Open Data Portal (https://data.gov.in/)',
    'Census of India & Local Government Directory (LGD) naming conventions',
  ],
  counts: {
    citizens: 72,
    authorityOfficers: 12,
    fieldOfficers: 16,
    departmentHeads: 6,
    syntheticComplaints: 180,
    citiesCovered: INDIA_SEED_CITIES.length,
  },
} as const;
