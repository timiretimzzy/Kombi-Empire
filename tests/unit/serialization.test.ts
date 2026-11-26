import { describe, expect, it } from 'vitest';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  SAVE_SCHEMA_VERSION,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';

describe('Data serialization, Save Schema V2 round-trip & V1->V2 migration', () => {
  it('round-trips a full KE-D1 SimulationEngine snapshot including upgrades, structures & rank level', () => {
    const engine = new SimulationEngine();
    engine.buyAndInstallVehicleComponent('kombi-1', 'wheel_alloy_5spoke');
    engine.buyAndInstallVehicleComponent('kombi-1', 'roof_rack_utility');
    engine.upgradeCentralRank(); // Level 1 -> Level 2
    engine.constructStructure('maintenance_workshop', 10, 10, 90);
    engine.setSpeed(4);
    for (let i = 0; i < 60; i += 1) {
      engine.tick(0.2);
    }

    const original = createSaveSnapshot(engine, 'slot-1');
    const json = serializeSnapshot(original);
    const restored = deserializeSnapshot(json);

    expect(restored.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(restored.slotId).toBe('slot-1');
    expect(restored.clock).toEqual(original.clock);
    expect(restored.company.finances.cash).toBe(original.company.finances.cash);
    expect(restored.rank.level).toBe(2);
    expect(restored.fleet).toHaveLength(original.fleet.length);
    expect(restored.fleet[0].installedComponents.wheels).toBe('wheel_alloy_5spoke');
    expect(restored.fleet[0].installedComponents.roof).toBe('roof_rack_utility');
    expect(restored.placedStructures).toHaveLength(1);
    expect(restored.placedStructures[0].structureId).toBe('maintenance_workshop');
    expect(restored.placedStructures[0].state).toBe('operational');
    expect(restored.placedStructures[0].rotationDeg).toBe(90);
  });

  it('migrates legacy KE-D0 schemaVersion 1 saves cleanly to schemaVersion 2', () => {
    const engine = new SimulationEngine();
    const v2 = createSaveSnapshot(engine, 'legacy-slot');

    // Simulate an older KE-D0 V1 save JSON lacking rank.level, installedComponents, and placedStructures
    const legacyV1Payload = {
      schemaVersion: 1,
      savedAtIso: v2.savedAtIso,
      slotId: 'legacy-slot',
      clock: v2.clock,
      company: v2.company,
      rank: {
        id: v2.rank.id,
        name: v2.rank.name,
        district: v2.rank.district,
        centerTile: v2.rank.centerTile,
        bays: v2.rank.bays,
        dailyDepartures: v2.rank.dailyDepartures,
        marshalStatus: v2.rank.marshalStatus,
      },
      fleet: v2.fleet.map((v) => {
        const copy = { ...v } as Record<string, unknown>;
        delete copy.installedComponents;
        delete copy.ownedComponentIds;
        return copy;
      }),
      employees: v2.employees,
      notifications: v2.notifications,
    };

    const migrated = deserializeSnapshot(JSON.stringify(legacyV1Payload));
    expect(migrated.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(migrated.rank.level).toBe(1);
    expect(migrated.placedStructures).toEqual([]);
    expect(migrated.fleet[0].installedComponents.wheels).toBe('wheel_steel');
    expect(migrated.fleet[0].ownedComponentIds.length).toBeGreaterThanOrEqual(9);
    expect(migrated.routeStates).toHaveLength(14);
    expect(migrated.routeStates.find((r) => r.routeId === 'mbare-cbd')?.owned).toBe(true);
  });

  it('migrates KE-D1 schemaVersion 2 saves cleanly to schemaVersion 3 and persists KE-D2 route acquisitions', () => {
    const engine = new SimulationEngine();
    const acq = engine.acquireRoute('warren-park-cbd');
    expect(acq.ok).toBe(true);
    const assign = engine.assignVehicleToRoute('kombi-1', 'warren-park-cbd', true);
    expect(assign.ok).toBe(true);

    const v4 = createSaveSnapshot(engine, 'ke-d2-slot');
    const restored = deserializeSnapshot(serializeSnapshot(v4));
    expect(restored.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(restored.routeStates.find((r) => r.routeId === 'warren-park-cbd')?.owned).toBe(true);
    expect(restored.fleet.find((v) => v.id === 'kombi-1')?.assignedRouteId).toBe('warren-park-cbd');

    // Simulate legacy V2 save without routeStates, routeDirection, or passengerState
    const legacyV2 = {
      ...v4,
      schemaVersion: 2,
      fleet: v4.fleet.map((v) => {
        const copy = { ...v } as Record<string, unknown>;
        delete copy.routeDirection;
        delete copy.awaitingDispatch;
        delete copy.currentRoadName;
        delete copy.manifest;
        return copy;
      }),
    } as Record<string, unknown>;
    delete legacyV2.routeStates;
    delete legacyV2.passengerState;

    const migratedV2 = deserializeSnapshot(JSON.stringify(legacyV2));
    expect(migratedV2.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(migratedV2.routeStates.find((r) => r.routeId === 'warren-park-cbd')?.owned).toBe(true);
    expect(migratedV2.fleet[0].routeDirection).toBe('outbound');
    expect(migratedV2.passengerState).toBeDefined();
    expect(Object.keys(migratedV2.passengerState.queues).length).toBe(28);
  });

  it('migrates KE-D2 schemaVersion 3 saves cleanly to schemaVersion 4 and preserves passenger conservation on V4 reload', () => {
    const engine = new SimulationEngine({ seed: 4242 });
    engine.acquireRoute('chitungwiza-cbd');
    engine.setRouteFare('mbare-cbd', 1.25);
    engine.setSpeed(4);
    for (let i = 0; i < 40; i += 1) {
      engine.tick(0.1);
    }

    const v4 = createSaveSnapshot(engine, 'ke-d3-v4');
    // Simulate legacy V3 save lacking passengerState and vehicle.manifest
    const legacyV3 = {
      ...v4,
      schemaVersion: 3,
      fleet: v4.fleet.map((v) => {
        const copy = { ...v } as Record<string, unknown>;
        delete copy.manifest;
        return copy;
      }),
    } as Record<string, unknown>;
    delete legacyV3.passengerState;

    const migratedV3 = deserializeSnapshot(JSON.stringify(legacyV3));
    expect(migratedV3.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(migratedV3.routeStates.find((r) => r.routeId === 'chitungwiza-cbd')?.owned).toBe(true);
    expect(migratedV3.passengerState.accounting.totalGenerated).toBeGreaterThan(0);

    // Reload migrated V3 into a fresh SimulationEngine and verify strict passenger conservation!
    const restoredFromV3 = new SimulationEngine();
    restoredFromV3.restoreFromState(migratedV3);
    expect(restoredFromV3.verifyPassengerConservation().valid).toBe(true);

    // Round-trip V4 directly and verify zero duplication of queues, manifests, trips, or cash
    const reloadedV4 = new SimulationEngine();
    reloadedV4.restoreFromState(deserializeSnapshot(serializeSnapshot(v4)));
    expect(reloadedV4.getRouteFare('mbare-cbd')).toBe(1.25);
    expect(reloadedV4.getCompany().finances.cash).toBe(engine.getCompany().finances.cash);
    expect(reloadedV4.getPassengerState().accounting).toEqual(engine.getPassengerState().accounting);
    expect(reloadedV4.verifyPassengerConservation().valid).toBe(true);
  });

  it('migrates KE-D3 schemaVersion 4 saves cleanly to schemaVersion 5 and preserves KE-D4 staff state', () => {
    const engine = new SimulationEngine({ seed: 6060 });
    const cand = engine.getStaffState().candidates[0];
    expect(engine.hireStaffCandidate(cand.candidateId).ok).toBe(true);

    const v5 = createSaveSnapshot(engine, 'ke-d4-v5');
    // Simulate a legacy V4 save without staffState or employee traits/shift/fatigue fields
    const legacyV4 = {
      ...v5,
      schemaVersion: 4,
      employees: v5.employees.map((e) => {
        const copy = { ...e } as Record<string, unknown>;
        delete copy.traits;
        delete copy.shift;
        delete copy.status;
        delete copy.fatigue;
        delete copy.morale;
        return copy;
      }),
    } as Record<string, unknown>;
    delete legacyV4.staffState;

    const migratedV4 = deserializeSnapshot(JSON.stringify(legacyV4));
    expect(migratedV4.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(migratedV4.employees).toHaveLength(v5.employees.length);
    expect(migratedV4.employees[0].shift).toBe('full_day');
    expect(migratedV4.staffState.candidates.length).toBeGreaterThan(0);

    const restored = new SimulationEngine();
    restored.restoreFromState(deserializeSnapshot(serializeSnapshot(v5)));
    expect(restored.getEmployees()).toHaveLength(v5.employees.length);
    expect(restored.getStaffState().candidates).toHaveLength(v5.staffState.candidates.length);
    expect(restored.verifyPassengerConservation().valid).toBe(true);
  });

  it('migrates KE-D4 schemaVersion 5 saves cleanly to schemaVersion 6 and preserves ledger & loans', () => {
    const engine = new SimulationEngine({ seed: 8080 });
    expect(engine.takeLoan('micro_working_capital').ok).toBe(true);
    const v6 = createSaveSnapshot(engine, 'slot-2');

    // Simulate a legacy V5 save without financeLedger or creditFacility
    const legacyV5 = {
      ...v6,
      schemaVersion: 5,
    } as Record<string, unknown>;
    delete legacyV5.financeLedger;
    delete legacyV5.creditFacility;

    const migrated = deserializeSnapshot(JSON.stringify(legacyV5));
    expect(migrated.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(migrated.financeLedger.openingCash).toBe(v6.company.finances.cash);
    expect(migrated.creditFacility.creditScore).toBe(680);

    const restored = new SimulationEngine();
    restored.restoreFromState(deserializeSnapshot(serializeSnapshot(v6)));
    expect(restored.getCreditFacility().activeLoans).toHaveLength(1);
    expect(restored.verifyLedgerReconciliation().valid).toBe(true);
  });

  it('migrates KE-D5 schemaVersion 6 saves cleanly to schemaVersion 7 and preserves competitors & events', () => {
    const engine = new SimulationEngine({ seed: 9090 });
    engine.triggerCityEvent('ev-stadium-match');
    const v7 = createSaveSnapshot(engine, 'slot-3');

    const legacyV6 = {
      ...v7,
      schemaVersion: 6,
    } as Record<string, unknown>;
    delete legacyV6.competitorState;
    delete legacyV6.eventState;

    const migrated = deserializeSnapshot(JSON.stringify(legacyV6));
    expect(migrated.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(migrated.competitorState.operators.length).toBeGreaterThanOrEqual(5);
    expect(migrated.eventState.activeEvent).toBeNull();

    const restored = new SimulationEngine();
    restored.restoreFromState(deserializeSnapshot(serializeSnapshot(v7)));
    expect(restored.getEventState().activeEvent?.definitionId).toBe('ev-stadium-match');
    expect(restored.verifyLedgerReconciliation().valid).toBe(true);
  });

  it('migrates KE-D6 schemaVersion 7 saves cleanly to schemaVersion 8 and preserves progression tiers', () => {
    const engine = new SimulationEngine({ seed: 9191 });
    engine.acquireRoute('warren-park-cbd');
    engine.evaluateEmpireProgression();
    const v8 = createSaveSnapshot(engine, 'slot-1');

    const legacyV7 = {
      ...v8,
      schemaVersion: 7,
    } as Record<string, unknown>;
    delete legacyV7.progression;

    const migrated = deserializeSnapshot(JSON.stringify(legacyV7));
    expect(migrated.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(migrated.progression.currentTierId).toBe('the_operator');
    expect(migrated.progression.milestones).toHaveLength(7);

    const restored = new SimulationEngine();
    restored.restoreFromState(deserializeSnapshot(serializeSnapshot(v8)));
    expect(
      restored.getProgressionState().milestones.find((m) => m.id === 'ms_expand_corridor')
        ?.completed
    ).toBe(true);
  });

  it('rejects malformed JSON and unsupported schema versions', () => {
    expect(() => deserializeSnapshot('{not-valid-json')).toThrow(/valid JSON/i);
    expect(() =>
      deserializeSnapshot(JSON.stringify({ schemaVersion: 99 }))
    ).toThrow(/Unsupported save schema version/i);
    expect(() =>
      deserializeSnapshot(JSON.stringify({ schemaVersion: 1 }))
    ).toThrow(/missing required simulation fields/i);
  });
});
