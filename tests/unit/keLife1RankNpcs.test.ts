import { describe, expect, it } from 'vitest';
import {
  isRankNpcOneWaySafe,
  RANK_NPC_ROLES,
  RankNpcSimulation,
  type RankNpcAgent,
  type RankNpcRoadSample,
} from '../../src/game/driving/rankNpcSimulation';
import type { WorldActivityProfile } from '../../src/game/driving/worldActivityTypes';
import { createSaveSnapshot, serializeSnapshot } from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';
import type { HararePoiKind, HarareWorldPoi } from '../../src/game/world/harareOpenWorldMap';

function makePoi(
  id: string,
  kind: HararePoiKind,
  x: number,
  z: number,
  radiusMeters = 26
): HarareWorldPoi {
  return {
    id,
    kind,
    name: id,
    districtId: 'cbd',
    x,
    z,
    headingRad: 0,
    radiusMeters,
  };
}

/** Open-space sampler: no road correction needed for density/determinism tests. */
function openSampler(): (x: number, z: number) => RankNpcRoadSample {
  return () => ({
    onRoad: false,
    onShoulder: false,
    oneway: false,
    widthMeters: 14,
    pointOnCenterline: { x: 0, z: 0 },
    tangent: { x: 1, z: 0 },
    signedLateralOffset: 100,
  });
}

/**
 * One-way eastbound road through (centerX, centerZ). Positive `x` is travel
 * direction, so the legal LEFT lane is z < centerZ and the NPC footpath is z > centerZ.
 */
function oneWaySamplerAt(centerX: number, centerZ: number): (x: number, z: number) => RankNpcRoadSample {
  return (_x, z) => ({
    onRoad: true,
    onShoulder: false,
    oneway: true,
    widthMeters: 14,
    pointOnCenterline: { x: centerX, z: centerZ },
    tangent: { x: 1, z: 0 },
    signedLateralOffset: -(z - centerZ),
  });
}

function profile(overrides: Partial<WorldActivityProfile> = {}): WorldActivityProfile {
  return {
    districtId: 'cbd',
    minuteOfDay: 480,
    hourBucket: 'morning_peak',
    weather: 'dry',
    congestion: 'moderate',
    rankActivity: 0.85,
    streetActivity: 0.85,
    enforcementPresence: 0.85,
    ...overrides,
  };
}

function snapshotAgents(agents: readonly RankNpcAgent[]) {
  return agents.map((a) => ({
    id: a.id,
    role: a.role,
    activity: a.activity,
    anchorId: a.anchorId,
    slot: a.slot,
    x: Number(a.x.toFixed(6)),
    z: Number(a.z.toFixed(6)),
    headingRad: Number(a.headingRad.toFixed(6)),
    speedMs: Number(a.speedMs.toFixed(6)),
    phase01: Number(a.phase01.toFixed(6)),
    rngState: a.rngState,
  }));
}

/**
 * The serializer stamps `savedAtIso` with `new Date()` on every call, so only
 * that volatile field is normalised; every other Save V12 byte is compared.
 */
function deterministicSaveString(engine: SimulationEngine, slotId: string): string {
  const snapshot = createSaveSnapshot(engine, slotId);
  return serializeSnapshot({ ...snapshot, savedAtIso: 'normalized-for-test' });
}

const MARKET_POIS = [
  makePoi('poi_cbd_rank', 'rank_bay', 60, 0),
  makePoi('poi_zrp_mazorodze', 'zrp_checkpoint', -60, 0),
  makePoi('poi_fuel_cbd', 'fuel_station', 0, -60),
];

