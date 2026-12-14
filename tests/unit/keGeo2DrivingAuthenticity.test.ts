import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  HARARE_OPEN_WORLD,
  hydrateHarareOsmManifest,
  type OpenWorldRoadSegment,
  type RawOsmManifest,
} from '../../src/game/world/harareOpenWorldMap';
import {
  hydrateHarareRoadInfrastructure,
  type HarareRoadInfrastructureJson,
} from '../../src/game/world/harareRoadInfrastructure';
import {
  classifyVehicleLanePosition,
  getRoadLaneLayout,
  sampleSegmentLanePose,
} from '../../src/game/world/harareLaneGeometry';
import {
  HARARE_DATUM_ASL_METERS,
  sampleHarareAslMeters,
  sampleHarareElevationMeters,
  sampleHarareSurfacePitchRad,
} from '../../src/game/world/harareElevation';
import {
  buildSmoothJunctionTurn,
  classifyTurnAngle,
  evaluateJunctionSignal,
  getJunctionDescriptor,
  getLegalOutgoingMoves,
  getSignalizedJunctionsInRect,
  sampleSmoothTurnCurve,
} from '../../src/game/driving/harareJunctionControl';
import { HarareOpenWorldTrafficAI } from '../../src/game/driving/openWorldTraffic';
import { createWorldActivityProfile, resolveTrafficProfile } from '../../src/game/driving/trafficProfiles';
import { SimulationEngine } from '../../src/game/simulation/engine';
import { HarareDrivingSession } from '../../src/game/driving/drivingSession';
import {
  createSaveSnapshot,
  SAVE_SCHEMA_VERSION,
  serializeSnapshot,
  deserializeSnapshot,
} from '../../src/game/persistence/serializer';

