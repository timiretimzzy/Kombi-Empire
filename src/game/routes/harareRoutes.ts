import type { GridPoint } from '../simulation/types';

export interface RouteDefinition {
  id: string;
  name: string;
  originName: string;
  destinationName: string;
  corridorCharacter: string;
  distanceKm: number;
  baseFare: number;
  minFare: number;
  maxFare: number;
  baseDemandPerHour: number;
  trafficFactor: number; // 1.0 = free flow, >1.0 = congested
  competitionLevel: number; // 0..1
  rankFeePerDay: number;
  activeInPrototype: boolean;
  assignedBayNumber: number;
  /** Waypoint index corresponding to the rank loading bay stop */
  rankStopWaypointIndex: number;
  waypoints: GridPoint[];
}

export const HARARE_ROUTES: RouteDefinition[] = [
  {
    id: 'mbare-cbd',
    name: 'Mbare ↔ CBD',
    originName: 'Mbare Musika',
    destinationName: 'Harare CBD',
    corridorCharacter: 'High passenger demand, rapid turnaround, fierce competition',
    distanceKm: 4.5,
    baseFare: 1.0,
    minFare: 0.5,
    maxFare: 1.5,
    baseDemandPerHour: 76,
    trafficFactor: 1.28,
    competitionLevel: 0.78,
    rankFeePerDay: 14,
    activeInPrototype: true,
    assignedBayNumber: 1,
    rankStopWaypointIndex: 0,
    waypoints: [
      { x: 7.2, y: 7.95 }, // Bay 1 under Central Rank canopy
      { x: 14.16, y: 7.95 }, // Exit Rank East onto Julius Nyerere Way
      { x: 14.16, y: 14.16 }, // South to Simon Mazorodze Rd
      { x: 2.84, y: 14.16 }, // West along Mbare Market frontage
      { x: 2.84, y: 7.95 }, // North along Chinhoyi St back to Rank entrance
    ],
  },
  {
    id: 'glen-view-cbd',
    name: 'Glen View ↔ CBD',
    originName: 'Glen View',
    destinationName: 'Harare CBD',
    corridorCharacter: 'Strong residential commuter peak demand, steady fares',
    distanceKm: 11.5,
    baseFare: 1.5,
    minFare: 1.0,
    maxFare: 2.25,
    baseDemandPerHour: 62,
    trafficFactor: 1.18,
    competitionLevel: 0.55,
    rankFeePerDay: 12,
    activeInPrototype: true,
    assignedBayNumber: 2,
    rankStopWaypointIndex: 0,
    waypoints: [
      { x: 8.8, y: 7.95 }, // Bay 2 under Central Rank canopy
      { x: 13.84, y: 7.95 }, // Exit Rank East
      { x: 13.84, y: 3.16 }, // North along Julius Nyerere Way (left lane)
      { x: 3.16, y: 3.16 }, // West along Samora Machel Ave (left lane)
      { x: 3.16, y: 7.95 }, // South along Chinhoyi St into Rank
    ],
  },
  {
    id: 'avondale-cbd',
    name: 'Avondale ↔ CBD',
    originName: 'Avondale',
    destinationName: 'Harare CBD',
    corridorCharacter: 'Higher fare tolerance, rewards clean and comfortable kombis',
    distanceKm: 6.2,
    baseFare: 2.0,
    minFare: 1.25,
    maxFare: 3.0,
    baseDemandPerHour: 44,
    trafficFactor: 1.1,
    competitionLevel: 0.38,
    rankFeePerDay: 16,
    activeInPrototype: true,
    assignedBayNumber: 3,
    rankStopWaypointIndex: 0,
    waypoints: [
      { x: 10.4, y: 7.95 }, // Bay 3 under Central Rank canopy
      { x: 13.84, y: 7.95 }, // Exit Rank East
      { x: 13.84, y: 3.16 }, // North to Samora Machel Ave
      { x: 3.16, y: 3.16 }, // West along CBD northern avenue
      { x: 3.16, y: 13.84 }, // South along Chinhoyi St full corridor
      { x: 13.84, y: 13.84 }, // East along southern boulevard
      { x: 13.84, y: 3.16 }, // North loop back via Julius Nyerere
      { x: 3.16, y: 3.16 }, // West to Chinhoyi St
      { x: 3.16, y: 7.95 }, // Pull into Rank approach
    ],
  },
  {
    id: 'chitungwiza-cbd',
    name: 'Chitungwiza ↔ CBD',
    originName: 'Chitungwiza',
    destinationName: 'Harare CBD',
    corridorCharacter: 'Long-distance high-volume corridor, heavy fuel consumption',
    distanceKm: 24.0,
    baseFare: 2.5,
    minFare: 1.75,
    maxFare: 3.5,
    baseDemandPerHour: 84,
    trafficFactor: 1.35,
    competitionLevel: 0.68,
    rankFeePerDay: 18,
    activeInPrototype: false,
    assignedBayNumber: 1,
    rankStopWaypointIndex: 0,
    waypoints: [
      { x: 7.2, y: 7.95 },
      { x: 14.16, y: 7.95 },
      { x: 14.16, y: 14.16 },
      { x: 2.84, y: 14.16 },
      { x: 2.84, y: 7.95 },
    ],
  },
  {
    id: 'warren-park-cbd',
    name: 'Warren Park ↔ CBD',
    originName: 'Warren Park',
    destinationName: 'Harare CBD',
    corridorCharacter: 'Balanced western residential route with steady daily volume',
    distanceKm: 8.5,
    baseFare: 1.25,
    minFare: 0.75,
    maxFare: 1.75,
    baseDemandPerHour: 56,
    trafficFactor: 1.15,
    competitionLevel: 0.5,
    rankFeePerDay: 11,
    activeInPrototype: false,
    assignedBayNumber: 2,
    rankStopWaypointIndex: 0,
    waypoints: [
      { x: 8.8, y: 7.95 },
      { x: 13.84, y: 7.95 },
      { x: 13.84, y: 3.16 },
      { x: 3.16, y: 3.16 },
      { x: 3.16, y: 7.95 },
    ],
  },
];

export function getRouteById(id: string): RouteDefinition | undefined {
  return HARARE_ROUTES.find((route) => route.id === id);
}

/**
 * Computes total geometric loop length in grid tiles.
 */
export function computeRouteLoopLengthTiles(waypoints: readonly GridPoint[]): number {
  if (waypoints.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < waypoints.length; i += 1) {
    const a = waypoints[i];
    const b = waypoints[(i + 1) % waypoints.length];
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}
