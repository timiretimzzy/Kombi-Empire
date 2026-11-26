import { roundCurrency } from '../economy/finance';
import { getRouteById, resolveRouteDirectionalPath } from '../routes/harareRoutes';
import { createEmptyManifest } from '../simulation/passengerSystem';
import { computeOffscreenLegDistanceKm } from '../world/metropolitanHarare';
import {
  createDefaultOwnershipHistory,
  getVehicleArchetype,
  syncVehicleDerivedStats,
} from './catalog';
import {
  DEFAULT_INSTALLED_COMPONENTS,
  getComponentById,
  getComponentTotalCost,
  isComponentCompatible,
  PAINT_LIVERY_PRESETS,
} from './components';
import type { FleetVehicle, VehicleArchetypeId } from './types';

export type GarageActionResult<T = unknown> =
  | { ok: true; cost: number; message: string; data?: T }
  | { ok: false; error: string };

const ZIM_PLATE_PREFIXES = ['AEK', 'AFG', 'AGP', 'AHR', 'AJE', 'AKM'];

export function computeVehicleResaleValue(vehicle: FleetVehicle): number {
  const archetype = getVehicleArchetype(vehicle.archetypeId);
  const condFactor = 0.42 + (vehicle.condition / Math.max(1, vehicle.maxCondition)) * 0.36;
  let upgradeValue = 0;
  for (const compId of vehicle.ownedComponentIds) {
    const def = getComponentById(compId);
    if (def && def.acquisitionCost > 0) {
      upgradeValue += def.acquisitionCost * 0.45;
    }
  }
  return roundCurrency(archetype.purchasePrice * condFactor + upgradeValue);
}

export function computeRepairCost(
  vehicle: FleetVehicle,
  hasMaintenanceWorkshop: boolean
): number {
  const missing = Math.max(0, vehicle.maxCondition - vehicle.condition);
  if (missing <= 0.1) return 0;
  const basePerPoint = 4.5;
  const discount = hasMaintenanceWorkshop ? 0.75 : 1.0;
  return roundCurrency(missing * basePerPoint * discount);
}

export function computeRefuelCost(
  vehicle: FleetVehicle,
  fuelPricePerLitre: number
): number {
  const missingLitres = Math.max(0, vehicle.fuelCapacityLitres - vehicle.fuelLevelLitres);
  if (missingLitres <= 0.5) return 0;
  return roundCurrency(missingLitres * fuelPricePerLitre);
}

export function purchaseNewVehicle(params: {
  archetypeId: VehicleArchetypeId;
  customName?: string;
  routeId: string;
  availableCash: number;
  existingFleet: FleetVehicle[];
  companyReputation?: number;
  currentDay?: number;
}): GarageActionResult<FleetVehicle> {
  const {
    archetypeId,
    routeId,
    availableCash,
    existingFleet,
    companyReputation = 100,
    currentDay = 1,
  } = params;
  const archetype = getVehicleArchetype(archetypeId);
  if (!archetype.availableInKE01) {
    return { ok: false, error: `${archetype.displayName} is not yet available in KE-01.` };
  }
  const minRep = archetype.minReputation ?? 0;
  if (companyReputation < minRep) {
    return {
      ok: false,
      error: `${archetype.displayName} requires Reputation ${minRep}+ at Harare Dealership (current: ${Math.round(companyReputation)}).`,
    };
  }
  if (availableCash < archetype.purchasePrice) {
    return {
      ok: false,
      error: `Insufficient funds: need $${archetype.purchasePrice.toFixed(2)}, have $${availableCash.toFixed(2)}.`,
    };
  }

  const route = getRouteById(routeId) ?? getRouteById('mbare-cbd')!;
  const nextNum = existingFleet.length + 1;
  const platePrefix = ZIM_PLATE_PREFIXES[nextNum % ZIM_PLATE_PREFIXES.length];
  const plateNum = 1040 + nextNum * 317;
  const id = `kombi-${Date.now().toString(36)}-${nextNum}`;

  const installed = { ...DEFAULT_INSTALLED_COMPONENTS };
  const owned = Array.from(new Set(Object.values(installed)));

  const outbound = resolveRouteDirectionalPath(route, 'outbound');
  const startWp = outbound.polyline[0] ?? route.waypoints[0] ?? { x: 7.2, y: 8.2 };

  const vehicle: FleetVehicle = {
    id,
    archetypeId,
    name: params.customName?.trim() || `${route.destinationName.split(' ')[0]} Runner #${nextNum}`,
    registrationPlate: `${platePrefix} ${plateNum}`,
    capacity: archetype.passengerCapacity,
    passengersOnBoard: 0,
    condition: archetype.maxCondition,
    maxCondition: archetype.maxCondition,
    fuelLevelLitres: archetype.fuelCapacityLitres,
    fuelCapacityLitres: archetype.fuelCapacityLitres,
    reliability: archetype.reliability,
    speedTilesPerSimMin: archetype.speedTilesPerSimMin,
    comfort: archetype.comfort,
    odometerKm: archetypeId === 'old_hiace' ? 132000 : archetypeId === 'standard_hiace' ? 54000 : 8500,
    assignedRouteId: route.id,
    assignedBayNumber: route.assignedBayNumber,
    driverId: null,
    conductorId: null,
    status: 'boarding',
    customization: {
      primaryColor:
        archetypeId === 'newer_hiace'
          ? '#D7DFE8'
          : archetypeId === 'standard_hiace'
            ? '#F7F3EA'
            : '#F5EFE0',
      stripeColor: '#D98A2B',
      accentColor: '#2D6A4F',
      rimStyle: 'steel',
      headlightStyle: 'halogen',
      hasRoofRack: false,
      destinationBoardText: route.name.toUpperCase(),
      soundSystemLevel: 1,
    },
    installedComponents: installed,
    ownedComponentIds: owned,
    position: { ...startWp },
    heading: 'SE',
    headingAngleRad: 0,
    routeDirection: 'outbound',
    awaitingDispatch: false,
    currentRoadName: outbound.edges[0]?.roadName ?? 'Central Rank Apron',
    waypointIndex: 0,
    segmentProgress: 0,
    dwellTimerSimMinutes: 10,
    tripsCompletedToday: 0,
    revenueToday: 0,
    passengersToday: 0,
    manifest: createEmptyManifest(),
    metropolitan: {
      simTier: 'local_3d',
      offscreenLegDistanceKm: computeOffscreenLegDistanceKm(route.distanceKm),
      offscreenProgressKm: 0,
      etaSimMinutes: 0,
      currentDistrictId: 'cbd',
      currentLocationLabel: 'Harare CBD Central Rank',
      corridorProgress01: 0,
    },
    ownership: createDefaultOwnershipHistory(archetypeId, currentDay),
  };

  syncVehicleDerivedStats(vehicle);

  return {
    ok: true,
    cost: archetype.purchasePrice,
    message: `Purchased ${archetype.displayName} (${vehicle.registrationPlate}) for $${archetype.purchasePrice.toFixed(0)}.`,
    data: vehicle,
  };
}

