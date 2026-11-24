import type { GridPoint, HeadingDirection } from '../simulation/types';
import type {
  FleetVehicle,
  VehicleArchetype,
  VehicleArchetypeId,
} from './types';

export const VEHICLE_CATALOG: Record<VehicleArchetypeId, VehicleArchetype> = {
  old_hiace: {
    id: 'old_hiace',
    displayName: 'Old HiAce (1998)',
    subtitle: 'Starter Hustler Kombi',
    availableInKE01: true,
    purchasePrice: 4500,
    passengerCapacity: 15,
    fuelConsumptionLPerKm: 0.16,
    fuelCapacityLitres: 65,
    maxCondition: 85,
    maintenanceCostPerDay: 22,
    reliability: 0.68,
    speedTilesPerSimMin: 0.27,
    comfort: 0.45,
  },
  standard_hiace: {
    id: 'standard_hiace',
    displayName: 'Standard HiAce (2007)',
    subtitle: 'Harare Workhorse',
    availableInKE01: true,
    purchasePrice: 8200,
    passengerCapacity: 18,
    fuelConsumptionLPerKm: 0.135,
    fuelCapacityLitres: 70,
    maxCondition: 95,
    maintenanceCostPerDay: 18,
    reliability: 0.84,
    speedTilesPerSimMin: 0.31,
    comfort: 0.68,
  },
  newer_hiace: {
    id: 'newer_hiace',
    displayName: 'Newer HiAce Quantum',
    subtitle: 'Executive Commuter',
    availableInKE01: true,
    purchasePrice: 14500,
    passengerCapacity: 18,
    fuelConsumptionLPerKm: 0.12,
    fuelCapacityLitres: 75,
    maxCondition: 100,
    maintenanceCostPerDay: 15,
    reliability: 0.93,
    speedTilesPerSimMin: 0.34,
    comfort: 0.88,
  },
  nissan_caravan: {
    id: 'nissan_caravan',
    displayName: 'Nissan Caravan E25',
    subtitle: 'Agile Suburban Runner',
    availableInKE01: false,
    purchasePrice: 9400,
    passengerCapacity: 16,
    fuelConsumptionLPerKm: 0.125,
    fuelCapacityLitres: 65,
    maxCondition: 95,
    maintenanceCostPerDay: 16,
    reliability: 0.86,
    speedTilesPerSimMin: 0.33,
    comfort: 0.72,
  },
  coaster_bus: {
    id: 'coaster_bus',
    displayName: 'Coaster Commuter Bus',
    subtitle: 'High-Capacity Corridor King',
    availableInKE01: false,
    purchasePrice: 32000,
    passengerCapacity: 30,
    fuelConsumptionLPerKm: 0.22,
    fuelCapacityLitres: 110,
    maxCondition: 100,
    maintenanceCostPerDay: 36,
    reliability: 0.9,
    speedTilesPerSimMin: 0.25,
    comfort: 0.85,
  },
};

export function getVehicleArchetype(id: VehicleArchetypeId): VehicleArchetype {
  return VEHICLE_CATALOG[id];
}

/**
 * Maps a grid-space velocity vector (dx, dy) to one of the four isometric road directions.
 */
export function vectorToHeading(dx: number, dy: number): HeadingDirection {
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'SE' : 'NW';
  }
  return dy >= 0 ? 'SW' : 'NE';
}

export interface MovementStepResult {
  position: GridPoint;
  heading: HeadingDirection;
  headingAngleRad: number;
  waypointIndex: number;
  segmentProgress: number;
  distanceTilesMoved: number;
  reachedRankStop: boolean;
  completedLoop: boolean;
}

/**
 * Pure, deterministic waypoint traversal for a kombi moving along a closed road loop.
 * Decoupled from Canvas/rendering so it can be unit tested directly.
 */
export function advanceAlongRouteLoop(
  waypoints: readonly GridPoint[],
  currentWaypointIndex: number,
  currentSegmentProgress: number,
  distanceTilesToMove: number,
  rankStopWaypointIndex: number
): MovementStepResult {
  if (waypoints.length < 2) {
    const fallback = waypoints[0] ?? { x: 0, y: 0 };
    return {
      position: { ...fallback },
      heading: 'SE',
      headingAngleRad: 0,
      waypointIndex: 0,
      segmentProgress: 0,
      distanceTilesMoved: 0,
      reachedRankStop: false,
      completedLoop: false,
    };
  }

  let idx = currentWaypointIndex % waypoints.length;
  let progress = Math.max(0, Math.min(1, currentSegmentProgress));
  let remaining = Math.max(0, distanceTilesToMove);
  let moved = 0;
  let reachedRankStop = false;
  let completedLoop = false;

  let guard = 0;
  while (remaining > 1e-6 && guard < 64) {
    guard += 1;
    const from = waypoints[idx];
    const nextIdx = (idx + 1) % waypoints.length;
    const to = waypoints[nextIdx];
    const segDx = to.x - from.x;
    const segDy = to.y - from.y;
    const segLen = Math.hypot(segDx, segDy);

    if (segLen < 1e-6) {
      idx = nextIdx;
      progress = 0;
      continue;
    }

    const distLeftInSeg = (1 - progress) * segLen;
    if (remaining >= distLeftInSeg) {
      remaining -= distLeftInSeg;
      moved += distLeftInSeg;
      idx = nextIdx;
      progress = 0;

      if (idx === 0) {
        completedLoop = true;
      }
      if (idx === rankStopWaypointIndex) {
        reachedRankStop = true;
        break;
      }
    } else {
      progress += remaining / segLen;
      moved += remaining;
      remaining = 0;
    }
  }

  const from = waypoints[idx];
  const to = waypoints[(idx + 1) % waypoints.length];
  const dx = to.x - from.x;
  const dy = to.y - from.y;

  const position: GridPoint = {
    x: from.x + dx * progress,
    y: from.y + dy * progress,
  };

  return {
    position,
    heading: vectorToHeading(dx, dy),
    headingAngleRad: Math.atan2(dy, dx),
    waypointIndex: idx,
    segmentProgress: progress,
    distanceTilesMoved: moved,
    reachedRankStop,
    completedLoop,
  };
}

