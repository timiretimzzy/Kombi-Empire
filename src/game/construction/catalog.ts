import type { TileGroundType } from '../simulation/harareMap';

export type StructureCategory =
  | 'transport'
  | 'business'
  | 'operations'
  | 'passenger'
  | 'security'
  | 'decoration';

export interface StructureUpgradeLevelSpec {
  level: number;
  title: string;
  upgradeCost: number;
  dailyMaintenance: number;
  description: string;
  queueCapacityBonus?: number;
  boardingSpeedBonus?: number;
  reputationBonus?: number;
  dailyPassiveRevenue?: number;
  repairDiscountRatio?: number;
  fleetParkingBonus?: number;
  fuelDiscountRatio?: number;
  wearReductionRatio?: number;
  crewMoraleDailyBonus?: number;
  dailyReputationPolish?: number;
}

export interface StructureDefinition {
  id: string;
  displayName: string;
  category: StructureCategory;
  description: string;
  modelAssetKey: string;
  footprintWidth: number;
  footprintDepth: number;
  allowedGroundTypes: TileGroundType[];
  acquisitionCost: number;
  constructionCost: number;
  buildDurationSimMinutes: number;
  maxLevel: number;
  canRelocate: boolean;
  canDemolish: boolean;
  demolishRefundRatio: number;
  buildableInMode: boolean;
  levels: StructureUpgradeLevelSpec[];
}

export interface RankLevelSpec {
  level: 1 | 2 | 3;
  title: string;
  subtitle: string;
  upgradeCost: number;
  dailyMaintenance: number;
  maxQueuePerBay: number;
  boardingSpeedMultiplier: number;
  reputationBonus: number;
  featuresSummary: string[];
}

export const RANK_LEVEL_SPECS: Record<1 | 2 | 3, RankLevelSpec> = {
  1: {
    level: 1,
    title: 'Level 1 — Basic Informal Rank',
    subtitle: 'Starter Commuter Loading Area',
    upgradeCost: 0,
    dailyMaintenance: 18,
    maxQueuePerBay: 14,
    boardingSpeedMultiplier: 1.0,
    reputationBonus: 0,
    featuresSummary: [
      'Raised concrete curb & painted loading bays',
      'Basic wooden shelter post & marshal booth',
      'Up to 42 total waiting commuters across 3 bays',
    ],
  },
  2: {
    level: 2,
    title: 'Level 2 — Established Covered Rank',
    subtitle: 'Sheltered Bays & Organized Queues',
    upgradeCost: 1200,
    dailyMaintenance: 28,
    maxQueuePerBay: 24,
    boardingSpeedMultiplier: 1.35,
    reputationBonus: 5,
    featuresSummary: [
      'Full steel H-beam corrugated terracotta canopy',
      'Overhead BAY 1–3 gantry signage & lighting',
      'Tubular steel queue barriers, commuter benches & bins',
      'Up to 72 waiting commuters · +35% boarding speed',
    ],
  },
  3: {
    level: 3,
    title: 'Level 3 — Major Harare Terminal',
    subtitle: 'Modern Commercial Transport Hub',
    upgradeCost: 2800,
    dailyMaintenance: 45,
    maxQueuePerBay: 36,
    boardingSpeedMultiplier: 1.75,
    reputationBonus: 10,
    featuresSummary: [
      'Expanded white architectural terminal wing canopies',
      'Modern two-story Terminal Administration Building',
      'Security gatehouse, floodlight mast & commercial kiosks',
      'Up to 108 waiting commuters · +75% boarding speed',
    ],
  },
};

const BUILDABLE_URBAN_GROUND: TileGroundType[] = [
  'sidewalk',
  'grass',
  'market_ground',
  'red_earth',
];

