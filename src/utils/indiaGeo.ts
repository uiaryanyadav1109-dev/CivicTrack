export type IndianRegionType = 'state' | 'ut';

export type IndianMunicipalityType =
  | 'Municipal Corporation'
  | 'Municipal Council'
  | 'Nagar Panchayat'
  | 'Urban Local Body';

export const INDIA_MUNICIPALITY_TYPES: IndianMunicipalityType[] = [
  'Municipal Corporation',
  'Municipal Council',
  'Nagar Panchayat',
  'Urban Local Body',
];

export const INDIA_DEFAULT_CENTER: [number, number] = [22.5937, 78.9629];
export const INDIA_DEFAULT_ZOOM = 5;

export interface IndianUrbanBodyPreset {
  name: string;
  municipalityType: IndianMunicipalityType;
  sampleWards: string[];
}

export interface IndianDistrictPreset {
  name: string;
  cities: IndianUrbanBodyPreset[];
}

export interface IndianStateOrUT {
  code: string;
  name: string;
  nameHi: string;
  type: IndianRegionType;
  center: { lat: number; lng: number };
  zoom: number;
  sampleDistricts: IndianDistrictPreset[];
}

/**
 * Official 28 States and 8 Union Territories of India.
 * Includes curated major districts/ULBs/wards for quick lookup alongside full manual entry
 * so citizens from any district, taluk, town, or ward across India can report issues accurately.
 */