export function createInitialFleet(): FleetVehicle[] {
  const oldArchetype = VEHICLE_CATALOG.old_hiace;
  const stdArchetype = VEHICLE_CATALOG.standard_hiace;
  const newArchetype = VEHICLE_CATALOG.newer_hiace;

  return [
    {
      id: 'kombi-1',
      archetypeId: 'old_hiace',
      name: 'Mbare Express',
      registrationPlate: 'AEK 4821',
      capacity: oldArchetype.passengerCapacity,
      passengersOnBoard: 12,
      condition: 74,
      maxCondition: oldArchetype.maxCondition,
      fuelLevelLitres: 52,
      fuelCapacityLitres: oldArchetype.fuelCapacityLitres,
      reliability: oldArchetype.reliability,
      speedTilesPerSimMin: oldArchetype.speedTilesPerSimMin,
      comfort: oldArchetype.comfort,
      odometerKm: 148200,
      assignedRouteId: 'mbare-cbd',
      assignedBayNumber: 1,
      driverId: 'emp-drv-1',
      conductorId: 'emp-cnd-1',
      status: 'in_transit',
      customization: {
        primaryColor: '#F5EFE0',
        stripeColor: '#D98A2B',
        accentColor: '#2D6A4F',
        rimStyle: 'steel',
        headlightStyle: 'halogen',
        hasRoofRack: true,
        destinationBoardText: 'MBARE ↔ CBD',
        soundSystemLevel: 2,
      },
      position: { x: 4, y: 12.2 },
      heading: 'NW',
      headingAngleRad: -Math.PI / 2,
      waypointIndex: 2,
      segmentProgress: 0.25,
      dwellTimerSimMinutes: 0,
      tripsCompletedToday: 2,
      revenueToday: 28,
      passengersToday: 28,
    },
    {
      id: 'kombi-2',
      archetypeId: 'standard_hiace',
      name: 'Glen View Flyer',
      registrationPlate: 'AFG 7104',
      capacity: stdArchetype.passengerCapacity,
      passengersOnBoard: 8,
      condition: 89,
      maxCondition: stdArchetype.maxCondition,
      fuelLevelLitres: 61,
      fuelCapacityLitres: stdArchetype.fuelCapacityLitres,
      reliability: stdArchetype.reliability,
      speedTilesPerSimMin: stdArchetype.speedTilesPerSimMin,
      comfort: stdArchetype.comfort,
      odometerKm: 64300,
      assignedRouteId: 'glen-view-cbd',
      assignedBayNumber: 2,
      driverId: 'emp-drv-2',
      conductorId: 'emp-cnd-2',
      status: 'boarding',
      customization: {
        primaryColor: '#F9F5EB',
        stripeColor: '#B84A32',
        accentColor: '#132036',
        rimStyle: 'alloy',
        headlightStyle: 'warm_led',
        hasRoofRack: true,
        destinationBoardText: 'GLEN VIEW ↔ CBD',
        soundSystemLevel: 2,
      },
      position: { x: 8.5, y: 7.4 },
      heading: 'SE',
      headingAngleRad: 0,
      waypointIndex: 0,
      segmentProgress: 0,
      dwellTimerSimMinutes: 14,
      tripsCompletedToday: 1,
      revenueToday: 24,
      passengersToday: 16,
    },
    {
      id: 'kombi-3',
      archetypeId: 'newer_hiace',
      name: 'Avondale Star',
      registrationPlate: 'AGP 2290',
      capacity: newArchetype.passengerCapacity,
      passengersOnBoard: 15,
      condition: 96,
      maxCondition: newArchetype.maxCondition,
      fuelLevelLitres: 68,
      fuelCapacityLitres: newArchetype.fuelCapacityLitres,
      reliability: newArchetype.reliability,
      speedTilesPerSimMin: newArchetype.speedTilesPerSimMin,
      comfort: newArchetype.comfort,
      odometerKm: 21450,
      assignedRouteId: 'avondale-cbd',
      assignedBayNumber: 3,
      driverId: 'emp-drv-3',
      conductorId: 'emp-cnd-3',
      status: 'in_transit',
      customization: {
        primaryColor: '#EEF2F6',
        stripeColor: '#2D6A4F',
        accentColor: '#D98A2B',
        rimStyle: 'chrome',
        headlightStyle: 'xenon',
        hasRoofRack: false,
        destinationBoardText: 'AVONDALE ↔ CBD',
        soundSystemLevel: 3,
      },
      position: { x: 13.4, y: 5.5 },
      heading: 'SW',
      headingAngleRad: Math.PI / 2,
      waypointIndex: 4,
      segmentProgress: 0.45,
      dwellTimerSimMinutes: 0,
      tripsCompletedToday: 1,
      revenueToday: 30,
      passengersToday: 15,
    },
  ];
}
