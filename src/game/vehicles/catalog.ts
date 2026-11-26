import { createEmptyManifest } from '../simulation/passengerSystem';
import type { GridPoint, HeadingDirection } from '../simulation/types';
import {
  computeEffectiveVehicleStats,
  DEFAULT_INSTALLED_COMPONENTS,
  type VehicleComponentSlot,
} from './components';
import type {
  FleetVehicle,
  VehicleArchetype,
  VehicleArchetypeId,
} from './types';

export const VEHICLE_CATALOG: Record<VehicleArchetypeId, VehicleArchetype> = {
  old_hiace: {
    id: 'old_hiace',
    displayName: 'Old HiAce (1998 H100)',
    subtitle: 'Starter Hustler Kombi',
    generationTag: 'H100 High-Roof',
    classRole: 'Entry Workhorse',
    minReputation: 0,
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
    modelAssetKey: 'hiaceOldH100',
  },
  standard_hiace: {
    id: 'standard_hiace',
    displayName: 'Standard HiAce (2007 H200)',
    subtitle: 'Harare Workhorse',
    generationTag: 'H200 Siyaya / Commuter',
    classRole: 'Corridor Backbone',
    minReputation: 48,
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
    modelAssetKey: 'hiaceStandardH200',
  },
  newer_hiace: {
    id: 'newer_hiace',
    displayName: 'Newer HiAce Quantum (2018)',
    subtitle: 'Executive Commuter',
    generationTag: 'H200 Facelift Executive',
    classRole: 'Executive Flagship',
    minReputation: 62,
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
    modelAssetKey: 'hiaceNewerQuantum',
  },
  nissan_caravan: {
    id: 'nissan_caravan',
    displayName: 'Nissan Caravan E25',
    subtitle: 'Agile Suburban Runner',
    generationTag: 'E25 Long Wheelbase',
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
    modelAssetKey: 'hiaceStandardH200',
  },
  coaster_bus: {
    id: 'coaster_bus',
    displayName: 'Coaster Commuter Bus',
    subtitle: 'High-Capacity Corridor King',
    generationTag: '30-Seater Bus',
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
    modelAssetKey: 'hiaceNewerQuantum',
  },
};

export function getVehicleArchetype(id: VehicleArchetypeId): VehicleArchetype {
  return VEHICLE_CATALOG[id];
}

export function getPurchasableArchetypes(): VehicleArchetype[] {
  return Object.values(VEHICLE_CATALOG).filter((v) => v.availableInKE01);
}