export function installOrBuyComponent(params: {
  vehicle: FleetVehicle;
  componentId: string;
  availableCash: number;
  companyReputation: number;
}): GarageActionResult<{ alreadyOwned: boolean }> {
  const { vehicle, componentId, availableCash, companyReputation } = params;
  const def = getComponentById(componentId);
  if (!def) {
    return { ok: false, error: `Unknown vehicle component: ${componentId}` };
  }

  if (!isComponentCompatible(componentId, vehicle.archetypeId)) {
    return {
      ok: false,
      error: `${def.displayName} is incompatible with ${getVehicleArchetype(vehicle.archetypeId).displayName}.`,
    };
  }

  if (vehicle.installedComponents[def.slot] === componentId) {
    return { ok: false, error: `${def.displayName} is already installed on ${vehicle.name}.` };
  }

  const alreadyOwned = vehicle.ownedComponentIds.includes(componentId);
  if (!alreadyOwned && companyReputation < def.minReputation) {
    return {
      ok: false,
      error: `Requires Company Reputation ${def.minReputation} (current: ${Math.floor(companyReputation)}).`,
    };
  }

  const cost = alreadyOwned ? 0 : getComponentTotalCost(def);
  if (availableCash < cost) {
    return {
      ok: false,
      error: `Insufficient funds: need $${cost.toFixed(2)}, have $${availableCash.toFixed(2)}.`,
    };
  }

  vehicle.installedComponents[def.slot] = componentId;
  if (!alreadyOwned) {
    vehicle.ownedComponentIds.push(componentId);
  }
  syncVehicleDerivedStats(vehicle);

  return {
    ok: true,
    cost,
    message: alreadyOwned
      ? `Equipped ${def.displayName} on ${vehicle.name}.`
      : `Installed ${def.displayName} on ${vehicle.name} (-$${cost.toFixed(0)}).`,
    data: { alreadyOwned },
  };
}

export function applyVehicleLivery(params: {
  vehicle: FleetVehicle;
  primaryColor: string;
  stripeColor: string;
  accentColor: string;
  presetId?: string;
  availableCash: number;
}): GarageActionResult {
  const { vehicle, primaryColor, stripeColor, accentColor, presetId, availableCash } = params;
  const preset = presetId
    ? PAINT_LIVERY_PRESETS.find((p) => p.id === presetId)
    : undefined;
  const cost = preset ? preset.cost : 120;

  if (
    vehicle.customization.primaryColor.toLowerCase() === primaryColor.toLowerCase() &&
    vehicle.customization.stripeColor.toLowerCase() === stripeColor.toLowerCase() &&
    vehicle.customization.accentColor.toLowerCase() === accentColor.toLowerCase()
  ) {
    return { ok: false, error: `${vehicle.name} already wears this paint scheme.` };
  }

  if (availableCash < cost) {
    return {
      ok: false,
      error: `Insufficient funds for respray: need $${cost}, have $${availableCash.toFixed(2)}.`,
    };
  }

  vehicle.customization.primaryColor = primaryColor;
  vehicle.customization.stripeColor = stripeColor;
  vehicle.customization.accentColor = accentColor;

  return {
    ok: true,
    cost,
    message: `Applied ${preset?.name ?? 'Custom Paint'} livery to ${vehicle.name} (-$${cost}).`,
  };
}