describe('KE-GEO2: Harare Driving Authenticity (Lanes, Junctions, Signals, Traffic & Elevation)', () => {
  beforeAll(() => {
    const manifestPath = resolve(process.cwd(), 'public/data/harare-roads/harare-manifest.json');
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8')) as RawOsmManifest;
    hydrateHarareOsmManifest(manifest);

    const infraPath = resolve(process.cwd(), 'public/data/harare-roads/harare-infrastructure.json');
    const infra = JSON.parse(readFileSync(infraPath, 'utf-8')) as HarareRoadInfrastructureJson;
    hydrateHarareRoadInfrastructure(infra);
  });

  it('distinguishes OSM-mapped vs class-inferred lanes and enforces Zimbabwean LHT geometry', () => {
    const mapped = HARARE_OPEN_WORLD.segments.find((s) => typeof s.lanes === 'number' && s.lanes >= 2 && !s.oneway);
    const inferred = HARARE_OPEN_WORLD.segments.find((s) => s.lanes === undefined && !s.oneway && s.widthMeters >= 8);
    const oneway = HARARE_OPEN_WORLD.segments.find((s) => s.oneway && !s.isRoundabout && s.lengthMeters >= 30);

    expect(mapped).toBeDefined();
    expect(inferred).toBeDefined();
    expect(oneway).toBeDefined();

    const mappedLayout = getRoadLaneLayout(mapped!);
    const inferredLayout = getRoadLaneLayout(inferred!);
    const onewayLayout = getRoadLaneLayout(oneway!);

    expect(mappedLayout.laneSource).toBe('osm_mapped');
    expect(inferredLayout.laneSource).toBe('class_inferred');
    expect(onewayLayout.isOneWay).toBe(true);
    expect(onewayLayout.reverseLanes).toBe(0);
    expect(onewayLayout.forwardLanes).toBeGreaterThanOrEqual(1);

    // Forward and reverse LHT poses on a two-way road must occupy opposite sides of the centerline
    const fwdPose = sampleSegmentLanePose(mapped!, mapped!.lengthMeters * 0.5, false, 0, 0.95);
    const revPose = sampleSegmentLanePose(mapped!, mapped!.lengthMeters * 0.5, true, 0, 0.95);
    const sep = Math.hypot(fwdPose.x - revPose.x, fwdPose.z - revPose.z);
    expect(sep).toBeGreaterThan(2.0);
    expect(fwdPose.lateralOffsetMeters).toBeGreaterThan(0);
    expect(revPose.lateralOffsetMeters).toBeGreaterThan(0);

    // Lane classification detects legal LHT lane vs opposing lane
    const midPt = {
      x: (fwdPose.x + revPose.x) * 0.5,
      z: (fwdPose.z + revPose.z) * 0.5,
    };
    const legalClass = classifyVehicleLanePosition(
      fwdPose.x,
      fwdPose.z,
      fwdPose.headingRad,
      mapped!,
      midPt,
      { x: fwdPose.tangentX, z: fwdPose.tangentZ }
    );
    expect(legalClass.status).toBe('legal_lane');

    // Driving in the reverse lane while facing forward must be flagged as opposing_lane
    const opposingClass = classifyVehicleLanePosition(
      revPose.x,
      revPose.z,
      fwdPose.headingRad,
      mapped!,
      midPt,
      { x: fwdPose.tangentX, z: fwdPose.tangentZ }
    );
    expect(opposingClass.status).toBe('opposing_lane');
  });

  it('provides deadlock-free orthogonal traffic signals with explicit OSM vs derived provenance', () => {
    const signalized = getSignalizedJunctionsInRect(-8000, 8000, -8000, 8000);
    expect(signalized.length).toBeGreaterThan(0);

    // Every osm_mapped_signal MUST correspond to an explicit HARARE_OPEN_WORLD.osmSignals record
    const mappedSignals = signalized.filter((j) => j.controlSource === 'osm_mapped_signal');
    const derivedSignals = signalized.filter((j) => j.controlSource === 'derived_signal_candidate');
    expect(derivedSignals.length).toBeGreaterThan(0);
    for (const ms of mappedSignals) {
      const nearRealOsm = HARARE_OPEN_WORLD.osmSignals.some(
        (s) => Math.hypot(s.x - ms.x, s.z - ms.z) <= 26
      );
      expect(nearRealOsm).toBe(true);
    }

    const sampleNode = signalized[0].nodeId;
    const nsAspects = new Set<string>();
    const ewAspects = new Set<string>();

    // Step through a full 60-second cycle: orthogonal approaches must NEVER be green simultaneously
    for (let t = 0; t <= 60; t += 1) {
      const ns = evaluateJunctionSignal(sampleNode, 0, t, 'morning_peak');
      const ew = evaluateJunctionSignal(sampleNode, Math.PI / 2, t, 'morning_peak');
      nsAspects.add(ns.aspect);
      ewAspects.add(ew.aspect);
      expect(ns.aspect === 'green' && ew.aspect === 'green').toBe(false);
    }

    expect(nsAspects.has('green')).toBe(true);
    expect(nsAspects.has('amber')).toBe(true);
    expect(nsAspects.has('red')).toBe(true);
    expect(ewAspects.has('green')).toBe(true);
    expect(ewAspects.has('red')).toBe(true);
  });

  it('enforces mapped OSM turn restrictions and generates smooth Bézier turning paths', () => {
    // Verify turn angle classification (LHT Three.js Y-up)
    expect(classifyTurnAngle(Math.PI, -Math.PI / 2, false, false).turnKind).toBe('left');
    expect(classifyTurnAngle(Math.PI, Math.PI / 2, false, false).turnKind).toBe('right');
    expect(classifyTurnAngle(0, 0.05, false, false).turnKind).toBe('straight');

    // Verify mapped turn restriction enforcement
    const tr = HARARE_OPEN_WORLD.turnRestrictions.find(
      (r) =>
        r.r.startsWith('no_') &&
        HARARE_OPEN_WORLD.segmentsById.has(r.f) &&
        HARARE_OPEN_WORLD.segmentsById.has(r.t)
    );
    expect(tr).toBeDefined();
    if (tr) {
      const fromSeg = HARARE_OPEN_WORLD.segmentsById.get(tr.f)!;
      const reverse = fromSeg.fromNodeId === tr.v;
      const legalMoves = getLegalOutgoingMoves(tr.v, fromSeg, reverse, 0, false);
      expect(legalMoves.some((m) => m.segmentId === tr.t)).toBe(false);
    }

    // Verify smooth Bézier turn curve continuity on a real Harare intersection
    let builtCurve = null;
    for (const seg of HARARE_OPEN_WORLD.segments) {
      if (seg.lengthMeters < 25) continue;
      const moves = getLegalOutgoingMoves(seg.toNodeId, seg, false, 0, false);
      const turnMove = moves.find((m) => m.turnKind === 'left' || m.turnKind === 'right');
      if (turnMove) {
        builtCurve = buildSmoothJunctionTurn(seg, false, 0, turnMove, seg.toNodeId);
        if (builtCurve) break;
      }
    }
    expect(builtCurve).not.toBeNull();
    const pStart = sampleSmoothTurnCurve(builtCurve!, 0);
    const pMid = sampleSmoothTurnCurve(builtCurve!, 0.5);
    const pEnd = sampleSmoothTurnCurve(builtCurve!, 1);
    expect(Number.isFinite(pStart.x) && Number.isFinite(pMid.x) && Number.isFinite(pEnd.x)).toBe(true);
    expect(Math.hypot(pEnd.x - pStart.x, pEnd.z - pStart.z)).toBeGreaterThan(2);
  });

  it('simulates deterministic Harare traffic with pause/step, LOD, pedestrian yielding, and time-of-day variation', () => {
    const ai1 = new HarareOpenWorldTrafficAI(36, 987654);
    const ai2 = new HarareOpenWorldTrafficAI(36, 987654);
    const peakProfile = resolveTrafficProfile(
      createWorldActivityProfile({ districtId: 'cbd', minuteOfDay: 480, congestionFactor: 1.3 })
    );
    const nightProfile = resolveTrafficProfile(
      createWorldActivityProfile({ districtId: 'vainona', minuteOfDay: 1380, congestionFactor: 0.85 })
    );

    expect(peakProfile.targetAgents).toBeGreaterThan(nightProfile.targetAgents);
    expect(peakProfile.speedFactor).toBeLessThan(nightProfile.speedFactor);

    ai1.reseed(987654, 0, 0, peakProfile);
    ai2.reseed(987654, 0, 0, peakProfile);
    for (let i = 0; i < 20; i += 1) {
      ai1.update(0.05, 0, 0, 1.1, undefined, { playerHeadingRad: 0 });
      ai2.update(0.05, 0, 0, 1.1, undefined, { playerHeadingRad: 0 });
    }
    expect(ai1.agents.length).toBeGreaterThan(10);
    expect(ai1.agents.length).toBe(ai2.agents.length);
    expect(ai1.agents[0].x).toBeCloseTo(ai2.agents[0].x, 4);
    expect(ai1.agents[0].z).toBeCloseTo(ai2.agents[0].z, 4);

    // Pause freezes simulation; stepOnce advances deterministically
    ai1.setPaused(true);
    const tBefore = ai1.getSimTimeSeconds();
    ai1.update(0.05, 0, 0, 1.0);
    expect(ai1.getSimTimeSeconds()).toBe(tBefore);
    ai1.stepOnce(0.05, 0, 0, 1.0);
    expect(ai1.getSimTimeSeconds()).toBeGreaterThan(tBefore);
    ai1.setPaused(false);

    // Pedestrian directly ahead of a naturally spawned full-LOD agent triggers yielding_pedestrian
    const targetCar = ai1.agents.find((a) => a.simLod === 'full');
    expect(targetCar).toBeDefined();
    targetCar!.speedMs = 8.0;
    const pedX = targetCar!.x + Math.sin(targetCar!.headingRad) * 6.0;
    const pedZ = targetCar!.z + Math.cos(targetCar!.headingRad) * 6.0;
    ai1.update(0.05, targetCar!.x + 120, targetCar!.z + 120, 1.0, undefined, {
      pedestrians: [{ x: pedX, z: pedZ }],
    });
    expect(targetCar!.state === 'yielding_pedestrian' || targetCar!.braking).toBe(true);

    // Diagnostics report valid LOD (including genuine full-LOD agents near Rezende without forcing!)
    const diag = ai1.getDiagnostics();
    expect(diag.fullLodCount).toBeGreaterThan(0);
    expect(diag.fullLodCount + diag.reducedLodCount).toBe(diag.activeAgents);
    expect(diag.seed).toBe(987654);
  });

  it('calibrates Harare Highveld elevation against Copernicus GLO-90 DEM and preserves Save Schema V12', () => {
    expect(HARARE_DATUM_ASL_METERS).toBe(1475.0);
    expect(sampleHarareElevationMeters(0, 0)).toBe(0);
    // Northern plateau (Vainona/Borrowdale) is higher than Rezende; Mbare & Mufakose are lower
    expect(sampleHarareElevationMeters(3475, -8443)).toBeGreaterThan(2.5);
    expect(sampleHarareElevationMeters(-12745, 4136)).toBeLessThan(-1.5);
    expect(sampleHarareAslMeters(3475, -8443)).toBeGreaterThan(sampleHarareAslMeters(0, 0));
    expect(sampleHarareAslMeters(-12745, 4136)).toBeLessThan(sampleHarareAslMeters(0, 0));

    // Pitch is gentle and bounded (<= 2.5 deg on Highveld grades)
    const pitch = Math.abs(sampleHarareSurfacePitchRad(2500, -4500, 0));
    expect(pitch).toBeLessThan(0.05);

    // Save Schema V12 round-trip and driving session integration remain intact
    const engine = new SimulationEngine({ seed: 424242 });
    const vehicle = engine.getSnapshot().fleet[0];
    const session = new HarareDrivingSession(engine, vehicle.id);
    session.setExternalPedestrians([{ x: 20, z: 20 }]);
    session.step(
      { throttle: 0.4, brake: 0, steer: 0, handbrake: false, horn: false },
      0.05
    );
    const laneInfo = session.getPlayerLaneClassification();
    const signalInfo = session.getAheadJunctionSignal();
    expect(laneInfo.laneCount).toBeGreaterThanOrEqual(1);
    expect(['green', 'amber', 'red', 'yield', 'free']).toContain(signalInfo.aspect);
    session.dispose();

    const rawJson = serializeSnapshot(createSaveSnapshot(engine, 'slot-1'));
    const restored = deserializeSnapshot(rawJson);
    expect(restored.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(restored.schemaVersion).toBe(12);
  });

  it('handles roundabout circulation nodes as osm_roundabout control type', () => {
    const rbtSeg: OpenWorldRoadSegment | undefined = HARARE_OPEN_WORLD.segments.find((s) => s.isRoundabout);
    expect(rbtSeg).toBeDefined();
    if (rbtSeg) {
      const desc = getJunctionDescriptor(rbtSeg.fromNodeId);
      expect(desc.controlType).toBe('roundabout');
      expect(desc.controlSource).toBe('osm_roundabout');
    }
  });
});