export const INDIA_STATES_AND_UTS: IndianStateOrUT[] = [
  {
    code: 'AP',
    name: 'Andhra Pradesh',
    nameHi: 'आंध्र प्रदेश',
    type: 'state',
    center: { lat: 15.9129, lng: 79.74 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Visakhapatnam',
        cities: [
          {
            name: 'Greater Visakhapatnam (GVMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 12 — MVP Colony', 'Ward 24 — Dwaraka Nagar', 'Ward 42 — Gajuwaka'],
          },
        ],
      },
      {
        name: 'NTR (Vijayawada)',
        cities: [
          {
            name: 'Vijayawada (VMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 15 — Benz Circle', 'Ward 31 — Patamata'],
          },
        ],
      },
    ],
  },
  {
    code: 'AR',
    name: 'Arunachal Pradesh',
    nameHi: 'अरुणाचल प्रदेश',
    type: 'state',
    center: { lat: 28.218, lng: 94.7278 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Papum Pare',
        cities: [
          {
            name: 'Itanagar (IMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 4 — Ganga Market', 'Ward 9 — Naharlagun'],
          },
        ],
      },
    ],
  },
  {
    code: 'AS',
    name: 'Assam',
    nameHi: 'असम',
    type: 'state',
    center: { lat: 26.2006, lng: 92.9376 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Kamrup Metropolitan',
        cities: [
          {
            name: 'Guwahati (GMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 18 — Dispur', 'Ward 22 — Zoo Road', 'Ward 36 — Panbazar'],
          },
        ],
      },
    ],
  },
  {
    code: 'BR',
    name: 'Bihar',
    nameHi: 'बिहार',
    type: 'state',
    center: { lat: 25.0961, lng: 85.3131 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Patna',
        cities: [
          {
            name: 'Patna (PMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 22 — Kankarbagh', 'Ward 38 — Boring Road', 'Ward 44 — Danapur'],
          },
        ],
      },
    ],
  },
  {
    code: 'CT',
    name: 'Chhattisgarh',
    nameHi: 'छत्तीसगढ़',
    type: 'state',
    center: { lat: 21.2787, lng: 81.8661 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Raipur',
        cities: [
          {
            name: 'Raipur (RMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 19 — Civil Lines', 'Ward 33 — Shankar Nagar'],
          },
        ],
      },
    ],
  },
  {
    code: 'GA',
    name: 'Goa',
    nameHi: 'गोवा',
    type: 'state',
    center: { lat: 15.2993, lng: 74.124 },
    zoom: 9,
    sampleDistricts: [
      {
        name: 'North Goa',
        cities: [
          {
            name: 'Panaji (CCP)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 7 — Miramar', 'Ward 11 — Altinho'],
          },
        ],
      },
    ],
  },
  {
    code: 'GJ',
    name: 'Gujarat',
    nameHi: 'गुजरात',
    type: 'state',
    center: { lat: 22.2587, lng: 71.1924 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Ahmedabad',
        cities: [
          {
            name: 'Ahmedabad (AMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Navrangpura Ward', 'Satellite / Jodhpur Ward', 'Maninagar Ward'],
          },
        ],
      },
      {
        name: 'Surat',
        cities: [
          {
            name: 'Surat (SMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Adajan Ward', 'Vesu Ward', 'Varachha Ward'],
          },
        ],
      },
    ],
  },
  {
    code: 'HR',
    name: 'Haryana',
    nameHi: 'हरियाणा',
    type: 'state',
    center: { lat: 29.0588, lng: 76.0856 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Gurugram',
        cities: [
          {
            name: 'Gurugram (MCG)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 11 — DLF Phase II', 'Ward 24 — Sector 14', 'Ward 31 — Sohna Road'],
          },
        ],
      },
      {
        name: 'Faridabad',
        cities: [
          {
            name: 'Faridabad (MCF)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 18 — NIT Faridabad', 'Ward 29 — Sector 15'],
          },
        ],
      },
    ],
  },
  {
    code: 'HP',
    name: 'Himachal Pradesh',
    nameHi: 'हिमाचल प्रदेश',
    type: 'state',
    center: { lat: 31.1048, lng: 77.1734 },
    zoom: 8,
    sampleDistricts: [
      {
        name: 'Shimla',
        cities: [
          {
            name: 'Shimla (MC Shimla)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 8 — Jakhu', 'Ward 16 — Sanjauli'],
          },
        ],
      },
    ],
  },
  {
    code: 'JH',
    name: 'Jharkhand',
    nameHi: 'झारखंड',
    type: 'state',
    center: { lat: 23.6102, lng: 85.2799 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Ranchi',
        cities: [
          {
            name: 'Ranchi (RMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 20 — Lalpur', 'Ward 34 — Doranda'],
          },
        ],
      },
    ],
  },
  {
    code: 'KA',
    name: 'Karnataka',
    nameHi: 'कर्नाटक',
    type: 'state',
    center: { lat: 15.3173, lng: 75.7139 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Bengaluru Urban',
        cities: [
          {
            name: 'Bengaluru (BBMP)',
            municipalityType: 'Municipal Corporation',
            sampleWards: [
              'Ward 151 — Koramangala',
              'Ward 82 — Indiranagar (Hoysala Nagar)',
              'Ward 174 — HSR Layout',
              'Ward 84 — Whitefield (Hagadur)',
            ],
          },
        ],
      },
      {
        name: 'Mysuru',
        cities: [
          {
            name: 'Mysuru (MCC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 23 — Vijayanagar', 'Ward 41 — Saraswathipuram'],
          },
        ],
      },
    ],
  },
  {
    code: 'KL',
    name: 'Kerala',
    nameHi: 'केरल',
    type: 'state',
    center: { lat: 10.8505, lng: 76.2711 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Ernakulam',
        cities: [
          {
            name: 'Kochi (KMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 36 — Edappally', 'Ward 62 — Ernakulam South', 'Ward 1 — Fort Kochi'],
          },
        ],
      },
      {
        name: 'Thiruvananthapuram',
        cities: [
          {
            name: 'Thiruvananthapuram (TMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 27 — Palayam', 'Ward 14 — Kazhakkoottam'],
          },
        ],
      },
    ],
  },
  {
    code: 'MP',
    name: 'Madhya Pradesh',
    nameHi: 'मध्य प्रदेश',
    type: 'state',
    center: { lat: 22.9734, lng: 78.6569 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Indore',
        cities: [
          {
            name: 'Indore (IMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 48 — Vijay Nagar', 'Ward 65 — Palasia'],
          },
        ],
      },
      {
        name: 'Bhopal',
        cities: [
          {
            name: 'Bhopal (BMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 45 — Arera Colony', 'Ward 31 — MP Nagar'],
          },
        ],
      },
    ],
  },
  {
    code: 'MH',
    name: 'Maharashtra',
    nameHi: 'महाराष्ट्र',
    type: 'state',
    center: { lat: 19.7515, lng: 75.7139 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Mumbai Suburban',
        cities: [
          {
            name: 'Mumbai (BMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['K/West Ward — Andheri West', 'H/West Ward — Bandra West', 'R/South Ward — Kandivali'],
          },
        ],
      },
      {
        name: 'Mumbai City',
        cities: [
          {
            name: 'Mumbai (BMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['A Ward — Colaba / Fort', 'G/North Ward — Dadar'],
          },
        ],
      },
      {
        name: 'Pune',
        cities: [
          {
            name: 'Pune (PMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 10 — Kothrud', 'Ward 21 — Shivajinagar', 'Ward 14 — Hadapsar'],
          },
        ],
      },
      {
        name: 'Nagpur',
        cities: [
          {
            name: 'Nagpur (NMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Dharampeth Zone', 'Hanuman Nagar Zone'],
          },
        ],
      },
    ],
  },
  {
    code: 'MN',
    name: 'Manipur',
    nameHi: 'मणिपुर',
    type: 'state',
    center: { lat: 24.6637, lng: 93.9063 },
    zoom: 8,
    sampleDistricts: [
      {
        name: 'Imphal West',
        cities: [
          {
            name: 'Imphal (IMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 9 — Lamphelpat', 'Ward 15 — Thangal Bazar'],
          },
        ],
      },
    ],
  },
  {
    code: 'ML',
    name: 'Meghalaya',
    nameHi: 'मेघालय',
    type: 'state',
    center: { lat: 25.467, lng: 91.3662 },
    zoom: 8,
    sampleDistricts: [
      {
        name: 'East Khasi Hills',
        cities: [
          {
            name: 'Shillong (SMB)',
            municipalityType: 'Municipal Council',
            sampleWards: ['Laitumkhrah Ward', 'Police Bazar Ward'],
          },
        ],
      },
    ],
  },
  {
    code: 'MZ',
    name: 'Mizoram',
    nameHi: 'मिज़ोरम',
    type: 'state',
    center: { lat: 23.1645, lng: 92.9376 },
    zoom: 8,
    sampleDistricts: [
      {
        name: 'Aizawl',
        cities: [
          {
            name: 'Aizawl (AMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward VI — Chanmari', 'Ward XI — Dawrpui'],
          },
        ],
      },
    ],
  },
  {
    code: 'NL',
    name: 'Nagaland',
    nameHi: 'नागालैंड',
    type: 'state',
    center: { lat: 26.1584, lng: 94.5624 },
    zoom: 8,
    sampleDistricts: [
      {
        name: 'Kohima',
        cities: [
          {
            name: 'Kohima (KMC)',
            municipalityType: 'Municipal Council',
            sampleWards: ['Ward 5 — Kitsubozou', 'Ward 10 — Officers Hill'],
          },
        ],
      },
    ],
  },
  {
    code: 'OR',
    name: 'Odisha',
    nameHi: 'ओडिशा',
    type: 'state',
    center: { lat: 20.9517, lng: 85.0985 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Khordha',
        cities: [
          {
            name: 'Bhubaneswar (BMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 27 — Nayapalli', 'Ward 34 — Saheed Nagar', 'Ward 14 — Patia'],
          },
        ],
      },
    ],
  },
  {
    code: 'PB',
    name: 'Punjab',
    nameHi: 'पंजाब',
    type: 'state',
    center: { lat: 31.1471, lng: 75.3412 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Ludhiana',
        cities: [
          {
            name: 'Ludhiana (MCL)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 58 — Sarabha Nagar', 'Ward 63 — Model Town'],
          },
        ],
      },
      {
        name: 'Amritsar',
        cities: [
          {
            name: 'Amritsar (MCA)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 16 — Ranjit Avenue', 'Ward 44 — Hall Bazar'],
          },
        ],
      },
    ],
  },
  {
    code: 'RJ',
    name: 'Rajasthan',
    nameHi: 'राजस्थान',
    type: 'state',
    center: { lat: 27.0238, lng: 74.2179 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Jaipur',
        cities: [
          {
            name: 'Jaipur (JMC Greater / Heritage)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 54 — Malviya Nagar', 'Ward 33 — Vaishali Nagar', 'Ward 19 — C-Scheme'],
          },
        ],
      },
      {
        name: 'Udaipur',
        cities: [
          {
            name: 'Udaipur (UMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 12 — Hiran Magri', 'Ward 4 — Fatehpura'],
          },
        ],
      },
    ],
  },
  {
    code: 'SK',
    name: 'Sikkim',
    nameHi: 'सिक्किम',
    type: 'state',
    center: { lat: 27.533, lng: 88.5122 },
    zoom: 9,
    sampleDistricts: [
      {
        name: 'Gangtok',
        cities: [
          {
            name: 'Gangtok (GMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['MG Marg Ward', 'Tadong Ward'],
          },
        ],
      },
    ],
  },
  {
    code: 'TN',
    name: 'Tamil Nadu',
    nameHi: 'तमिलनाडु',
    type: 'state',
    center: { lat: 11.1271, lng: 78.6569 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Chennai',
        cities: [
          {
            name: 'Greater Chennai (GCC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 136 — T. Nagar', 'Ward 102 — Anna Nagar', 'Ward 173 — Adyar'],
          },
        ],
      },
      {
        name: 'Coimbatore',
        cities: [
          {
            name: 'Coimbatore (CCMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 72 — RS Puram', 'Ward 38 — Peelamedu'],
          },
        ],
      },
    ],
  },
  {
    code: 'TG',
    name: 'Telangana',
    nameHi: 'तेलंगाना',
    type: 'state',
    center: { lat: 18.1124, lng: 79.0193 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Hyderabad',
        cities: [
          {
            name: 'Greater Hyderabad (GHMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 93 — Banjara Hills', 'Ward 95 — Jubilee Hills', 'Ward 104 — Kondapur'],
          },
        ],
      },
      {
        name: 'Rangareddy',
        cities: [
          {
            name: 'Greater Hyderabad (GHMC West)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 105 — Gachibowli', 'Ward 107 — Madhapur'],
          },
        ],
      },
    ],
  },
  {
    code: 'TR',
    name: 'Tripura',
    nameHi: 'त्रिपुरा',
    type: 'state',
    center: { lat: 23.9408, lng: 91.9882 },
    zoom: 8,
    sampleDistricts: [
      {
        name: 'West Tripura',
        cities: [
          {
            name: 'Agartala (AMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 14 — Krishnanagar', 'Ward 22 — Indranagar'],
          },
        ],
      },
    ],
  },
  {
    code: 'UP',
    name: 'Uttar Pradesh',
    nameHi: 'उत्तर प्रदेश',
    type: 'state',
    center: { lat: 26.8467, lng: 80.9462 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Lucknow',
        cities: [
          {
            name: 'Lucknow (LMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Gomti Nagar Ward', 'Hazratganj Ward', 'Aliganj Ward'],
          },
        ],
      },
      {
        name: 'Gautam Buddha Nagar',
        cities: [
          {
            name: 'Noida Authority / Greater Noida',
            municipalityType: 'Urban Local Body',
            sampleWards: ['Sector 18 / 27 Ward', 'Sector 62 Ward', 'Greater Noida Alpha-1'],
          },
        ],
      },
      {
        name: 'Varanasi',
        cities: [
          {
            name: 'Varanasi (VNN)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Sigra Ward', 'Lanka Ward'],
          },
        ],
      },
    ],
  },
  {
    code: 'UT',
    name: 'Uttarakhand',
    nameHi: 'उत्तराखंड',
    type: 'state',
    center: { lat: 30.0668, lng: 79.0193 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Dehradun',
        cities: [
          {
            name: 'Dehradun (Nagar Nigam)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 12 — Rajpur Road', 'Ward 28 — Vasant Vihar'],
          },
        ],
      },
    ],
  },
  {
    code: 'WB',
    name: 'West Bengal',
    nameHi: 'पश्चिम बंगाल',
    type: 'state',
    center: { lat: 22.9868, lng: 87.855 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Kolkata',
        cities: [
          {
            name: 'Kolkata (KMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 63 — Park Street', 'Ward 86 — Gariahat', 'Salt Lake (Bidhannagar)'],
          },
        ],
      },
    ],
  },
  // --- 8 Union Territories ---
  {
    code: 'AN',
    name: 'Andaman and Nicobar Islands',
    nameHi: 'अंडमान और निकोबार द्वीप समूह',
    type: 'ut',
    center: { lat: 11.7401, lng: 92.6586 },
    zoom: 8,
    sampleDistricts: [
      {
        name: 'South Andaman',
        cities: [
          {
            name: 'Sri Vijaya Puram (SVPMC)',
            municipalityType: 'Municipal Council',
            sampleWards: ['Ward 4 — Aberdeen Bazar', 'Ward 12 — Phoenix Bay'],
          },
        ],
      },
    ],
  },
  {
    code: 'CH',
    name: 'Chandigarh',
    nameHi: 'चंडीगढ़',
    type: 'ut',
    center: { lat: 30.7333, lng: 76.7794 },
    zoom: 12,
    sampleDistricts: [
      {
        name: 'Chandigarh',
        cities: [
          {
            name: 'Chandigarh (MCC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 17 — Sector 17', 'Ward 22 — Sector 22', 'Ward 35 — Sector 35'],
          },
        ],
      },
    ],
  },
  {
    code: 'DH',
    name: 'Dadra and Nagar Haveli and Daman and Diu',
    nameHi: 'दादरा और नगर हवेली तथा दमन और दीव',
    type: 'ut',
    center: { lat: 20.1809, lng: 73.0169 },
    zoom: 9,
    sampleDistricts: [
      {
        name: 'Dadra & Nagar Haveli',
        cities: [
          {
            name: 'Silvassa (SMC)',
            municipalityType: 'Municipal Council',
            sampleWards: ['Ward 3 — Kilvani Naka', 'Ward 8 — Amli'],
          },
        ],
      },
      {
        name: 'Daman',
        cities: [
          {
            name: 'Daman (DMC)',
            municipalityType: 'Municipal Council',
            sampleWards: ['Nani Daman Ward', 'Moti Daman Ward'],
          },
        ],
      },
    ],
  },
  {
    code: 'DL',
    name: 'Delhi',
    nameHi: 'दिल्ली (एनसीटी)',
    type: 'ut',
    center: { lat: 28.6139, lng: 77.209 },
    zoom: 11,
    sampleDistricts: [
      {
        name: 'Central Delhi',
        cities: [
          {
            name: 'Municipal Corporation of Delhi (MCD)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 82 — Karol Bagh', 'Ward 85 — Rajinder Nagar'],
          },
        ],
      },
      {
        name: 'New Delhi',
        cities: [
          {
            name: 'New Delhi Municipal Council (NDMC)',
            municipalityType: 'Municipal Council',
            sampleWards: ['Connaught Place Circle', 'Chanakyapuri Circle'],
          },
        ],
      },
      {
        name: 'South Delhi',
        cities: [
          {
            name: 'Municipal Corporation of Delhi (MCD)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Ward 148 — Hauz Khas', 'Ward 152 — Lajpat Nagar', 'Ward 177 — Saket'],
          },
        ],
      },
    ],
  },
  {
    code: 'JK',
    name: 'Jammu and Kashmir',
    nameHi: 'जम्मू और कश्मीर',
    type: 'ut',
    center: { lat: 33.7782, lng: 76.5762 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Srinagar',
        cities: [
          {
            name: 'Srinagar (SMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Lal Chowk Ward', 'Rajbagh Ward'],
          },
        ],
      },
      {
        name: 'Jammu',
        cities: [
          {
            name: 'Jammu (JMC)',
            municipalityType: 'Municipal Corporation',
            sampleWards: ['Gandhi Nagar Ward', 'Trikuta Nagar Ward'],
          },
        ],
      },
    ],
  },
  {
    code: 'LA',
    name: 'Ladakh',
    nameHi: 'लद्दाख',
    type: 'ut',
    center: { lat: 34.1526, lng: 77.5771 },
    zoom: 7,
    sampleDistricts: [
      {
        name: 'Leh',
        cities: [
          {
            name: 'Leh Municipal Committee',
            municipalityType: 'Urban Local Body',
            sampleWards: ['Main Bazar Ward', 'Choglamsar Ward'],
          },
        ],
      },
    ],
  },
  {
    code: 'LD',
    name: 'Lakshadweep',
    nameHi: 'लक्षद्वीप',
    type: 'ut',
    center: { lat: 10.5667, lng: 72.6417 },
    zoom: 9,
    sampleDistricts: [
      {
        name: 'Lakshadweep',
        cities: [
          {
            name: 'Kavaratti Island ULB',
            municipalityType: 'Urban Local Body',
            sampleWards: ['Kavaratti Central Ward'],
          },
        ],
      },
    ],
  },
  {
    code: 'PY',
    name: 'Puducherry',
    nameHi: 'पुदुच्चेरी',
    type: 'ut',
    center: { lat: 11.9416, lng: 79.8083 },
    zoom: 10,
    sampleDistricts: [
      {
        name: 'Puducherry',
        cities: [
          {
            name: 'Puducherry Municipality',
            municipalityType: 'Municipal Council',
            sampleWards: ['White Town Ward', 'Lawspet Ward'],
          },
        ],
      },
    ],
  },
];