describe('KE-LIFE1 Lane F — Rank/commercial street-life simulation', () => {
  it('keeps bounded counts by district activity and emits all five roles', () => {
    const player = { x: 0, z: 0, headingRad: Math.PI / 2 };
    const busy = new RankNpcSimulation({
      seed: 991,
      maxAgents: 48,
      pois: MARKET_POIS,
      roadSampler: openSampler(),
    });
    busy.update(0.016, player, profile());

    expect(busy.activeCount).toBeGreaterThan(8);
    expect(busy.activeCount).toBeLessThanOrEqual(48);
    const roles = new Set(busy.active.map((a) => a.role));
    for (const role of RANK_NPC_ROLES) {
      expect(roles.has(role), `missing role ${role}`).toBe(true);
    }
    expect(busy.active.every((a) => Number.isFinite(a.x) && Number.isFinite(a.z))).toBe(true);
    expect(busy.active.every((a) => ['idle', 'walking', 'serving', 'patrolling'].includes(a.activity))).toBe(true);

    const quiet = new RankNpcSimulation({
      seed: 991,
      maxAgents: 48,
      pois: MARKET_POIS,
      roadSampler: openSampler(),
    });
    quiet.update(0.016, player, profile({
      hourBucket: 'night',
      weather: 'heavy_rain',
      congestion: 'quiet',
      rankActivity: 0.08,
      streetActivity: 0.06,
      enforcementPresence: 0.05,
    }));
    expect(quiet.activeCount).toBeLessThan(busy.activeCount);

    const capped = new RankNpcSimulation({
      seed: 991,
      maxAgents: 6,
      pois: MARKET_POIS,
      roadSampler: openSampler(),
    });
    capped.update(0.016, player, profile());
    expect(capped.activeCount).toBeLessThanOrEqual(6);
  });

  it('is fully deterministic for a given seed, player path and activity profile', () => {
    const player = { x: 12, z: -8, headingRad: 2.1 };
    const run = (seed: number) => {
      const sim = new RankNpcSimulation({
        seed,
        pois: MARKET_POIS,
        maxAgents: 40,
        roadSampler: openSampler(),
      });
      const frames = [];
      for (let i = 0; i < 12; i += 1) {
        sim.update(0.025, { ...player, x: player.x + i * 0.4 }, profile());
        frames.push(snapshotAgents(sim.active));
      }
      return frames;
    };

    expect(run(20261129)).toEqual(run(20261129));
    expect(run(20261129)).not.toEqual(run(20261130));
  });

  it('activates only rank/POI anchors inside the player activation radius', () => {
    const pois = [
      makePoi('poi_near_rank', 'rank_bay', 70, 0),
      makePoi('poi_far_rank', 'rank_bay', 400, 0),
    ];
    const sim = new RankNpcSimulation({
      seed: 77,
      activationRadiusMeters: 150,
      retentionRadiusMeters: 220,
      pois,
      roadSampler: openSampler(),
    });

    sim.update(0.016, { x: 0, z: 0, headingRad: 0 }, profile());
    expect(sim.activeCount).toBeGreaterThan(0);
    expect(sim.active.every((a) => a.anchorId === 'poi_near_rank')).toBe(true);

    sim.update(0.016, { x: 400, z: 0, headingRad: 0 }, profile());
    expect(sim.activeCount).toBeGreaterThan(0);
    expect(sim.active.every((a) => a.anchorId === 'poi_far_rank')).toBe(true);
  });

  it('never spawns a person inside the player forward exclusion cone', () => {
    const pois = [
      makePoi('poi_ahead', 'bus_stop', 0, 25),
      makePoi('poi_behind', 'bus_stop', 0, -25),
    ];
    const sim = new RankNpcSimulation({
      seed: 404,
      frontClearanceMeters: 32,
      minPlayerDistanceMeters: 14,
      pois,
      roadSampler: openSampler(),
    });
    // headingRad = 0 => forward is +Z, i.e. straight at poi_ahead.
    sim.update(0.016, { x: 0, z: 0, headingRad: 0 }, profile());
    expect(sim.activeCount).toBeGreaterThan(0);

    for (const agent of sim.active) {
      const dx = agent.x;
      const dz = agent.z;
      const distance = Math.hypot(dx, dz);
      const forwardDot = distance > 1e-6 ? dz / distance : 0;
      expect(distance).toBeGreaterThanOrEqual(14);
      if (distance < 32) {
        expect(forwardDot).toBeLessThanOrEqual(0.4 + 1e-9);
      }
    }
  });

  it('places every NPC off the legal one-way carriageway using deterministic slot pooling', () => {
    const sampler = oneWaySamplerAt(100, 0);
    const pois = [makePoi('poi_oneway_rank', 'rank_bay', 100, 0)];
    const sim = new RankNpcSimulation({
      seed: 5150,
      pois,
      roadSampler: sampler,
      maxAgents: 40,
    });
    sim.update(0.016, { x: 0, z: 0, headingRad: Math.PI / 2 }, profile());

    expect(sim.activeCount).toBeGreaterThan(4);
    for (const agent of sim.active) {
      expect(isRankNpcOneWaySafe(agent.x, agent.z, sampler)).toBe(true);
      expect(agent.z).toBeGreaterThan(7.0); // south footpath, never the eastbound lane
    }
  });

  it('reuses pooled agents and spatial cells; disposal is complete and idempotent', () => {
    const sim = new RankNpcSimulation({
      seed: 808,
      pois: MARKET_POIS,
      roadSampler: openSampler(),
    });
    const player = { x: 0, z: 0, headingRad: Math.PI / 2 };

    sim.update(0.016, player, profile());
    const first = [...sim.active];
    const poolSize = sim.poolSize;
    expect(first.length).toBeGreaterThan(6);
    expect(sim.getAgentsInRect(-100, 100, -100, 100)).toHaveLength(first.length);

    sim.update(0.016, player, profile({
      hourBucket: 'night',
      weather: 'heavy_rain',
      rankActivity: 0,
      streetActivity: 0,
      enforcementPresence: 0,
    }));
    expect(sim.activeCount).toBe(0);
    expect(sim.getAgentsInRect(-1000, 1000, -1000, 1000)).toHaveLength(0);

    sim.update(0.016, player, profile());
    expect(sim.poolSize).toBe(poolSize);
    expect(sim.active).toHaveLength(first.length);
    // Stable slot bindings reuse the exact same pooled objects on return.
    for (const original of first) {
      expect(sim.active).toContain(original);
    }

    sim.dispose();
    sim.dispose();
    expect(sim.activeCount).toBe(0);
    expect(sim.getAgentsInRect(-1000, 1000, -1000, 1000)).toHaveLength(0);
    sim.update(0.016, player, profile());
    expect(sim.activeCount).toBe(0);
  });

  it('does not read or mutate SimulationEngine cash, clock or Save V12 snapshots', () => {
    const engine = new SimulationEngine({ seed: 6060 });
    const beforeSave = deterministicSaveString(engine, 'lane-f-slot');
    const beforeSnapshot = JSON.stringify(engine.getSnapshot());
    const cashBefore = engine.getSnapshot().company.finances.cash;

    const sim = new RankNpcSimulation({
      pois: MARKET_POIS,
      roadSampler: openSampler(),
    });
    for (let i = 0; i < 30; i += 1) {
      sim.update(0.016, { x: 4 * i, z: -2 * i, headingRad: i * 0.1 }, profile());
    }
    sim.dispose();

    const afterSave = deterministicSaveString(engine, 'lane-f-slot');
    expect(afterSave).toBe(beforeSave);
    expect(JSON.stringify(engine.getSnapshot())).toBe(beforeSnapshot);
    expect(engine.getSnapshot().company.finances.cash).toBe(cashBefore);
  });
});
