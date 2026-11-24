import type { RouteDefinition } from '../routes/harareRoutes';
import type { VehicleArchetype } from '../vehicles/types';

export const DEFAULT_FUEL_PRICE_PER_LITRE = 1.62;

export interface OperatingCostBreakdown {
  fuelCost: number;
  driverWage: number;
  conductorWage: number;
  maintenanceCost: number;
  rankFee: number;
  licensingCost: number;
  unexpectedRepairCost: number;
  totalOperatingCost: number;
}

export interface RouteProfitabilityEstimate {
  routeId: string;
  expectedTripsPerDay: number;
  expectedPassengersPerTrip: number;
  farePerPassenger: number;
  grossRevenue: number;
  costs: OperatingCostBreakdown;
  netProfit: number;
  profitMargin: number;
}

/**
 * Basic single-trip revenue: R_trip = P * F
 */
export function calculateTripRevenue(
  passengers: number,
  farePerPassenger: number
): number {
  const safeP = Math.max(0, passengers);
  const safeF = Math.max(0, farePerPassenger);
  return roundCurrency(safeP * safeF);
}

/**
 * Canonical daily revenue formula from GDD: R = P * F * T
 */
export function calculateDailyRevenue(
  passengersPerTrip: number,
  farePerPassenger: number,
  completedTrips: number
): number {
  const safeP = Math.max(0, passengersPerTrip);
  const safeF = Math.max(0, farePerPassenger);
  const safeT = Math.max(0, completedTrips);
  return roundCurrency(safeP * safeF * safeT);
}

/**
 * Computes fuel cost for a given distance in kilometres.
 */
export function calculateFuelCost(
  distanceKm: number,
  fuelConsumptionLPerKm: number,
  fuelPricePerLitre: number = DEFAULT_FUEL_PRICE_PER_LITRE
): number {
  const litres = Math.max(0, distanceKm) * Math.max(0, fuelConsumptionLPerKm);
  return roundCurrency(litres * Math.max(0, fuelPricePerLitre));
}

export function calculateOperatingCosts(params: {
  fuelCost: number;
  driverWage: number;
  conductorWage: number;
  maintenanceCost: number;
  rankFee: number;
  licensingCost?: number;
  unexpectedRepairCost?: number;
}): OperatingCostBreakdown {
  const fuelCost = roundCurrency(Math.max(0, params.fuelCost));
  const driverWage = roundCurrency(Math.max(0, params.driverWage));
  const conductorWage = roundCurrency(Math.max(0, params.conductorWage));
  const maintenanceCost = roundCurrency(Math.max(0, params.maintenanceCost));
  const rankFee = roundCurrency(Math.max(0, params.rankFee));
  const licensingCost = roundCurrency(Math.max(0, params.licensingCost ?? 0));
  const unexpectedRepairCost = roundCurrency(
    Math.max(0, params.unexpectedRepairCost ?? 0)
  );

  const totalOperatingCost = roundCurrency(
    fuelCost +
      driverWage +
      conductorWage +
      maintenanceCost +
      rankFee +
      licensingCost +
      unexpectedRepairCost
  );

  return {
    fuelCost,
    driverWage,
    conductorWage,
    maintenanceCost,
    rankFee,
    licensingCost,
    unexpectedRepairCost,
    totalOperatingCost,
  };
}

/**
 * Pure headless route profitability calculation.
 * Executes completely independently of rendering or browser APIs.
 */
export function estimateRouteProfitability(params: {
  route: RouteDefinition;
  vehicle: VehicleArchetype;
  farePerPassenger?: number;
  driverWage: number;
  conductorWage: number;
  fuelPricePerLitre?: number;
  operatingHoursPerDay?: number;
  companyReputation?: number; // 0..100
}): RouteProfitabilityEstimate {
  const {
    route,
    vehicle,
    driverWage,
    conductorWage,
    fuelPricePerLitre = DEFAULT_FUEL_PRICE_PER_LITRE,
    operatingHoursPerDay = 14,
    companyReputation = 55,
  } = params;

  const fare = params.farePerPassenger ?? route.baseFare;

  // Estimate round-trip time in minutes including boarding and traffic congestion
  const avgSpeedKmPerHour = 28 / route.trafficFactor;
  const oneWayTravelMinutes = (route.distanceKm / avgSpeedKmPerHour) * 60;
  const boardingTurnaroundMinutes = 12;
  const tripDurationMinutes = oneWayTravelMinutes + boardingTurnaroundMinutes;

  const expectedTripsPerDay = Math.max(
    1,
    Math.floor((operatingHoursPerDay * 60) / tripDurationMinutes)
  );

  // Demand capture factor from fare elasticity, competition, reputation, and comfort
  const fareRatio = fare / Math.max(0.25, route.baseFare);
  const priceElasticity = Math.max(0.25, Math.min(1.25, 1.35 - 0.35 * fareRatio));
  const competitionShare = 1 - route.competitionLevel * 0.42;
  const qualityBonus = 0.85 + (companyReputation / 100) * 0.2 + vehicle.comfort * 0.1;

  const demandPerTrip =
    (route.baseDemandPerHour * (tripDurationMinutes / 60)) *
    priceElasticity *
    competitionShare *
    qualityBonus;

  const expectedPassengersPerTrip = Math.max(
    1,
    Math.min(vehicle.passengerCapacity, Math.round(demandPerTrip))
  );

  const grossRevenue = calculateDailyRevenue(
    expectedPassengersPerTrip,
    fare,
    expectedTripsPerDay
  );

  const totalDistanceKm = route.distanceKm * expectedTripsPerDay;
  const fuelCost = calculateFuelCost(
    totalDistanceKm,
    vehicle.fuelConsumptionLPerKm,
    fuelPricePerLitre
  );

  const costs = calculateOperatingCosts({
    fuelCost,
    driverWage,
    conductorWage,
    maintenanceCost: vehicle.maintenanceCostPerDay,
    rankFee: route.rankFeePerDay,
    licensingCost: 5,
    unexpectedRepairCost: 0,
  });

  const netProfit = roundCurrency(grossRevenue - costs.totalOperatingCost);
  const profitMargin =
    grossRevenue > 0 ? Number((netProfit / grossRevenue).toFixed(4)) : 0;

  return {
    routeId: route.id,
    expectedTripsPerDay,
    expectedPassengersPerTrip,
    farePerPassenger: fare,
    grossRevenue,
    costs,
    netProfit,
    profitMargin,
  };
}

export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}