export function isValidIndianPinCode(pin: string): boolean {
  const cleaned = pin.trim();
  return /^[1-9][0-9]{5}$/.test(cleaned);
}

/**
 * Validates Indian mobile numbers:
 * Accepts 10 digits starting with 6–9, optionally prefixed with +91, 91, or leading 0,
 * with optional spaces/dashes.
 */
export function isValidIndianMobile(phone: string): boolean {
  const digits = phone.replace(/[\s\-()]/g, '');
  if (!digits) return false;
  if (/^\+91[6-9][0-9]{9}$/.test(digits)) return true;
  if (/^91[6-9][0-9]{9}$/.test(digits)) return true;
  if (/^0[6-9][0-9]{9}$/.test(digits)) return true;
  return /^[6-9][0-9]{9}$/.test(digits);
}

export function normalizeIndianMobile(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  const lastTen = digits.length >= 10 ? digits.slice(-10) : digits;
  if (/^[6-9][0-9]{9}$/.test(lastTen)) {
    return `+91 ${lastTen.slice(0, 5)} ${lastTen.slice(5)}`;
  }
  return phone.trim();
}

export function findStateUtByName(name?: string): IndianStateOrUT | undefined {
  if (!name) return undefined;
  const target = name.trim().toLowerCase();
  return INDIA_STATES_AND_UTS.find(
    (s) => s.name.toLowerCase() === target || s.code.toLowerCase() === target
  );
}

export function formatIndianAddress(parts: {
  houseNumber?: string;
  streetOrLocality?: string;
  landmark?: string;
  areaWard?: string;
  cityTown?: string;
  district?: string;
  stateUt?: string;
  pinCode?: string;
  includeCountry?: boolean;
}): string {
  const segments: string[] = [];
  const line1 = [parts.houseNumber?.trim(), parts.streetOrLocality?.trim()]
    .filter(Boolean)
    .join(', ');
  if (line1) segments.push(line1);
  if (parts.landmark?.trim()) segments.push(`Near ${parts.landmark.trim()}`);
  if (parts.areaWard?.trim()) segments.push(parts.areaWard.trim());
  if (parts.cityTown?.trim()) segments.push(parts.cityTown.trim());
  if (parts.district?.trim() && parts.district.trim() !== parts.cityTown?.trim()) {
    segments.push(parts.district.trim());
  }
  if (parts.stateUt?.trim()) segments.push(parts.stateUt.trim());
  if (parts.pinCode?.trim()) segments.push(`PIN ${parts.pinCode.trim()}`);
  if (parts.includeCountry !== false && segments.length > 0) segments.push('India');
  return segments.join(', ');
}
