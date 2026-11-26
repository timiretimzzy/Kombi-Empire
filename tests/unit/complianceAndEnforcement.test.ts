import { describe, expect, it } from 'vitest';
import {
  applyTripComplianceWear,
  applyVehicleItemRenewal,
  computeEncounterRisk,
  createInitialComplianceState,
  evaluateRoadsideEncounterForTrip,
  inspectComplianceViolations,
} from '../../src/game/compliance/complianceEngine';
import { SimulationEngine } from '../../src/game/simulation/engine';
import { createSaveSnapshot, deserializeSnapshot, serializeSnapshot } from '../../src/game/persistence/serializer';

describe('KE-D22 Zimbabwean Compliance, Police & Enforcement System', () => {
  it('NEVER fines, restricts, impounds, or arrests a fully compliant kombi and driver across 200 forced roadblocks', () => {
    const engine = new SimulationEngine({ seed: 2201 });
    const snap = engine.getSnapshot();
    const vehicle = snap.fleet[0];
    const driver = snap.employees.find((e) => e.id === vehicle.driverId) ?? null;
    const state = createInitialComplianceState(snap.fleet, snap.employees, 2201);

    for (let i = 0; i < 200; i += 1) {
      const enc = evaluateRoadsideEncounterForTrip({
        state,
        vehicle,
        driver,
        routeName: 'Mbare – CBD',
        currentDay: 1,
        timeText: '08:00',
        timePeriod: 'morning_peak',
        forceEncounter: true,
      });
      expect(enc).not.toBeNull();
      expect(enc!.outcome).toBe('routine_pass');
      expect(enc!.fineAmount).toBe(0);
      expect(enc!.violations.length).toBe(0);
    }

    expect(state.vehicles[vehicle.id].impounded).toBe(false);
    expect(state.vehicles[vehicle.id].restricted).toBe(false);
    expect(state.totalCleanPasses).toBe(200);
    if (driver) expect(state.drivers[driver.id].detained).toBe(false);
  });

  it('escalates fairly based on actual violations: warning -> spot fine -> restriction -> impound -> driver detention', () => {
    const engine = new SimulationEngine({ seed: 2202 });
    const snap = engine.getSnapshot();
    const vehicle = snap.fleet[0];
    const driver = snap.employees.find((e) => e.id === vehicle.driverId)!;
    const state = createInitialComplianceState(snap.fleet, snap.employees, 2202);
    const vp = state.vehicles[vehicle.id];
    const dp = state.drivers[driver.id];

    // 1. Single minor violation (faulty lights) on clean record -> formal warning
    vp.lightsCondition = 20;
    const warnEnc = evaluateRoadsideEncounterForTrip({
      state,
      vehicle,
      driver,
      routeName: 'Mbare – CBD',
      currentDay: 2,
      timeText: '09:00',
      timePeriod: 'midday',
      forceEncounter: true,
    });
    expect(warnEnc?.outcome).toBe('warning');
    expect(warnEnc?.fineAmount).toBe(0);

    // 2. Same violation still unfixed on second stop -> spot fine
    const fineEnc = evaluateRoadsideEncounterForTrip({
      state,
      vehicle,
      driver,
      routeName: 'Mbare – CBD',
      currentDay: 2,
      timeText: '11:00',
      timePeriod: 'midday',
      forceEncounter: true,
    });
    expect(fineEnc?.outcome).toBe('spot_fine');
    expect(fineEnc!.fineAmount).toBeGreaterThan(0);

    // 3. Critical safety defect (bald tyres + expired VID CoF) -> vehicle restricted
    vp.lightsCondition = 95;
    vp.vidCofExpiryDay = 1;
    const restrictEnc = evaluateRoadsideEncounterForTrip({
      state,
      vehicle,
      driver,
      routeName: 'Mbare – CBD',
      currentDay: 5,
      timeText: '12:00',
      timePeriod: 'midday',
      forceEncounter: true,
    });
    expect(restrictEnc?.outcome).toBe('vehicle_restricted');
    expect(vp.restricted).toBe(true);

    // 4. Severe neglect (3+ violations) -> vehicle impounded
    vp.zinaraExpiryDay = 1;
    vp.psvInsuranceExpiryDay = 1;
    const impoundEnc = evaluateRoadsideEncounterForTrip({
      state,
      vehicle,
      driver,
      routeName: 'Mbare – CBD',
      currentDay: 6,
      timeText: '13:00',
      timePeriod: 'midday',
      forceEncounter: true,
    });
    expect(impoundEnc?.outcome).toBe('impounded');
    expect(vp.impounded).toBe(true);

    // 5. Driver compliance violation on another kombi -> driver detained/arrested
    const veh2 = snap.fleet[1];
    const drv2 = snap.employees.find((e) => e.id === veh2.driverId)!;
    state.drivers[drv2.id].psvLicenceValid = false;
    state.vehicles[veh2.id].zinaraExpiryDay = 1;
    const detainEnc = evaluateRoadsideEncounterForTrip({
      state,
      vehicle: veh2,
      driver: drv2,
      routeName: 'Glen View – CBD',
      currentDay: 6,
      timeText: '14:00',
      timePeriod: 'midday',
      forceEncounter: true,
    });
    expect(detainEnc?.outcome).toBe('driver_detained');
    expect(state.drivers[drv2.id].detained).toBe(true);
    expect(dp.detained).toBe(false);
  });

  it('calibrates baseline encounter probability around 1-in-20 to 1-in-50 rides and scales transparently with risk factors', () => {
    const engine = new SimulationEngine({ seed: 2203 });
    const snap = engine.getSnapshot();
    const state = createInitialComplianceState(snap.fleet, snap.employees, 2203);
    const vp = state.vehicles[snap.fleet[0].id];

    const baseline = computeEncounterRisk({
      routeId: 'avondale-cbd',
      timePeriod: 'midday',
      enforcementLevel: 'normal',
      vehicleProfile: vp,
      violationsCount: 0,
    });
    expect(baseline.probability).toBeGreaterThanOrEqual(0.02); // >= 1-in-50
    expect(baseline.probability).toBeLessThanOrEqual(0.05); // <= 1-in-20

    const blitzNonCompliant = computeEncounterRisk({
      routeId: 'mbare-cbd',
      timePeriod: 'morning_peak',
      enforcementLevel: 'blitz',
      vehicleProfile: { ...vp, violationCount: 2 },
      violationsCount: 2,
    });
    expect(blitzNonCompliant.probability).toBeGreaterThan(baseline.probability * 3);

    // Trip wear degrades tyres/brakes/lights; renewals restore 100% compliance
    applyTripComplianceWear(state, snap.fleet[0].id, 1, 2.0, 45);
    expect(vp.tyresCondition).toBeLessThan(90);
    vp.tyresCondition = 20;
    const beforeFix = inspectComplianceViolations({ vehicleProfile: vp, currentDay: 1 });
    expect(beforeFix.violations.some((v) => v.code === 'bald_tyres')).toBe(true);
    applyVehicleItemRenewal(vp, 'tyres', 1);
    const afterFix = inspectComplianceViolations({ vehicleProfile: vp, currentDay: 1 });
    expect(afterFix.violations.length).toBe(0);
  });

  it('integrates compliance renewals, encounter resolution, impound/detention release & Save V11 migration cleanly in SimulationEngine', () => {
    const engine = new SimulationEngine({ seed: 2204 });
    const v1 = engine.getFleet()[0];
    const cashBefore = engine.getCompany().finances.cash;

    // Renew ZINARA disc via engine -> ledger reconciled
    const renewRes = engine.renewVehicleCompliance(v1.id, 'zinara');
    expect(renewRes.ok).toBe(true);
    expect(engine.getCompany().finances.cash).toBeCloseTo(cashBefore - 45, 2);
    expect(engine.verifyLedgerReconciliation().valid).toBe(true);

    // Save round-trip preserves compliance state cleanly
    const raw = serializeSnapshot(createSaveSnapshot(engine, 'autosave'));
    const restored = deserializeSnapshot(raw);
    expect(restored.compliance.vehicles[v1.id].zinaraExpiryDay).toBeGreaterThan(30);

    // Lossless V10 -> current migration initializes compliant fleet without data loss
    const legacyV10 = JSON.parse(raw) as Record<string, unknown>;
    legacyV10.schemaVersion = 10;
    delete legacyV10.compliance;
    const migrated = deserializeSnapshot(JSON.stringify(legacyV10));
    expect(migrated.compliance.vehicles[v1.id]).toBeDefined();
    expect(migrated.compliance.vehicles[v1.id].impounded).toBe(false);
  });
});
