export type CompetitorStrategy = 'volume' | 'discount' | 'premium';

export interface CompetitorOperator {
  id: string;
  name: string;
  strategy: CompetitorStrategy;
  fleetCount: number;
  primaryRouteIds: string[];
  reputation: number;
  liveryColor: string;
}

/**
 * Initial 3 deterministic AI competitors reserved for KE-01 (full active loop in KE-D6).
 */
export const INITIAL_COMPETITORS: CompetitorOperator[] = [
  {
    id: 'comp-1',
    name: 'Mbare Kings Transport',
    strategy: 'volume',
    fleetCount: 5,
    primaryRouteIds: ['mbare-cbd', 'chitungwiza-cbd'],
    reputation: 61,
    liveryColor: '#C84B31',
  },
  {
    id: 'comp-2',
    name: 'ZimDollar Express',
    strategy: 'discount',
    fleetCount: 4,
    primaryRouteIds: ['glen-view-cbd', 'warren-park-cbd'],
    reputation: 48,
    liveryColor: '#3D5A80',
  },
  {
    id: 'comp-3',
    name: 'Jacaranda Executive Shuttles',
    strategy: 'premium',
    fleetCount: 3,
    primaryRouteIds: ['avondale-cbd'],
    reputation: 79,
    liveryColor: '#2D6A4F',
  },
];
