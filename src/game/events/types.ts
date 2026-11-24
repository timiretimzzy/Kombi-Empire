export type RandomEventCategory =
  | 'fuel'
  | 'maintenance'
  | 'staff'
  | 'traffic'
  | 'demand'
  | 'competition'
  | 'rank';

export interface RandomEventDefinition {
  id: string;
  title: string;
  category: RandomEventCategory;
  description: string;
  durationSimMinutes: number;
  demandMultiplier?: number;
  fuelPriceMultiplier?: number;
}

/**
 * Catalog of the 10 planned KE-01 Harare random events (full interactive triggers in KE-D6).
 */
export const KE01_EVENT_CATALOG: RandomEventDefinition[] = [
  {
    id: 'ev-fuel-hike',
    title: 'Fuel Pump Surge',
    category: 'fuel',
    description: 'Wholesale diesel and petrol prices jump across Harare depots.',
    durationSimMinutes: 480,
    fuelPriceMultiplier: 1.18,
  },
  {
    id: 'ev-breakdown',
    title: 'Fan Belt Snap',
    category: 'maintenance',
    description: 'A kombi overheats near Simon Mazorodze and needs roadside repair.',
    durationSimMinutes: 90,
  },
  {
    id: 'ev-absent-driver',
    title: 'Driver No-Show',
    category: 'staff',
    description: 'Morning shift driver fails to report at Mbare Rank.',
    durationSimMinutes: 240,
  },
  {
    id: 'ev-road-closure',
    title: 'Samora Machel Roadworks',
    category: 'traffic',
    description: 'Municipal resurfacing slows CBD inbound avenues.',
    durationSimMinutes: 180,
  },
  {
    id: 'ev-demand-surge',
    title: 'Payday Commuter Rush',
    category: 'demand',
    description: 'Month-end shoppers flood Mbare Musika and CBD ranks.',
    durationSimMinutes: 300,
    demandMultiplier: 1.45,
  },
  {
    id: 'ev-rival-entry',
    title: 'Rival Price Cut',
    category: 'competition',
    description: 'A competing operator undercuts fares on your busiest corridor.',
    durationSimMinutes: 360,
  },
  {
    id: 'ev-fender-bender',
    title: 'Intersection Scrape',
    category: 'traffic',
    description: 'Minor collision at Julius Nyerere Way causes repair bill and delay.',
    durationSimMinutes: 120,
  },
  {
    id: 'ev-rank-dispute',
    title: 'Rank Marshal Dispute',
    category: 'rank',
    description: 'Temporary loading bay disagreement slows departures at Central Rank.',
    durationSimMinutes: 90,
  },
  {
    id: 'ev-stadium-match',
    title: 'Rufaro Stadium Derby',
    category: 'demand',
    description: 'Big Harare football derby creates massive afternoon passenger demand.',
    durationSimMinutes: 240,
    demandMultiplier: 1.65,
  },
  {
    id: 'ev-harare-rains',
    title: 'Heavy Harare Downpour',
    category: 'demand',
    description: 'Sudden afternoon storm spikes commuter demand while slowing traffic.',
    durationSimMinutes: 180,
    demandMultiplier: 1.35,
  },
];