export function createDefaultOwnershipHistory(
  archetypeId: VehicleArchetypeId,
  purchasedOnDay: number = 1
) {
  const arch = getVehicleArchetype(archetypeId);
  return {
    purchasedOnDay,
    purchasePricePaid: arch?.purchasePrice ?? 4500,
    lifetimeRevenue: 0,
    lifetimeTrips: 0,
    lifetimePassengers: 0,
    maintenanceSpentLifetime: 0,
    upgradesSpentLifetime: 0,
  };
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

function makeComponents(
  overrides: Partial<Record<VehicleComponentSlot, string>>
): {
  installedComponents: Record<VehicleComponentSlot, string>;
  ownedComponentIds: string[];
} {
  const installed = { ...DEFAULT_INSTALLED_COMPONENTS, ...overrides };
  const owned = Array.from(
    new Set([...Object.values(DEFAULT_INSTALLED_COMPONENTS), ...Object.values(installed)])
  );
  return { installedComponents: installed, ownedComponentIds: owned };
}

export function syncVehicleDerivedStats(vehicle: FleetVehicle): void {
  const archetype = getVehicleArchetype(vehicle.archetypeId);
  const stats = computeEffectiveVehicleStats(archetype, vehicle.installedComponents);
  vehicle.capacity = stats.capacity;
  vehicle.speedTilesPerSimMin = stats.speedTilesPerSimMin;
  vehicle.reliability = stats.reliability;
  vehicle.comfort = stats.comfort;

  // Keep legacy customization mirrors synchronized with component slots
  const wheelId = vehicle.installedComponents.wheels;
  vehicle.customization.rimStyle =
    wheelId === 'wheel_premium_bitone'
      ? 'chrome'
      : wheelId === 'wheel_alloy_5spoke'
        ? 'alloy'
        : 'steel';

  const lightId = vehicle.installedComponents.headlights;
  vehicle.customization.headlightStyle =
    lightId === 'light_drl_xenon'
      ? 'xenon'
      : lightId === 'light_warm_led'
        ? 'warm_led'
        : 'halogen';

  vehicle.customization.hasRoofRack =
    vehicle.installedComponents.roof !== 'roof_clean';

  const soundId = vehicle.installedComponents.sound;
  vehicle.customization.soundSystemLevel =
    soundId === 'snd_hi_fi_system' ? 3 : soundId === 'snd_street_bass' ? 2 : 1;
}

export function createInitialFleet(): FleetVehicle[] {
  const oldArchetype = VEHICLE_CATALOG.old_hiace;
  const stdArchetype = VEHICLE_CATALOG.standard_hiace;
  const newArchetype = VEHICLE_CATALOG.newer_hiace;

  const k1Comps = makeComponents({
    roof: 'roof_rack_utility',
    windows: 'win_clear',
    wheels: 'wheel_steel',
    interior: 'int_vinyl_bench',
    sound: 'snd_street_bass',
  });

  const k2Comps = makeComponents({
    wheels: 'wheel_alloy_5spoke',
    headlights: 'light_warm_led',
    roof: 'roof_clean',
    interior: 'int_comfort_cloth',
    windows: 'win_commuter_tint',
    front_bumper: 'bumper_nudge_bar',
  });

  const k3Comps = makeComponents({
    wheels: 'wheel_premium_bitone',
    headlights: 'light_drl_xenon',
    roof: 'roof_clean',
    interior: 'int_executive_leather',
    windows: 'win_commuter_tint',
    sound: 'snd_hi_fi_system',
  });

  const fleet: FleetVehicle[] = [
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
      ...k1Comps,
      position: { x: 14.34, y: 11.2 },
      heading: 'SW',
      headingAngleRad: Math.PI / 2,
      routeDirection: 'outbound',
      awaitingDispatch: false,
      currentRoadName: 'Julius Nyerere Way',
      waypointIndex: 2,
      segmentProgress: 0.35,
      dwellTimerSimMinutes: 0,
      tripsCompletedToday: 2,
      revenueToday: 28,
      passengersToday: 28,
      manifest: createEmptyManifest(),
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
        primaryColor: '#5DA62A',
        stripeColor: '#E8A824',
        accentColor: '#172840',
        rimStyle: 'alloy',
        headlightStyle: 'warm_led',
        hasRoofRack: false,
        destinationBoardText: 'GLEN VIEW ↔ CBD',
        soundSystemLevel: 2,
      },
      ...k2Comps,
      position: { x: 8.8, y: 8.2 },
      heading: 'SE',
      headingAngleRad: 0,
      routeDirection: 'outbound',
      awaitingDispatch: false,
      currentRoadName: 'Central Rank Apron',
      waypointIndex: 0,
      segmentProgress: 0,
      dwellTimerSimMinutes: 14,
      tripsCompletedToday: 1,
      revenueToday: 24,
      passengersToday: 16,
      manifest: createEmptyManifest(),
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
        primaryColor: '#D7DFE8',
        stripeColor: '#1F3B63',
        accentColor: '#D98A2B',
        rimStyle: 'chrome',
        headlightStyle: 'xenon',
        hasRoofRack: false,
        destinationBoardText: 'AVONDALE ↔ CBD',
        soundSystemLevel: 3,
      },
      ...k3Comps,
      position: { x: 14.66, y: 5.5 },
      heading: 'NE',
      headingAngleRad: -Math.PI / 2,
      routeDirection: 'outbound',
      awaitingDispatch: false,
      currentRoadName: 'Julius Nyerere Way',
      waypointIndex: 3,
      segmentProgress: 0.35,
      dwellTimerSimMinutes: 0,
      tripsCompletedToday: 1,
      revenueToday: 30,
      passengersToday: 15,
      manifest: createEmptyManifest(),
    },
  ];

  for (const v of fleet) {
    syncVehicleDerivedStats(v);
  }
  return fleet;
}

/**
 * KE-BETA1 Fresh-Device From-Zero Starter Fleet:
 * ONE well-worn 1998 Toyota HiAce H100 ("First Light", Uncle Tendai's kombi),
 * parked at Harare Central Rank Bay 1 on Mbare ↔ CBD with 0 trips and 0 onboard pax.
 */
export function createFreshBetaStarterFleet(initialCondition = 72): FleetVehicle[] {
  const oldArchetype = VEHICLE_CATALOG.old_hiace;
  const k1Comps = makeComponents({
    roof: 'roof_rack_utility',
    windows: 'win_clear',
    wheels: 'wheel_steel',
    interior: 'int_vinyl_bench',
    sound: 'snd_street_bass',
  });

  const starter: FleetVehicle = {
    id: 'kombi-1',
    archetypeId: 'old_hiace',
    name: 'First Light',
    registrationPlate: 'AEK 4821',
    capacity: oldArchetype.passengerCapacity,
    passengersOnBoard: 0,
    condition: Math.max(58, Math.min(84, Math.round(initialCondition))),
    maxCondition: oldArchetype.maxCondition,
    fuelLevelLitres: 38,
    fuelCapacityLitres: oldArchetype.fuelCapacityLitres,
    reliability: oldArchetype.reliability,
    speedTilesPerSimMin: oldArchetype.speedTilesPerSimMin,
    comfort: oldArchetype.comfort,
    odometerKm: 184600,
    assignedRouteId: 'mbare-cbd',
    assignedBayNumber: 1,
    driverId: 'emp-drv-1',
    conductorId: 'emp-cnd-1',
    status: 'boarding',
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
    ...k1Comps,
    position: { x: 7.2, y: 8.2 },
    heading: 'SE',
    headingAngleRad: 0,
    routeDirection: 'outbound',
    awaitingDispatch: false,
    currentRoadName: 'Central Rank Apron',
    waypointIndex: 0,
    segmentProgress: 0,
    dwellTimerSimMinutes: 6,
    tripsCompletedToday: 0,
    revenueToday: 0,
    passengersToday: 0,
    manifest: createEmptyManifest(),
    ownership: createDefaultOwnershipHistory('old_hiace', 1),
  };

  syncVehicleDerivedStats(starter);
  return [starter];
}
