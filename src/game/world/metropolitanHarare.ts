import { roundCurrency } from '../economy/finance';

export type MetropolitanDistrictId =
  | 'cbd'
  | 'mbare'
  | 'glen_view'
  | 'avondale'
  | 'warren_park'
  | 'chitungwiza'
  | 'southerton'
  | 'highfield'
  | 'mufakose'
  | 'westgate'
  | 'budiriro'
  | 'kuwadzana'
  | 'dzivarasekwa'
  | 'mount_pleasant'
  | 'vainona'
  | 'mabvuku'
  | 'tafara'
  | 'borrowdale';

export type DistrictSectorType =
  | 'cbd'
  | 'high_density'
  | 'industrial'
  | 'commercial'
  | 'affluent_suburb'
  | 'satellite_city';

export type ExpansionZoneId = 1 | 2 | 3 | 4;

export interface MetropolitanDistrict {
  id: MetropolitanDistrictId;
  name: string;
  zone: ExpansionZoneId;
  sector: DistrictSectorType;
  arterialHighway: string;
  distanceFromCbdKm: number;
  /** Geographically oriented normalized map position (0..100, N=top, S=bottom, W=left, E=right) */
  mapX: number;
  mapY: number;
  color: string;
  populationLabel: string;
  fareToleranceFactor: number;
  demandWeight: number;
  hasRankHub: boolean;
  rankHubName?: string;
  unlockCostUsd: number;
  minChapter: number;
  minReputation: number;
  description: string;
  /** Perimeter 3D road-graph portal node where kombis exit/re-enter the visible CBD 3D world */
  portalNodeId: string;
}

export interface MetropolitanZoneSpec {
  zone: ExpansionZoneId;
  name: string;
  subtitle: string;
  unlockChapter: number;
  unlockCharterCostUsd: number;
  minReputation: number;
  districtIds: MetropolitanDistrictId[];
}

export interface MetropolitanWorldState {
  unlockedDistrictIds: MetropolitanDistrictId[];
  unlockedZoneIds: ExpansionZoneId[];
  totalOffscreenTripsCompleted: number;
  totalOffscreenKmLogged: number;
}

export interface DistrictUnlockResult {
  ok: boolean;
  cost: number;
  message: string;
  error?: string;
  districtId?: MetropolitanDistrictId;
}

/**
 * 16 Coherent Greater Harare Districts grounded in Harare's actual metropolitan orientation:
 * - Center: Harare CBD (48, 50)
 * - North: Avondale, Mount Pleasant (UZ), Borrowdale (Sam Levy's)
 * - West: Warren Park, Westgate (Lomagundi Rd), Dzivarasekwa, Kuwadzana (Bulawayo Rd)
 * - South / Industrial: Mbare Musika, Southerton, Highfield (Machipisa)
 * - South-West High-Density Belt: Glen View, Budiriro
 * - South-East Satellite City: Chitungwiza (Seke Highway, 24 km)
 * - East Corridor: Mabvuku, Tafara (Mutare Road)
 */
