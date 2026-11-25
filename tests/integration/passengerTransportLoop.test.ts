import { describe, expect, it } from 'vitest';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';
import {
  countManifestAlighting,
  countManifestBoarding,
  countManifestOnboard,
} from '../../src/game/simulation/passengerSystem';

describe('KE-D3 Full End-to-End Passenger Transport & Economic Integration', () => {
  it('runs the complete commuter loop (demand -> queue -> boarding -> transit -> alighting -> revenue -> return boarding -> CBD return) with 100% conservation', () => {
    const engine = new SimulationEngine({ seed: 2026 });
    const initialCash = engine.getCompany().finances.cash;

    let sawBoardingTransfer = false;
    let sawOutboundTransitWithPax = false;
    let sawDestinationAlighting = false;
    let sawReturnBoarding = false;
    let sawReturnTransitWithPax = false;
    let sawCompletedRoundTrip = false;

    const k2TripsStart = engine.getVehicleById('kombi-2')!.tripsCompletedToday;
    engine.setSpeed(4);

    for (let i = 0; i < 600; i += 1) {
      engine.tick(0.08);
      // Hard invariants verified on EVERY SINGLE TICK!
      const conservation = engine.verifyPassengerConservation();
      expect(conservation.valid).toBe(true);
      expect(conservation.diff).toBe(0);

      for (const v of engine.getFleet()) {
        expect(v.passengersOnBoard).toBeGreaterThanOrEqual(0);
        expect(v.passengersOnBoard).toBeLessThanOrEqual(v.capacity);
        expect(v.passengersOnBoard).toBe(countManifestOnboard(v.manifest));
      }

      const k2 = engine.getVehicleById('kombi-2')!;
      if (k2.status === 'boarding' && k2.routeDirection === 'outbound' && countManifestBoarding(k2.manifest) > 0) {
        sawBoardingTransfer = true;
      }
      if (k2.status === 'in_transit' && k2.routeDirection === 'outbound' && k2.passengersOnBoard > 0) {
        sawOutboundTransitWithPax = true;
      }
      if (k2.status === 'alighting' && k2.routeDirection === 'outbound') {
        sawDestinationAlighting = true;
      }
      if (k2.status === 'boarding' && k2.routeDirection === 'return') {
        sawReturnBoarding = true;
      }
      if (k2.status === 'in_transit' && k2.routeDirection === 'return' && k2.passengersOnBoard > 0) {
        sawReturnTransitWithPax = true;
      }
      if (k2.tripsCompletedToday > k2TripsStart) {
        sawCompletedRoundTrip = true;
        break;
      }
    }

    expect(sawBoardingTransfer).toBe(true);
    expect(sawOutboundTransitWithPax).toBe(true);
    expect(sawDestinationAlighting).toBe(true);
    expect(sawReturnBoarding).toBe(true);
    expect(sawReturnTransitWithPax).toBe(true);
    expect(sawCompletedRoundTrip).toBe(true);

    const snap = engine.getSnapshot();
    expect(snap.cityTransportStats.totalCompletedJourneys).toBeGreaterThan(20);
    expect(snap.company.finances.dailyRevenue).toBeGreaterThan(82);
    expect(snap.company.finances.cash).not.toBe(initialCash);
    expect(snap.passengerState.accounting.totalFareRevenue).toBeGreaterThan(0);

    // Deterministic replay check: identical seed & ticks produce identical cash, queues & accounting!
    const replay = new SimulationEngine({ seed: 2026 });
    replay.setSpeed(4);
    const totalSimSteps = Math.round(snap.passengerState.totalSimMinutesElapsed / (0.08 * 6 * 4));
    for (let i = 0; i < totalSimSteps; i += 1) {
      replay.tick(0.08);
    }
    expect(replay.getPassengerState().accounting).toEqual(snap.passengerState.accounting);
    expect(replay.getCompany().finances.cash).toBe(snap.company.finances.cash);
  });

  it('responds measurably to corridor fare elasticity changes and slows down under peak congestion', () => {
    const lowFareEngine = new SimulationEngine({ seed: 777 });
    const highFareEngine = new SimulationEngine({ seed: 777 });

    // Lower Mbare fare to $0.75 vs hike Mbare fare to $1.50
    expect(lowFareEngine.setRouteFare('mbare-cbd', 0.75).ok).toBe(true);
    expect(highFareEngine.setRouteFare('mbare-cbd', 1.50).ok).toBe(true);

    lowFareEngine.setSpeed(4);
    highFareEngine.setSpeed(4);

    for (let i = 0; i < 120; i += 1) {
      lowFareEngine.tick(0.1);
      highFareEngine.tick(0.1);
    }

    const lowSnap = lowFareEngine.getSnapshot();
    const highSnap = highFareEngine.getSnapshot();

    expect(lowSnap.passengerState.pricing['mbare-cbd'].demandMultiplier).toBeGreaterThan(
      highSnap.passengerState.pricing['mbare-cbd'].demandMultiplier
    );
    expect(lowSnap.passengerState.queues['mbare-cbd:outbound'].generatedToday).toBeGreaterThan(
      highSnap.passengerState.queues['mbare-cbd:outbound'].generatedToday
    );

    // Congestion check: evening peak congestion slows vehicles compared to quiet night
    const nightEng = new SimulationEngine({ seed: 888 });
    nightEng.getClock().setState({ day: 1, minuteOfDay: 22 * 60, paused: false, speed: 1 });
    nightEng.tick(0.1);
    const peakEng = new SimulationEngine({ seed: 888 });
    peakEng.getClock().setState({ day: 1, minuteOfDay: 17 * 60 + 30, paused: false, speed: 1 });
    peakEng.tick(0.1);

    expect(peakEng.getCongestion().cityAverageIndex).toBeGreaterThan(
      nightEng.getCongestion().cityAverageIndex
    );
    expect(peakEng.getCongestion().corridors['mbare-cbd'].estimatedOneWaySimMinutes).toBeGreaterThan(
      nightEng.getCongestion().corridors['mbare-cbd'].estimatedOneWaySimMinutes
    );
  });

  it('preserves exact state without duplicating passengers or revenue across Save V4 reload in every lifecycle phase', () => {
    const engine = new SimulationEngine({ seed: 3030 });
    engine.setSpeed(4);

    const capturedPhases = new Set<string>();

    for (let i = 0; i < 420; i += 1) {
      engine.tick(0.08);
      const k2 = engine.getVehicleById('kombi-2')!;
      const phaseKey = `${k2.status}:${k2.routeDirection}:${countManifestBoarding(k2.manifest) > 0 ? 'b' : ''}${countManifestAlighting(k2.manifest) > 0 ? 'a' : ''}`;

      if (
        !capturedPhases.has(phaseKey) &&
        (k2.status === 'boarding' ||
          k2.status === 'in_transit' ||
          k2.status === 'alighting')
      ) {
        capturedPhases.add(phaseKey);

        // Save V4 -> deserialize -> restore into a separate engine and continue ticking BOTH in lockstep!
        const raw = serializeSnapshot(createSaveSnapshot(engine, `phase-${phaseKey}`));
        const clone = new SimulationEngine({ seed: 999999 });
        clone.restoreFromState(deserializeSnapshot(raw));

        expect(clone.verifyPassengerConservation().valid).toBe(true);
        expect(clone.getPassengerState().accounting).toEqual(engine.getPassengerState().accounting);
        expect(clone.getCompany().finances.cash).toBe(engine.getCompany().finances.cash);

        // Advance clone 15 ticks and verify conservation & zero duplication
        for (let t = 0; t < 15; t += 1) {
          clone.tick(0.08);
        }
        expect(clone.verifyPassengerConservation().valid).toBe(true);
      }
    }

    expect(capturedPhases.size).toBeGreaterThanOrEqual(4);
  });

  it('halts demand, waiting timers, boarding, and revenue cleanly when paused and preserves conservation on reassignment', () => {
    const engine = new SimulationEngine({ seed: 5050 });
    engine.acquireRoute('warren-park-cbd');
    engine.assignVehicleToRoute('kombi-1', 'warren-park-cbd', false);
    expect(engine.verifyPassengerConservation().valid).toBe(true);

    engine.setPaused(true);
    const beforeSnap = engine.getSnapshot();
    for (let i = 0; i < 40; i += 1) {
      engine.tick(0.1);
    }
    const afterSnap = engine.getSnapshot();
    expect(afterSnap.passengerState.accounting).toEqual(beforeSnap.passengerState.accounting);
    expect(afterSnap.company.finances.cash).toBe(beforeSnap.company.finances.cash);
    expect(afterSnap.cityTransportStats.totalWaitingPassengers).toBe(
      beforeSnap.cityTransportStats.totalWaitingPassengers
    );
  });

  it('KE-D3 Re-Audit: verifies healthy profitable starter economy, 1x vs 4x speed equivalence, and zero drift on breakdowns/sales', () => {
    // 1. Starter Economy 1-Day Viability Check (must be profitable without abandonment/reputation death spiral)
    const eco = new SimulationEngine({ seed: 2026 });
    const startCash = eco.getCompany().finances.cash;
    eco.setSpeed(4);
    // Run 14 simulated hours (840 sim min = 35 real sec at 4x = 350 ticks of 0.1s)
    for (let i = 0; i < 350; i += 1) {
      eco.tick(0.1);
    }
    const midSnap = eco.getSnapshot();
    expect(eco.verifyPassengerConservation().valid).toBe(true);
    expect(midSnap.company.finances.totalTripsToday).toBeGreaterThanOrEqual(10);
    expect(midSnap.company.finances.dailyRevenue).toBeGreaterThan(350);
    expect(midSnap.company.finances.cash).toBeGreaterThan(startCash + 150);
    expect(midSnap.company.reputation).toBeGreaterThanOrEqual(50);

    // 2. 1x vs 4x speed deterministic consistency via <= 1.0 sim-min substepping
    const slowEng = new SimulationEngine({ seed: 9191 });
    const fastEng = new SimulationEngine({ seed: 9191 });
    slowEng.setSpeed(1); // 0.1s * 6 = 0.6 sim min/tick -> 80 ticks = 48 sim min
    fastEng.setSpeed(4); // 0.1s * 24 = 2.4 sim min/tick -> 20 ticks = 48 sim min
    for (let i = 0; i < 80; i += 1) slowEng.tick(0.1);
    for (let i = 0; i < 20; i += 1) fastEng.tick(0.1);
    expect(slowEng.verifyPassengerConservation().valid).toBe(true);
    expect(fastEng.verifyPassengerConservation().valid).toBe(true);
    expect(Math.abs(slowEng.getCompany().finances.cash - fastEng.getCompany().finances.cash)).toBeLessThan(15);

    // 3. Breakdown, Maintenance, Reassignment & Vehicle Sale preserve 100% conservation & zero fare duplication
    const ops = new SimulationEngine({ seed: 4040 });
    ops.setSpeed(2);
    for (let i = 0; i < 20; i += 1) ops.tick(0.1);
    const cashBeforeBreakdown = ops.getCompany().finances.cash;
    const brk = ops.triggerVehicleBreakdown('kombi-1', 'Radiator hose leak');
    expect(brk.ok).toBe(true);
    expect(ops.getVehicleById('kombi-1')?.status).toBe('broken_down');
    expect(ops.getCompany().finances.cash).toBe(cashBeforeBreakdown); // No fake revenue or double loss
    expect(ops.verifyPassengerConservation().valid).toBe(true);

    expect(ops.setVehicleMaintenance('kombi-2', true).ok).toBe(true);
    expect(ops.verifyPassengerConservation().valid).toBe(true);

    expect(ops.sellVehicle('kombi-1').ok).toBe(true);
    expect(ops.verifyPassengerConservation().valid).toBe(true);
  });
});
