import { describe, expect, it } from 'vitest';
import {
  calculateDailyRevenue,
  calculateFuelCost,
  calculateOperatingCosts,
  calculateTripRevenue,
  estimateRouteProfitability,
} from '../../src/game/economy/finance';
import { getRouteById } from '../../src/game/routes/harareRoutes';
import { getVehicleArchetype } from '../../src/game/vehicles/catalog';

describe('Economy & headless route profitability calculations', () => {
  it('calculates single-trip revenue R_trip = P * F', () => {
    expect(calculateTripRevenue(15, 1.0)).toBe(15);
    expect(calculateTripRevenue(18, 1.5)).toBe(27);
    expect(calculateTripRevenue(14, 2.0)).toBe(28);
  });

  it('calculates daily revenue using R = P * F * T', () => {
    expect(calculateDailyRevenue(16, 1.5, 10)).toBe(240);
    expect(calculateDailyRevenue(15, 1.0, 14)).toBe(210);
  });

  it('calculates fuel cost accurately from distance, consumption, and fuel price', () => {
    // 100 km * 0.14 L/km * $1.60/L = $22.40
    expect(calculateFuelCost(100, 0.14, 1.6)).toBe(22.4);
  });

  it('aggregates all daily operating costs cleanly', () => {
    const costs = calculateOperatingCosts({
      fuelCost: 34.5,
      driverWage: 30,
      conductorWage: 20,
      maintenanceCost: 18,
      rankFee: 14,
      licensingCost: 5,
      unexpectedRepairCost: 12.5,
    });
    expect(costs.totalOperatingCost).toBe(134);
  });

  it('runs full Harare route profitability calculation headlessly without any DOM or renderer', () => {
    const mbare = getRouteById('mbare-cbd')!;
    const chitungwiza = getRouteById('chitungwiza-cbd')!;
    const stdHiace = getVehicleArchetype('standard_hiace');

    const mbareEst = estimateRouteProfitability({
      route: mbare,
      vehicle: stdHiace,
      driverWage: 28,
      conductorWage: 20,
      companyReputation: 65,
    });

    const chiEst = estimateRouteProfitability({
      route: chitungwiza,
      vehicle: stdHiace,
      driverWage: 28,
      conductorWage: 20,
      companyReputation: 65,
    });

    expect(mbareEst.grossRevenue).toBeGreaterThan(0);
    expect(mbareEst.netProfit).toBeCloseTo(
      mbareEst.grossRevenue - mbareEst.costs.totalOperatingCost,
      2
    );
    // Strategic trade-off check: shorter Mbare route produces more daily trips than long Chitungwiza route
    expect(mbareEst.expectedTripsPerDay).toBeGreaterThan(chiEst.expectedTripsPerDay);
    // Longer Chitungwiza corridor burns more fuel per trip
    expect(chiEst.costs.fuelCost / chiEst.expectedTripsPerDay).toBeGreaterThan(
      mbareEst.costs.fuelCost / mbareEst.expectedTripsPerDay
    );
  });
});