export const GREATER_HARARE_DISTRICTS: readonly MetropolitanDistrict[] = [
  {
    id: 'cbd',
    name: 'Harare CBD (Rezende)',
    zone: 1,
    sector: 'cbd',
    arterialHighway: 'Rezende St / Jason Moyo / Julius Nyerere / Samora Machel',
    distanceFromCbdKm: 0,
    mapX: 50,
    mapY: 48,
    color: '#E9A13B',
    populationLabel: 'Commercial Core',
    fareToleranceFactor: 1.0,
    demandWeight: 1.0,
    hasRankHub: true,
    rankHubName: 'Rezende Bus Stop',
    unlockCostUsd: 0,
    minChapter: 1,
    minReputation: 0,
    description: 'Central commuter interchange connecting every Greater Harare arterial.',
    portalNodeId: 'cbd_bay_1',
  },
  {
    id: 'mbare',
    name: 'Mbare Musika',
    zone: 1,
    sector: 'high_density',
    arterialHighway: 'Simon Mazorodze Rd',
    distanceFromCbdKm: 4.5,
    mapX: 48,
    mapY: 64,
    color: '#D97706',
    populationLabel: 'Very High Density',
    fareToleranceFactor: 0.92,
    demandWeight: 1.35,
    hasRankHub: true,
    rankHubName: 'Mbare Musika Terminus',
    unlockCostUsd: 0,
    minChapter: 1,
    minReputation: 0,
    description: 'Historic market hub & busiest inner-south commuter generator in Harare.',
    portalNodeId: 'term_mbare',
  },
  {
    id: 'glen_view',
    name: 'Glen View',
    zone: 1,
    sector: 'high_density',
    arterialHighway: 'Willowvale / High Glen Rd',
    distanceFromCbdKm: 11.5,
    mapX: 29,
    mapY: 79,
    color: '#579B4B',
    populationLabel: 'High Density',
    fareToleranceFactor: 0.96,
    demandWeight: 1.18,
    hasRankHub: false,
    unlockCostUsd: 0,
    minChapter: 1,
    minReputation: 0,
    description: 'Major south-western residential suburb feeding peak morning CBD inflows.',
    portalNodeId: 'term_glen_view',
  },
  {
    id: 'avondale',
    name: 'Avondale',
    zone: 1,
    sector: 'commercial',
    arterialHighway: 'King George Rd / Second St',
    distanceFromCbdKm: 6.2,
    mapX: 47,
    mapY: 32,
    color: '#8B5CF6',
    populationLabel: 'Commercial / Mid-Income',
    fareToleranceFactor: 1.24,
    demandWeight: 0.9,
    hasRankHub: false,
    unlockCostUsd: 0,
    minChapter: 1,
    minReputation: 0,
    description: 'Leafy northern shopping and office district with high comfort expectations.',
    portalNodeId: 'term_avondale',
  },
  {
    id: 'warren_park',
    name: 'Warren Park',
    zone: 1,
    sector: 'high_density',
    arterialHighway: 'Samora Machel West / Bulawayo Rd',
    distanceFromCbdKm: 8.5,
    mapX: 30,
    mapY: 47,
    color: '#3E84A8',
    populationLabel: 'High Density',
    fareToleranceFactor: 0.98,
    demandWeight: 1.05,
    hasRankHub: false,
    unlockCostUsd: 0,
    minChapter: 1,
    minReputation: 0,
    description: 'Inner western residential corridor linking directly into Samora Machel Ave.',
    portalNodeId: 'term_warren_park',
  },
  {
    id: 'chitungwiza',
    name: 'Chitungwiza',
    zone: 1,
    sector: 'satellite_city',
    arterialHighway: 'Seke Highway',
    distanceFromCbdKm: 24.0,
    mapX: 74,
    mapY: 86,
    color: '#A95637',
    populationLabel: 'Satellite Metropolis',
    fareToleranceFactor: 1.05,
    demandWeight: 1.5,
    hasRankHub: true,
    rankHubName: 'Makoni / Town Centre Rank',
    unlockCostUsd: 0,
    minChapter: 1,
    minReputation: 0,
    description: 'Massive dormitory city 24 km south-east along Seke Highway with relentless commuter volume.',
    portalNodeId: 'term_chitungwiza',
  },
  // --- ZONE 2: INNER WESTERN & INDUSTRIAL EXPANSION (Chapter 2-3) ---
  {
    id: 'southerton',
    name: 'Southerton Industrial',
    zone: 2,
    sector: 'industrial',
    arterialHighway: 'Highfield / Simon Mazorodze Rd',
    distanceFromCbdKm: 6.8,
    mapX: 40,
    mapY: 67,
    color: '#64748B',
    populationLabel: 'Industrial Shift Hub',
    fareToleranceFactor: 1.02,
    demandWeight: 1.1,
    hasRankHub: false,
    unlockCostUsd: 900,
    minChapter: 2,
    minReputation: 58,
    description: 'Factory and warehouse belt driving intense early-morning and 17:00 shift changes.',
    portalNodeId: 'term_mbare',
  },
  {
    id: 'highfield',
    name: 'Highfield (Machipisa)',
    zone: 2,
    sector: 'high_density',
    arterialHighway: 'Highfield Rd / Machipisa',
    distanceFromCbdKm: 9.5,
    mapX: 37,
    mapY: 75,
    color: '#B45309',
    populationLabel: 'Very High Density',
    fareToleranceFactor: 0.94,
    demandWeight: 1.28,
    hasRankHub: true,
    rankHubName: 'Machipisa Commuter Rank',
    unlockCostUsd: 1200,
    minChapter: 2,
    minReputation: 60,
    description: 'Historic Machipisa commercial hub with dense all-day commuter turnover.',
    portalNodeId: 'term_glen_view',
  },
  {
    id: 'westgate',
    name: 'Westgate',
    zone: 2,
    sector: 'commercial',
    arterialHighway: 'Lomagundi Rd',
    distanceFromCbdKm: 14.5,
    mapX: 25,
    mapY: 30,
    color: '#0D9488',
    populationLabel: 'Commercial Mall Hub',
    fareToleranceFactor: 1.2,
    demandWeight: 0.96,
    hasRankHub: false,
    unlockCostUsd: 1400,
    minChapter: 3,
    minReputation: 64,
    description: 'North-western retail mall and office gateway along Lomagundi Road.',
    portalNodeId: 'term_warren_park',
  },
  // --- ZONE 3: OUTER HIGH-DENSITY & UNIVERSITY SUBURBS (Chapter 3-5) ---
  {
    id: 'budiriro',
    name: 'Budiriro',
    zone: 3,
    sector: 'high_density',
    arterialHighway: 'High Glen / Patrenda Way',
    distanceFromCbdKm: 16.5,
    mapX: 16,
    mapY: 82,
    color: '#15803D',
    populationLabel: 'High Density Outer',
    fareToleranceFactor: 0.95,
    demandWeight: 1.25,
    hasRankHub: false,
    unlockCostUsd: 1600,
    minChapter: 3,
    minReputation: 66,
    description: 'Rapidly expanding south-western suburb beyond Glen View needing long-range fleets.',
    portalNodeId: 'term_glen_view',
  },
  {
    id: 'kuwadzana',
    name: 'Kuwadzana',
    zone: 3,
    sector: 'high_density',
    arterialHighway: 'Bulawayo Rd (A5)',
    distanceFromCbdKm: 15.8,
    mapX: 12,
    mapY: 54,
    color: '#2563EB',
    populationLabel: 'High Density West',
    fareToleranceFactor: 0.97,
    demandWeight: 1.3,
    hasRankHub: false,
    unlockCostUsd: 1700,
    minChapter: 4,
    minReputation: 68,
    description: 'Sprawling western commuter belt along Bulawayo Road with heavy rush-hour queues.',
    portalNodeId: 'term_warren_park',
  },
  {
    id: 'dzivarasekwa',
    name: 'Dzivarasekwa',
    zone: 3,
    sector: 'high_density',
    arterialHighway: 'Kirkman / Bulawayo Rd',
    distanceFromCbdKm: 15.2,
    mapX: 16,
    mapY: 41,
    color: '#4F46E5',
    populationLabel: 'High Density West',
    fareToleranceFactor: 0.96,
    demandWeight: 1.15,
    hasRankHub: false,
    unlockCostUsd: 1500,
    minChapter: 4,
    minReputation: 66,
    description: 'Established western residential community north of Bulawayo Highway.',
    portalNodeId: 'term_warren_park',
  },
  {
    id: 'mount_pleasant',
    name: 'Mount Pleasant (UZ)',
    zone: 3,
    sector: 'affluent_suburb',
    arterialHighway: 'Second St Extension',
    distanceFromCbdKm: 10.2,
    mapX: 55,
    mapY: 22,
    color: '#7C3AED',
    populationLabel: 'University & Residential',
    fareToleranceFactor: 1.28,
    demandWeight: 1.0,
    hasRankHub: false,
    unlockCostUsd: 1800,
    minChapter: 4,
    minReputation: 70,
    description: 'University of Zimbabwe campus and northern residential avenue with steady daytime demand.',
    portalNodeId: 'term_avondale',
  },
  // --- ZONE 4: EAST MUTARE CORRIDOR & EXECUTIVE NORTH (Chapter 5-6) ---
  {
    id: 'mabvuku',
    name: 'Mabvuku',
    zone: 4,
    sector: 'high_density',
    arterialHighway: 'Mutare Rd (A3)',
    distanceFromCbdKm: 19.5,
    mapX: 84,
    mapY: 50,
    color: '#C2410C',
    populationLabel: 'High Density East',
    fareToleranceFactor: 0.98,
    demandWeight: 1.32,
    hasRankHub: false,
    unlockCostUsd: 2200,
    minChapter: 5,
    minReputation: 72,
    description: 'Major eastern suburb along Mutare Road with long arterial runs and loyal daily riders.',
    portalNodeId: 'term_chitungwiza',
  },
  {
    id: 'tafara',
    name: 'Tafara',
    zone: 4,
    sector: 'high_density',
    arterialHighway: 'Mutare Rd Extension',
    distanceFromCbdKm: 21.5,
    mapX: 91,
    mapY: 45,
    color: '#9A3412',
    populationLabel: 'Outer East Suburb',
    fareToleranceFactor: 0.98,
    demandWeight: 1.18,
    hasRankHub: false,
    unlockCostUsd: 2000,
    minChapter: 5,
    minReputation: 72,
    description: 'Outer eastern terminus beyond Mabvuku rewarding reliable, well-maintained kombis.',
    portalNodeId: 'term_chitungwiza',
  },
  {
    id: 'borrowdale',
    name: 'Borrowdale Village',
    zone: 4,
    sector: 'affluent_suburb',
    arterialHighway: 'Borrowdale Rd',
    distanceFromCbdKm: 14.8,
    mapX: 68,
    mapY: 16,
    color: '#0F766E',
    populationLabel: 'Executive & Retail',
    fareToleranceFactor: 1.45,
    demandWeight: 0.95,
    hasRankHub: false,
    unlockCostUsd: 2600,
    minChapter: 5,
    minReputation: 76,
    description: 'Premium northern retail and residential corridor paying top executive fares for Quantum shuttles.',
    portalNodeId: 'term_avondale',
  },
  {
    id: 'mufakose',
    name: 'Mufakose',
    zone: 2,
    sector: 'high_density',
    arterialHighway: 'Bulawayo Rd / Crowborough Way / Mupani Ave',
    distanceFromCbdKm: 16.2,
    mapX: 20,
    mapY: 64,
    color: '#D97706',
    populationLabel: 'High-Density SW',
    fareToleranceFactor: 0.92,
    demandWeight: 1.24,
    hasRankHub: true,
    rankHubName: 'Mufakose Terminus',
    unlockCostUsd: 1350,
    minChapter: 2,
    minReputation: 60,
    description: 'Major south-western commuter suburb along Crowborough Way with heavy morning demand into Rezende.',
    portalNodeId: 'term_warren_park',
  },
  {
    id: 'vainona',
    name: 'Vainona',
    zone: 3,
    sector: 'affluent_suburb',
    arterialHighway: 'Second Street Ext / Alpes Rd / Harare Dr',
    distanceFromCbdKm: 11.8,
    mapX: 60,
    mapY: 20,
    color: '#0D9488',
    populationLabel: 'Northern Suburb',
    fareToleranceFactor: 1.32,
    demandWeight: 0.96,
    hasRankHub: false,
    unlockCostUsd: 1950,
    minChapter: 4,
    minReputation: 70,
    description: 'Established northern suburb between Mount Pleasant and Borrowdale along Alpes Rd and Harare Drive.',
    portalNodeId: 'term_avondale',
  },
];

