export interface GridPoint {
  x: number;
  y: number;
}

/**
 * Isometric cardinal travel directions in grid space:
 * - 'NE': dx = 0, dy = -1 (screen up-right)
 * - 'SW': dx = 0, dy = +1 (screen down-left)
 * - 'SE': dx = +1, dy = 0 (screen down-right)
 * - 'NW': dx = -1, dy = 0 (screen up-left)
 */
export type HeadingDirection = 'NE' | 'NW' | 'SE' | 'SW';

export type SimSpeed = 1 | 2 | 4;

export type TimePeriod =
  | 'dawn'
  | 'morning_peak'
  | 'midday'
  | 'evening_peak'
  | 'night';

export interface SimNotification {
  id: string;
  day: number;
  timeText: string;
  category:
    | 'revenue'
    | 'operations'
    | 'rank'
    | 'info'
    | 'construction'
    | 'staff'
    | 'finance'
    | 'event'
    | 'progression';
  message: string;
}

export interface RankBay {
  bayNumber: number;
  label: string;
  routeId: string;
  tile: GridPoint;
  waitingPassengers: number;
  occupiedByVehicleId: string | null;
}

export interface CommuterRankState {
  id: string;
  name: string;
  district: string;
  level: 1 | 2 | 3;
  maxQueuePerBay: number;
  boardingSpeedMultiplier: number;
  centerTile: GridPoint;
  footprint: { minX: number; minY: number; maxX: number; maxY: number };
  bays: RankBay[];
  dailyDepartures: number;
  marshalStatus: string;
}

export interface PedestrianAgent {
  id: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  speed: number;
  walkPhase: number;
  shirtColor: string;
  pantsColor: string;
  skinTone: string;
  role: 'commuter' | 'vendor' | 'shopper';
  waitTimer: number;
  waypointPath: GridPoint[];
  waypointIndex: number;
}

export interface CompanyFinances {
  cash: number;
  dailyRevenue: number;
  dailyFuelCost: number;
  dailyWageCost: number;
  dailyRankFees: number;
  dailyMaintenanceCost: number;
  totalTripsToday: number;
  totalPassengersToday: number;
  lifetimeRevenue: number;
  fuelPricePerLitre: number;
}

export type CampaignMode = 'fresh_beta' | 'classic_sandbox';
export type OperatorOriginId = 'rank_protege' | 'mechanic_protege' | 'savings_hustler';

export interface CompanyProfile {
  name: string;
  tierTitle: string;
  reputation: number; // 0..100
  finances: CompanyFinances;
  /** KE-BETA1 campaign metadata persisted losslessly across local & cloud saves */
  campaignId?: string;
  campaignMode?: CampaignMode;
  operatorOriginId?: OperatorOriginId;
}