export const STRUCTURE_CATALOG: StructureDefinition[] = [
  {
    id: 'passenger_shelter',
    displayName: 'Commuter Shelter & Seating',
    category: 'passenger',
    description: 'Covered steel & corrugated shade shelter with wooden benches for waiting commuters.',
    modelAssetKey: 'structShelter',
    footprintWidth: 2,
    footprintDepth: 1,
    allowedGroundTypes: BUILDABLE_URBAN_GROUND,
    acquisitionCost: 150,
    constructionCost: 300,
    buildDurationSimMinutes: 18,
    maxLevel: 2,
    canRelocate: true,
    canDemolish: true,
    demolishRefundRatio: 0.5,
    buildableInMode: true,
    levels: [
      {
        level: 1,
        title: 'Corrugated Shade Shelter',
        upgradeCost: 0,
        dailyMaintenance: 6,
        description: 'Shaded commuter bench area.',
        queueCapacityBonus: 12,
        reputationBonus: 2,
      },
      {
        level: 2,
        title: 'Lit Digital Route Shelter',
        upgradeCost: 420,
        dailyMaintenance: 9,
        description: 'Upgraded lighting, expanded seating, and route display.',
        queueCapacityBonus: 22,
        reputationBonus: 4,
      },
    ],
  },
  {
    id: 'maintenance_workshop',
    displayName: 'Kombi Maintenance Workshop',
    category: 'operations',
    description: 'Dedicated mechanic bay with service awning, oil drums, and spares rack. Cuts Garage repair costs by 25%.',
    modelAssetKey: 'structWorkshop',
    footprintWidth: 2,
    footprintDepth: 2,
    allowedGroundTypes: BUILDABLE_URBAN_GROUND,
    acquisitionCost: 400,
    constructionCost: 1000,
    buildDurationSimMinutes: 30,
    maxLevel: 2,
    canRelocate: false,
    canDemolish: true,
    demolishRefundRatio: 0.45,
    buildableInMode: true,
    levels: [
      {
        level: 1,
        title: 'Single-Bay Service Garage',
        upgradeCost: 0,
        dailyMaintenance: 24,
        description: '-25% vehicle repair cost in Garage.',
        repairDiscountRatio: 0.25,
        reputationBonus: 3,
      },
      {
        level: 2,
        title: 'Fleet Mechanical Centre',
        upgradeCost: 1100,
        dailyMaintenance: 34,
        description: '-40% repair cost and improved fleet readiness.',
        repairDiscountRatio: 0.40,
        reputationBonus: 6,
      },
    ],
  },
  {
    id: 'commuter_kiosk',
    displayName: 'Airtime & Refreshment Kiosk',
    category: 'business',
    description: 'Commercial Harare street kiosk generating daily rental income from rank foot traffic.',
    modelAssetKey: 'structKiosk',
    footprintWidth: 1,
    footprintDepth: 1,
    allowedGroundTypes: BUILDABLE_URBAN_GROUND,
    acquisitionCost: 200,
    constructionCost: 400,
    buildDurationSimMinutes: 16,
    maxLevel: 2,
    canRelocate: true,
    canDemolish: true,
    demolishRefundRatio: 0.5,
    buildableInMode: true,
    levels: [
      {
        level: 1,
        title: 'Airtime & Snack Booth',
        upgradeCost: 0,
        dailyMaintenance: 8,
        description: 'Generates +$35/day passive rental income.',
        dailyPassiveRevenue: 35,
        reputationBonus: 2,
      },
      {
        level: 2,
        title: 'Mobile-Money & Mini-Mart',
        upgradeCost: 500,
        dailyMaintenance: 12,
        description: 'Generates +$75/day passive commercial income.',
        dailyPassiveRevenue: 75,
        reputationBonus: 4,
      },
    ],
  },
  {
    id: 'dispatch_office',
    displayName: 'Transport Company Office',
    category: 'business',
    description: 'Branded operations headquarters boosting company reputation and fleet dispatch speed.',
    modelAssetKey: 'structOffice',
    footprintWidth: 2,
    footprintDepth: 2,
    allowedGroundTypes: BUILDABLE_URBAN_GROUND,
    acquisitionCost: 600,
    constructionCost: 1200,
    buildDurationSimMinutes: 36,
    maxLevel: 2,
    canRelocate: false,
    canDemolish: true,
    demolishRefundRatio: 0.45,
    buildableInMode: true,
    levels: [
      {
        level: 1,
        title: 'Harare Operations Office',
        upgradeCost: 0,
        dailyMaintenance: 28,
        description: '+5 company reputation & +10% boarding efficiency.',
        boardingSpeedBonus: 0.10,
        reputationBonus: 5,
      },
      {
        level: 2,
        title: 'Transport Empire HQ',
        upgradeCost: 1500,
        dailyMaintenance: 42,
        description: '+10 reputation & +20% boarding efficiency.',
        boardingSpeedBonus: 0.20,
        reputationBonus: 10,
      },
    ],
  },
  {
    id: 'security_gate',
    displayName: 'Rank Security Gate & Floodlight',
    category: 'security',
    description: 'Boom gate, guard kiosk, and perimeter lighting improving safety and commuter trust.',
    modelAssetKey: 'structSecurityGate',
    footprintWidth: 2,
    footprintDepth: 1,
    allowedGroundTypes: BUILDABLE_URBAN_GROUND,
    acquisitionCost: 170,
    constructionCost: 350,
    buildDurationSimMinutes: 18,
    maxLevel: 1,
    canRelocate: true,
    canDemolish: true,
    demolishRefundRatio: 0.5,
    buildableInMode: true,
    levels: [
      {
        level: 1,
        title: 'Guard Booth & Barrier Gate',
        upgradeCost: 0,
        dailyMaintenance: 10,
        description: '+3 passenger safety reputation.',
        reputationBonus: 3,
      },
    ],
  },
  {
    id: 'parking_bay',
    displayName: 'Fleet Staging & Parking Bay',
    category: 'operations',
    description: 'Paved staging pad with wheel stops and lighting for expanding kombi fleets.',
    modelAssetKey: 'structParkingBay',
    footprintWidth: 2,
    footprintDepth: 1,
    allowedGroundTypes: BUILDABLE_URBAN_GROUND,
    acquisitionCost: 250,
    constructionCost: 500,
    buildDurationSimMinutes: 20,
    maxLevel: 1,
    canRelocate: true,
    canDemolish: true,
    demolishRefundRatio: 0.5,
    buildableInMode: true,
    levels: [
      {
        level: 1,
        title: 'Twin Kombi Staging Pad',
        upgradeCost: 0,
        dailyMaintenance: 10,
        description: '+2 fleet staging capacity.',
        fleetParkingBonus: 2,
        reputationBonus: 1,
      },
    ],
  },
  {
    id: 'jacaranda_planter',
    displayName: 'Jacaranda Street Landscaping',
    category: 'decoration',
    description: 'Blooming Harare jacaranda tree in a terracotta brick planter.',
    modelAssetKey: 'propJacarandaTree',
    footprintWidth: 1,
    footprintDepth: 1,
    allowedGroundTypes: BUILDABLE_URBAN_GROUND,
    acquisitionCost: 60,
    constructionCost: 120,
    buildDurationSimMinutes: 10,
    maxLevel: 1,
    canRelocate: true,
    canDemolish: true,
    demolishRefundRatio: 0.4,
    buildableInMode: true,
    levels: [
      {
        level: 1,
        title: 'Jacaranda Planter',
        upgradeCost: 0,
        dailyMaintenance: 2,
        description: '+1 reputation & shaded urban beauty.',
        reputationBonus: 1,
      },
    ],
  },
  {
    id: 'fuel_bowser',
    displayName: 'Depot Bulk Fuel Bowser',
    category: 'operations',
    description: 'Private bulk diesel & petrol tank slashing fleet fuel burn costs across Greater Harare.',
    modelAssetKey: 'structParkingBay',
    footprintWidth: 2,
    footprintDepth: 1,
    allowedGroundTypes: BUILDABLE_URBAN_GROUND,
    acquisitionCost: 350,
    constructionCost: 800,
    buildDurationSimMinutes: 24,
    maxLevel: 2,
    canRelocate: false,
    canDemolish: true,
    demolishRefundRatio: 0.45,
    buildableInMode: true,
    levels: [
      {
        level: 1,
        title: 'Single Bulk Fuel Bowser',
        upgradeCost: 0,
        dailyMaintenance: 22,
        description: '-14% fleet fuel cost on all trips & refills.',
        fuelDiscountRatio: 0.14,
        reputationBonus: 1,
      },
      {
        level: 2,
        title: 'Dual High-Flow Fuel Forecourt',
        upgradeCost: 850,
        dailyMaintenance: 34,
        description: '-24% fleet fuel cost across all corridors.',
        fuelDiscountRatio: 0.24,
        reputationBonus: 3,
      },
    ],
  },
  {
    id: 'wash_bay',
    displayName: 'Kombi Wash & Valet Bay',
    category: 'operations',
    description: 'High-pressure wash apron keeping kombis spotless, boosting reputation & reducing chassis wear.',
    modelAssetKey: 'structShelter',
    footprintWidth: 2,
    footprintDepth: 1,
    allowedGroundTypes: BUILDABLE_URBAN_GROUND,
    acquisitionCost: 230,
    constructionCost: 550,
    buildDurationSimMinutes: 18,
    maxLevel: 2,
    canRelocate: true,
    canDemolish: true,
    demolishRefundRatio: 0.5,
    buildableInMode: true,
    levels: [
      {
        level: 1,
        title: 'Hand-Wash Valet Apron',
        upgradeCost: 0,
        dailyMaintenance: 14,
        description: '-10% fleet wear & +1.2 daily reputation polish.',
        wearReductionRatio: 0.10,
        dailyReputationPolish: 1.2,
        reputationBonus: 2,
      },
      {
        level: 2,
        title: 'Express Fleet Detailing Bay',
        upgradeCost: 550,
        dailyMaintenance: 22,
        description: '-16% fleet wear & +2.4 daily reputation polish.',
        wearReductionRatio: 0.16,
        dailyReputationPolish: 2.4,
        reputationBonus: 4,
      },
    ],
  },
  {
    id: 'crew_lounge',
    displayName: 'Driver & Conductor Rest Lounge',
    category: 'business',
    description: 'Shaded tea canteen & rest quarters boosting daily crew morale and reducing fatigue.',
    modelAssetKey: 'structOffice',
    footprintWidth: 2,
    footprintDepth: 1,
    allowedGroundTypes: BUILDABLE_URBAN_GROUND,
    acquisitionCost: 300,
    constructionCost: 650,
    buildDurationSimMinutes: 22,
    maxLevel: 2,
    canRelocate: true,
    canDemolish: true,
    demolishRefundRatio: 0.45,
    buildableInMode: true,
    levels: [
      {
        level: 1,
        title: 'Crew Tea Room & Benches',
        upgradeCost: 0,
        dailyMaintenance: 16,
        description: '+4 daily crew morale & faster overnight fatigue recovery.',
        crewMoraleDailyBonus: 4,
        reputationBonus: 2,
      },
      {
        level: 2,
        title: 'Harare Crew Welfare Centre',
        upgradeCost: 650,
        dailyMaintenance: 26,
        description: '+8 daily crew morale & deep overnight fatigue recovery.',
        crewMoraleDailyBonus: 8,
        reputationBonus: 4,
      },
    ],
  },
  {
    id: 'depot_hub',
    displayName: 'Regional Fleet Depot',
    category: 'operations',
    description: 'Large enclosed Harare fleet depot unlocking +6 staging capacity & -30% maintenance savings.',
    modelAssetKey: 'structWorkshop',
    footprintWidth: 3,
    footprintDepth: 2,
    allowedGroundTypes: BUILDABLE_URBAN_GROUND,
    acquisitionCost: 1400,
    constructionCost: 2800,
    buildDurationSimMinutes: 50,
    maxLevel: 1,
    canRelocate: false,
    canDemolish: true,
    demolishRefundRatio: 0.45,
    buildableInMode: true,
    levels: [
      {
        level: 1,
        title: 'Regional Kombi Depot',
        upgradeCost: 0,
        dailyMaintenance: 65,
        description: '+6 fleet staging capacity & -30% repair cost.',
        fleetParkingBonus: 6,
        repairDiscountRatio: 0.30,
      },
    ],
  },
];

export function getStructureDefinition(id: string): StructureDefinition | undefined {
  return STRUCTURE_CATALOG.find((s) => s.id === id);
}

export function getBuildableStructures(): StructureDefinition[] {
  return STRUCTURE_CATALOG.filter((s) => s.buildableInMode);
}

export function getStructureTotalBuildCost(def: StructureDefinition): number {
  return def.acquisitionCost + def.constructionCost;
}