export const METROPOLITAN_ZONES: readonly MetropolitanZoneSpec[] = [
  {
    zone: 1,
    name: 'Zone 1 · Inner Harare Core',
    subtitle: 'Central Rank, Mbare, Glen View, Avondale, Warren Park & Seke Gateway',
    unlockChapter: 1,
    unlockCharterCostUsd: 0,
    minReputation: 0,
    districtIds: ['cbd', 'mbare', 'glen_view', 'avondale', 'warren_park', 'chitungwiza'],
  },
  {
    zone: 2,
    name: 'Zone 2 · Industrial & Inner West',
    subtitle: 'Southerton Factories, Highfield Machipisa, Mufakose & Westgate Mall',
    unlockChapter: 2,
    unlockCharterCostUsd: 1600,
    minReputation: 58,
    districtIds: ['southerton', 'highfield', 'mufakose', 'westgate'],
  },
  {
    zone: 3,
    name: 'Zone 3 · Outer Suburbs & UZ Belt',
    subtitle: 'Budiriro, Kuwadzana, Dzivarasekwa, Mount Pleasant & Vainona',
    unlockChapter: 4,
    unlockCharterCostUsd: 2400,
    minReputation: 66,
    districtIds: ['budiriro', 'kuwadzana', 'dzivarasekwa', 'mount_pleasant', 'vainona'],
  },
  {
    zone: 4,
    name: 'Zone 4 · Mutare Corridor & Executive North',
    subtitle: 'Mabvuku, Tafara & Borrowdale Village',
    unlockChapter: 5,
    unlockCharterCostUsd: 3200,
    minReputation: 72,
    districtIds: ['mabvuku', 'tafara', 'borrowdale'],
  },
];

