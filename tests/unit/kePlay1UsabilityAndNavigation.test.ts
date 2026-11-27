import { describe, expect, it } from 'vitest';
import { HarareDrivingSession } from '../../src/game/driving/drivingSession';
import {
  computeSignedLeftTurnRad,
  computeTurnByTurnGuidance,
} from '../../src/game/driving/navigationGuidance';
import {
  createInitialDrivingState,
  stepVehiclePhysics,
} from '../../src/game/driving/vehiclePhysics';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';
import {
  getActiveOnboardingStep,
  isOnboardingComplete,
} from '../../src/game/simulation/onboardingGuide';
import {
  HARARE_OPEN_WORLD,
  type HarareNavRoute,
} from '../../src/game/world/harareOpenWorldMap';

describe('KE-PLAY1: Passenger Destinations, Turn-by-Turn GPS, Onboarding & Driving Assists', () => {
  it('assigns explicit passenger destination on boarding, auto-routes GPS, blocks wrong-stop unload, and pays only at the actual destination', () => {
    const engine = new SimulationEngine({
      campaignMode: 'fresh_beta',
      companyName: 'Test Star Trans',
      seed: 101,
    });
    const veh = engine.getFleet()[0];
    // Start empty at Harare Central Rank
    veh.passengersOnBoard = 0;
    const cashBefore = engine.getSnapshot().company.finances.cash;

    const session = new HarareDrivingSession(engine, veh.id);
    const cbdRank = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_cbd_rank')!;
    const mbareStop = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_mbare_stop')!;
    const avondaleStop = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_avondale_stop')!;

    // 1. Pull up to Harare Central Rank (stopped) -> prompt clearly names destination!
    session.physics.x = cbdRank.x;
    session.physics.z = cbdRank.z;
    session.physics.speedKmh = 0;

    const boardPrompt = session.getNearbyPrompt();
    expect(boardPrompt).not.toBeNull();
    expect(boardPrompt!.kind).toBe('board_passengers');
    expect(boardPrompt!.canExecute).toBe(true);
    expect(boardPrompt!.label).toContain(mbareStop.name);

    // 2. Board commuters -> activePassengerTrip is set & GPS auto-routes to Mbare Musika!
    const boardRes = session.executeNearbyInteraction();
    expect(boardRes.ok).toBe(true);
    expect(veh.passengersOnBoard).toBeGreaterThanOrEqual(6);
    expect(session.activePassengerTrip).not.toBeNull();
    expect(session.activePassengerTrip!.destinationPoiId).toBe(mbareStop.id);
    expect(session.getNavigationTarget().id).toBe(mbareStop.id);

    // 3. Pressing [E] again at the SAME pickup stop must NOT unload or pay fake fares!
    const sameStopPrompt = session.getNearbyPrompt();
    expect(sameStopPrompt!.kind).toBe('wrong_stop');
    expect(sameStopPrompt!.canExecute).toBe(false);
    expect(sameStopPrompt!.label).toContain(mbareStop.name);
    const blockedRes = session.executeNearbyInteraction();
    expect(blockedRes.ok).toBe(false);
    expect(engine.getSnapshot().company.finances.cash).toBe(cashBefore);
    expect(veh.passengersOnBoard).toBeGreaterThanOrEqual(6);

    // 4. Stopping at an UNRELATED stop (Avondale) must also refuse false unload!
    session.physics.x = avondaleStop.x;
    session.physics.z = avondaleStop.z;
    session.physics.speedKmh = 0;
    const wrongStopPrompt = session.getNearbyPrompt();
    expect(wrongStopPrompt!.kind).toBe('wrong_stop');
    expect(wrongStopPrompt!.canExecute).toBe(false);
    expect(session.executeNearbyInteraction().ok).toBe(false);
    expect(engine.getSnapshot().company.finances.cash).toBe(cashBefore);

    // 5. Arriving at the actual destination (Mbare Musika) & stopping validates drop-off and pays!
    session.physics.x = mbareStop.x;
    session.physics.z = mbareStop.z;
    session.physics.speedKmh = 0;
    const dropPrompt = session.getNearbyPrompt();
    expect(dropPrompt!.kind).toBe('alight_passengers');
    expect(dropPrompt!.canExecute).toBe(true);
    expect(dropPrompt!.label).toContain('Drop off');

    const dropRes = session.executeNearbyInteraction();
    expect(dropRes.ok).toBe(true);
    expect(veh.passengersOnBoard).toBe(0);
    expect(session.activePassengerTrip).toBeNull();
    expect(engine.getSnapshot().company.finances.cash).toBeGreaterThan(cashBefore);
    expect(engine.getSnapshot().onboardingGuide.completedSteps).toContain('deliver_passengers');
  });

  it('computes accurate left/right/arrive/U-turn guidance and detects off-route deviation', () => {
    // In Harare world coordinates (+X = East, +Z = South):
    // Heading South (0, 1) turning East (1, 0) is LEFT (+PI/2)
    expect(computeSignedLeftTurnRad(0, 1, 1, 0)).toBeCloseTo(Math.PI / 2, 2);
    // Heading South (0, 1) turning West (-1, 0) is RIGHT (-PI/2)
    expect(computeSignedLeftTurnRad(0, 1, -1, 0)).toBeCloseTo(-Math.PI / 2, 2);
    // Heading East (1, 0) turning South (0, 1) is RIGHT (-PI/2)
    expect(computeSignedLeftTurnRad(1, 0, 0, 1)).toBeCloseTo(-Math.PI / 2, 2);
    // Heading East (1, 0) turning North (0, -1) is LEFT (+PI/2)
    expect(computeSignedLeftTurnRad(1, 0, 0, -1)).toBeCloseTo(Math.PI / 2, 2);

    // L-shaped route going South 80 m then turning LEFT (East) 120 m
    const leftRoute: HarareNavRoute = {
      reachable: true,
      distanceMeters: 200,
      points: [
        { x: 0, z: 0 },
        { x: 0, z: 40 },
        { x: 0, z: 80 },
        { x: 60, z: 80 },
        { x: 120, z: 80 },
      ],
      segmentIds: ['s1', 's2'],
      roadNames: ['First Street', 'Samora Machel Avenue'],
    };

    const gLeft = computeTurnByTurnGuidance({
      route: leftRoute,
      x: 0,
      z: 5,
      headingRad: 0, // facing South (+Z)
      destinationName: 'Mbare Musika Terminus',
      destinationX: 120,
      destinationZ: 80,
    });
    expect(gLeft.maneuver).toBe('turn_left');
    expect(gLeft.icon).toBe('↰');
    expect(gLeft.headline).toContain('Turn left');
    expect(gLeft.offRoute).toBe(false);

    // Facing opposite the route (North = PI) triggers U-turn guidance
    const gUTurn = computeTurnByTurnGuidance({
      route: leftRoute,
      x: 0,
      z: 5,
      headingRad: Math.PI,
      destinationName: 'Mbare Musika Terminus',
      destinationX: 120,
      destinationZ: 80,
    });
    expect(gUTurn.maneuver).toBe('u_turn');
    expect(gUTurn.headline).toContain('U-turn');

    // Deviating 65 m off the polyline triggers offRoute = true
    const gOff = computeTurnByTurnGuidance({
      route: leftRoute,
      x: -65,
      z: 30,
      headingRad: 0,
      destinationName: 'Mbare Musika Terminus',
      destinationX: 120,
      destinationZ: 80,
    });
    expect(gOff.offRoute).toBe(true);
    expect(gOff.deviationMeters).toBeGreaterThanOrEqual(60);

    // Arriving near destination triggers 'arrive'
    const gArrive = computeTurnByTurnGuidance({
      route: leftRoute,
      x: 112,
      z: 80,
      headingRad: Math.PI / 2,
      destinationName: 'Mbare Musika Terminus',
      destinationX: 120,
      destinationZ: 80,
    });
    expect(gArrive.maneuver).toBe('arrive');
    expect(gArrive.headline).toContain('Mbare Musika Terminus');
  });

  it('persists onboarding progress in Save V12 and stays 100% backward-compatible with legacy V12 saves', () => {
    const engine = new SimulationEngine({ campaignMode: 'fresh_beta', seed: 202 });
    expect(isOnboardingComplete(engine.getSnapshot().onboardingGuide)).toBe(false);
    expect(getActiveOnboardingStep(engine.getSnapshot().onboardingGuide)?.id).toBe('enter_driving');

    engine.markOnboardingStep('board_passengers');
    const savedJson = serializeSnapshot(createSaveSnapshot(engine, 'slot-1'));
    const reloaded = deserializeSnapshot(savedJson);
    expect(reloaded.onboardingGuide?.completedSteps).toContain('enter_driving');
    expect(reloaded.onboardingGuide?.completedSteps).toContain('board_passengers');

    // Simulate a legacy RC3 V12 save that lacks the additive `onboardingGuide` field
    const legacyObj = JSON.parse(savedJson) as Record<string, unknown>;
    delete legacyObj.onboardingGuide;
    (legacyObj.clock as { day: number }).day = 4;
    const legacyDeserialized = deserializeSnapshot(JSON.stringify(legacyObj));
    expect(legacyDeserialized.onboardingGuide).toBeDefined();
    expect(isOnboardingComplete(legacyDeserialized.onboardingGuide!)).toBe(true);
  });

  it('brakes cleanly without accidental reverse, honors steering sensitivity, and keeps H100 vs Quantum handling distinct', () => {
    const stH100 = createInitialDrivingState({ x: 0, z: 0, headingRad: 0 });
    const stQuantum = createInitialDrivingState({ x: 0, z: 0, headingRad: 0 });

    // Accelerate both for 2.5 seconds -> Quantum accelerates faster than battered H100
    for (let i = 0; i < 150; i += 1) {
      stepVehiclePhysics(
        stH100,
        { throttle: 1, brake: 0, steer: 0, handbrake: false, horn: false },
        { archetypeId: 'old_hiace', conditionPct: 80, fuelLiters: 40, passengersOnBoard: 8, isRaining: false },
        1 / 60
      );
      stepVehiclePhysics(
        stQuantum,
        { throttle: 1, brake: 0, steer: 0, handbrake: false, horn: false },
        { archetypeId: 'newer_hiace', conditionPct: 95, fuelLiters: 55, passengersOnBoard: 8, isRaining: false },
        1 / 60
      );
    }
    expect(stQuantum.speedKmh).toBeGreaterThan(stH100.speedKmh + 5);

    // Brake from speed down to a stop: must pause briefly at 0 km/h rather than immediately reversing!
    let sawZeroWithoutReverse = false;
    for (let i = 0; i < 160; i += 1) {
      stepVehiclePhysics(
        stH100,
        { throttle: 0, brake: 1, steer: 0, handbrake: false, horn: false },
        {
          archetypeId: 'old_hiace',
          conditionPct: 80,
          fuelLiters: 40,
          passengersOnBoard: 8,
          isRaining: false,
          assist: { assistMode: 'assisted', steeringSensitivity: 1.0 },
        },
        1 / 60
      );
      if (stH100.speedKmh === 0 && !stH100.reversing) {
        sawZeroWithoutReverse = true;
        break;
      }
    }
    expect(sawZeroWithoutReverse).toBe(true);

    // Higher steering sensitivity produces a larger steer angle for the same input
    const stLowSens = createInitialDrivingState({ x: 0, z: 0, headingRad: 0 });
    const stHighSens = createInitialDrivingState({ x: 0, z: 0, headingRad: 0 });
    for (let i = 0; i < 30; i += 1) {
      stepVehiclePhysics(
        stLowSens,
        { throttle: 0.4, brake: 0, steer: 0.5, handbrake: false, horn: false },
        {
          archetypeId: 'standard_hiace',
          conditionPct: 90,
          fuelLiters: 45,
          passengersOnBoard: 4,
          isRaining: false,
          assist: { assistMode: 'standard', steeringSensitivity: 0.65 },
        },
        1 / 60
      );
      stepVehiclePhysics(
        stHighSens,
        { throttle: 0.4, brake: 0, steer: 0.5, handbrake: false, horn: false },
        {
          archetypeId: 'standard_hiace',
          conditionPct: 90,
          fuelLiters: 45,
          passengersOnBoard: 4,
          isRaining: false,
          assist: { assistMode: 'standard', steeringSensitivity: 1.35 },
        },
        1 / 60
      );
    }
    expect(stHighSens.steerAngleRad).toBeGreaterThan(stLowSens.steerAngleRad * 1.6);
  });
});