export function getDistrictById(
  id: MetropolitanDistrictId | string
): MetropolitanDistrict | undefined {
  return GREATER_HARARE_DISTRICTS.find((d) => d.id === id);
}

export function createInitialMetropolitanWorldState(): MetropolitanWorldState {
  return {
    unlockedDistrictIds: ['cbd', 'mbare', 'glen_view', 'avondale', 'warren_park', 'chitungwiza'],
    unlockedZoneIds: [1],
    totalOffscreenTripsCompleted: 0,
    totalOffscreenKmLogged: 0,
  };
}

export function cloneMetropolitanWorldState(
  state: MetropolitanWorldState
): MetropolitanWorldState {
  return {
    unlockedDistrictIds: [...state.unlockedDistrictIds],
    unlockedZoneIds: [...state.unlockedZoneIds],
    totalOffscreenTripsCompleted: state.totalOffscreenTripsCompleted,
    totalOffscreenKmLogged: state.totalOffscreenKmLogged,
  };
}

export function isDistrictUnlocked(
  state: MetropolitanWorldState,
  districtId: MetropolitanDistrictId | string
): boolean {
  return state.unlockedDistrictIds.includes(districtId as MetropolitanDistrictId);
}

export function unlockMetropolitanDistrict(params: {
  state: MetropolitanWorldState;
  districtId: MetropolitanDistrictId;
  availableCash: number;
  reputation: number;
  currentChapter: number;
  bypassCostAndChecks?: boolean;
}): DistrictUnlockResult {
  const {
    state,
    districtId,
    availableCash,
    reputation,
    currentChapter,
    bypassCostAndChecks = false,
  } = params;
  const dist = getDistrictById(districtId);
  if (!dist) {
    return { ok: false, cost: 0, message: '', error: `Unknown district: ${districtId}` };
  }
  if (isDistrictUnlocked(state, districtId)) {
    return { ok: false, cost: 0, message: '', error: `${dist.name} is already unlocked.` };
  }

  if (!bypassCostAndChecks) {
    if (currentChapter < dist.minChapter) {
      return {
        ok: false,
        cost: 0,
        message: '',
        error: `Reach Story Chapter ${dist.minChapter} to open ${dist.name} charter.`,
      };
    }
    if (reputation < dist.minReputation) {
      return {
        ok: false,
        cost: 0,
        message: '',
        error: `Requires Reputation ${dist.minReputation}+ to expand into ${dist.name}.`,
      };
    }
    if (availableCash < dist.unlockCostUsd) {
      return {
        ok: false,
        cost: 0,
        message: '',
        error: `Need US$${dist.unlockCostUsd.toLocaleString()} to open ${dist.name} district operations.`,
      };
    }
  }

  state.unlockedDistrictIds.push(districtId);
  const zoneSpec = METROPOLITAN_ZONES.find((z) => z.zone === dist.zone);
  if (zoneSpec && !state.unlockedZoneIds.includes(dist.zone)) {
    state.unlockedZoneIds.push(dist.zone);
  }

  const cost = bypassCostAndChecks ? 0 : roundCurrency(dist.unlockCostUsd);
  return {
    ok: true,
    cost,
    districtId,
    message: `Unlocked Greater Harare District: ${dist.name} (${dist.arterialHighway})!`,
  };
}

/**
 * Computes how many km of a corridor's one-way distance take place OFF-SCREEN beyond
 * the visible inner Harare 3D sector (inner 3D sector represents ~4.5 km radius).
 * Short inner corridors (<= 5.0 km like Mbare-CBD) stay 100% local_3d;
 * longer corridors physically exit the 3D map onto Greater Harare highways!
 */
export function computeOffscreenLegDistanceKm(routeDistanceKm: number): number {
  const innerVisibleRadiusKm = 5.0;
  if (routeDistanceKm <= innerVisibleRadiusKm) return 0;
  return Number(Math.max(0, routeDistanceKm - innerVisibleRadiusKm).toFixed(2));
}
