import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { HarareOpenWorldTrafficAI } from '../../src/game/driving/openWorldTraffic';
import {
  createWorldActivityProfile,
  deterministicTrafficSeed,
  isHeavyTrafficKind,
  pickTrafficKind,
  resolveCongestionBand,
  resolveHourBucket,
  resolveTrafficProfile,
  resolveWeatherBandFromRain,
} from '../../src/game/driving/trafficProfiles';
import {
  PolicePatrolSimulation,
  deterministicPatrolSeed,
  getPatrolSources,
} from '../../src/game/driving/policePatrolSimulation';
import {
  MOBILE_PATROL_MIN_PRESENCE,
  observeSpeedEnforcement,
  createInitialSpeedEnforcementState,
} from '../../src/game/driving/speedEnforcement';
import {
  HARARE_OPEN_WORLD,
  getHarareRoadSegmentsInRect,
  getNeededHarareSectorDescriptors,
  hydrateHarareOsmManifest,
  ingestHarareOsmSector,
  type RawOsmManifest,
  type RawOsmSectorFile,
} from '../../src/game/world/harareOpenWorldMap';

const HARARE_DATA_DIR = path.resolve(process.cwd(), 'public', 'data', 'harare-roads');

function hydrateSectors(points: Array<[number, number]>): void {
  for (const [x, z] of points) {
    for (const desc of getNeededHarareSectorDescriptors(x, z, 1800)) {
      const secPath = path.join(HARARE_DATA_DIR, 'sectors', desc.file);
      if (!fs.existsSync(secPath)) continue;
      ingestHarareOsmSector(JSON.parse(fs.readFileSync(secPath, 'utf8')) as RawOsmSectorFile);
    }
  }
}

describe('KE-LIFE1 Lane B — traffic profiles', () => {
  it('resolves deterministic hour/weather/congestion buckets', () => {
    expect(resolveHourBucket(6 * 60)).toBe('dawn');
    expect(resolveHourBucket(8 * 60 + 30)).toBe('morning_peak');
    expect(resolveHourBucket(12 * 60)).toBe('midday');
    expect(resolveHourBucket(16 * 60)).toBe('afternoon');
    expect(resolveHourBucket(18 * 60)).toBe('evening_peak');
    expect(resolveHourBucket(23 * 60)).toBe('night');
    expect(resolveHourBucket(-30)).toBe(resolveHourBucket(1410));

    expect(resolveWeatherBandFromRain(false)).toBe('dry');
    expect(resolveWeatherBandFromRain(true, 0.2)).toBe('light_rain');
    expect(resolveWeatherBandFromRain(true, 0.8)).toBe('heavy_rain');

    expect(resolveCongestionBand(0.7)).toBe('quiet');
    expect(resolveCongestionBand(1.0)).toBe('moderate');
    expect(resolveCongestionBand(1.6)).toBe('heavy');
  });

  it('produces bounded, district/time/weather-dependent traffic profiles', () => {
    const cbdPeak = resolveTrafficProfile({
      districtId: 'cbd',
      hourBucket: 'morning_peak',
      weather: 'dry',
      congestion: 'heavy',
      baseMaxAgents: 42,
    });
    const borrowdaleNightRain = resolveTrafficProfile({
      districtId: 'borrowdale',
      hourBucket: 'night',
      weather: 'heavy_rain',
      congestion: 'quiet',
      baseMaxAgents: 42,
    });

    for (const profile of [cbdPeak, borrowdaleNightRain]) {
      expect(profile.maxAgents).toBeGreaterThanOrEqual(8);
      expect(profile.maxAgents).toBeLessThanOrEqual(72);
      expect(profile.targetAgents).toBeGreaterThanOrEqual(6);
      expect(profile.targetAgents).toBeLessThanOrEqual(profile.maxAgents);
      expect(profile.speedFactor).toBeGreaterThanOrEqual(0.55);
      expect(profile.speedFactor).toBeLessThanOrEqual(1.12);
      expect(profile.minSpawnClearanceM).toBeGreaterThanOrEqual(55);
      expect(profile.minSpawnSpacingM).toBeGreaterThanOrEqual(12);
      const mixTotal = Object.values(profile.mix).reduce((a, b) => a + b, 0);
      expect(mixTotal).toBeCloseTo(1, 6);
    }

    expect(cbdPeak.targetAgents).toBeGreaterThan(borrowdaleNightRain.targetAgents);
    expect(cbdPeak.speedFactor).toBeLessThan(borrowdaleNightRain.speedFactor + 0.4);
    expect(borrowdaleNightRain.mix.civ_isuzu_truck).toBeLessThan(cbdPeak.mix.civ_isuzu_truck + 0.2);
  });

  it('builds deterministic world activity profiles and traffic seeds', () => {
    const a = createWorldActivityProfile({
      districtId: 'mbare',
      minuteOfDay: 8 * 60,
      isRaining: false,
      congestionFactor: 1.4,
    });
    const b = createWorldActivityProfile({
      districtId: 'mbare',
      minuteOfDay: 8 * 60,
      isRaining: false,
      congestionFactor: 1.4,
    });
    expect(a).toEqual(b);
    expect(a.hourBucket).toBe('morning_peak');
    expect(a.congestion).toBe('heavy');

    const seedA = deterministicTrafficSeed({
      districtId: 'mbare',
      minuteOfDay: 480,
      weather: 'dry',
      congestion: 'heavy',
      salt: 1,
    });
    const seedB = deterministicTrafficSeed({
      districtId: 'mbare',
      minuteOfDay: 480,
      weather: 'dry',
      congestion: 'heavy',
      salt: 1,
    });
    const seedC = deterministicTrafficSeed({
      districtId: 'mbare',
      minuteOfDay: 481,
      weather: 'dry',
      congestion: 'heavy',
      salt: 1,
    });
    expect(seedA).toBe(seedB);
    expect(seedA).not.toBe(seedC);
  });

  it('picks vehicle kinds deterministically from profile mix', () => {
    const profile = resolveTrafficProfile({
      districtId: 'southerton',
      hourBucket: 'midday',
      weather: 'dry',
      congestion: 'moderate',
      baseMaxAgents: 42,
    });
    const picks = [0, 0.1, 0.2, 0.5, 0.8, 0.95, 1].map((r) => pickTrafficKind(r, profile));
    expect(picks).toEqual([0, 0.1, 0.2, 0.5, 0.8, 0.95, 1].map((r) => pickTrafficKind(r, profile)));
    expect(picks.every((k) => typeof k === 'string')).toBe(true);
    expect(isHeavyTrafficKind('civ_isuzu_truck')).toBe(true);
    expect(isHeavyTrafficKind('civ_zupco_bus')).toBe(true);
    expect(isHeavyTrafficKind('civ_toyota_vitz')).toBe(false);
  });
});

describe('KE-LIFE1 Lane B — open world traffic behavior', () => {
  beforeAll(() => {
    const manifestPath = path.join(HARARE_DATA_DIR, 'harare-manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);
    hydrateHarareOsmManifest(JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as RawOsmManifest);
    hydrateSectors([
      [0, 0],
      [-1100, 3200],
      [-3900, 4400],
      [5500, -8000],
    ]);
  });

  it('preserves exact no-profile traffic defaults before and after profile use', () => {
    const traffic = new HarareOpenWorldTrafficAI(4);
    expect(traffic.getActiveProfile()).toBeNull();
    expect(traffic.agents.length).toBeLessThanOrEqual(4);

    traffic.setTrafficProfile(
      resolveTrafficProfile({
        districtId: 'cbd',
        hourBucket: 'morning_peak',
        weather: 'dry',
        congestion: 'heavy',
        baseMaxAgents: 4,
      })
    );
    expect(traffic.getActiveProfile()).not.toBeNull();
    traffic.setTrafficProfile(null);
    expect(traffic.getActiveProfile()).toBeNull();

    traffic.seedInitialTraffic(0, 0);
    expect(traffic.agents.length).toBeLessThanOrEqual(4);
  });

  it('respects spawn safety, one-way rules, and density caps under profiles', () => {
    const traffic = new HarareOpenWorldTrafficAI(42);
    const profile = resolveTrafficProfile({
      districtId: 'cbd',
      hourBucket: 'morning_peak',
      weather: 'dry',
      congestion: 'heavy',
      baseMaxAgents: 42,
    });
    traffic.seedInitialTraffic(0, 0, profile);

    expect(traffic.agents.length).toBeGreaterThan(10);
    expect(traffic.agents.length).toBeLessThanOrEqual(profile.maxAgents);

    for (const agent of traffic.agents) {
      expect(Math.hypot(agent.x, agent.z)).toBeGreaterThanOrEqual(profile.minSpawnClearanceM - 0.01);
      const seg = HARARE_OPEN_WORLD.segmentsById.get(agent.segmentId);
      expect(seg).toBeDefined();
      if (seg?.oneway) expect(agent.reverse).toBe(false);
      if (isHeavyTrafficKind(agent.kind)) {
        expect(seg!.widthMeters).toBeGreaterThanOrEqual(7.8);
      }
    }

    // No overlapping spawns within profile spacing.
    for (let i = 0; i < traffic.agents.length; i += 1) {
      for (let j = i + 1; j < traffic.agents.length; j += 1) {
        const a = traffic.agents[i];
        const b = traffic.agents[j];
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(profile.minSpawnSpacingM - 0.01);
      }
    }
  });

  it('remains deterministic for same seed/profile inputs and keeps agents away from player', () => {
    const profile = resolveTrafficProfile({
      districtId: 'avondale',
      hourBucket: 'midday',
      weather: 'dry',
      congestion: 'moderate',
      baseMaxAgents: 30,
    });
    const t1 = new HarareOpenWorldTrafficAI(30);
    const t2 = new HarareOpenWorldTrafficAI(30);
    t1.seedInitialTraffic(100, -200, profile);
    t2.seedInitialTraffic(100, -200, profile);
    expect(t1.agents.length).toBe(t2.agents.length);
    for (let i = 0; i < t1.agents.length; i += 1) {
      expect(t1.agents[i]).toEqual(t2.agents[i]);
    }

    for (let step = 0; step < 60; step += 1) {
      t1.update(1 / 30, 100, -200, 1.0, profile);
      t2.update(1 / 30, 100, -200, 1.0, profile);
    }
    expect(t1.agents.length).toBe(t2.agents.length);
    for (let i = 0; i < t1.agents.length; i += 1) {
      expect(t1.agents[i].segmentId).toBe(t2.agents[i].segmentId);
      expect(t1.agents[i].x).toBeCloseTo(t2.agents[i].x, 6);
      expect(t1.agents[i].z).toBeCloseTo(t2.agents[i].z, 6);
      expect(Math.hypot(t1.agents[i].x - 100, t1.agents[i].z - -200)).toBeGreaterThan(10);
    }
  });

  it('never relocates/spawns agents in front of player clearance radius', () => {
    const traffic = new HarareOpenWorldTrafficAI(24);
    const profile = resolveTrafficProfile({
      districtId: 'cbd',
      hourBucket: 'afternoon',
      weather: 'light_rain',
      congestion: 'moderate',
      baseMaxAgents: 24,
    });
    traffic.seedInitialTraffic(0, 0, profile);

    for (const agent of traffic.agents) {
      expect(Math.hypot(agent.x, agent.z)).toBeGreaterThanOrEqual(profile.minSpawnClearanceM - 0.01);
    }

    for (let step = 0; step < 160; step += 1) {
      const px = step * 3;
      const pz = 0;
      const prev = traffic.agents.map((a) => ({ x: a.x, z: a.z, id: a.id }));
      traffic.update(1 / 20, px, pz, 1.0, profile);
      for (let i = 0; i < traffic.agents.length; i += 1) {
        const agent = traffic.agents[i];
        const before = prev[i];
        const jumped = Math.hypot(agent.x - before.x, agent.z - before.z) > 60;
        if (jumped) {
          // Relocation/spawn must never pop near the player.
          expect(Math.hypot(agent.x - px, agent.z - pz)).toBeGreaterThanOrEqual(85);
        }
        const seg = HARARE_OPEN_WORLD.segmentsById.get(agent.segmentId);
        if (seg?.oneway) expect(agent.reverse).toBe(false);
      }
    }
  });
});

describe('KE-LIFE1 Lane B — police patrol simulation', () => {
  beforeAll(() => {
    if (!HARARE_OPEN_WORLD.osmHydrated) {
      const manifestPath = path.join(HARARE_DATA_DIR, 'harare-manifest.json');
      hydrateHarareOsmManifest(JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as RawOsmManifest);
    }
    hydrateSectors([[0, 0], [-1100, 3200]]);
  });

  it('creates bounded, deterministic patrol lifecycles and pooling', () => {
    const profile = createWorldActivityProfile({
      districtId: 'cbd',
      minuteOfDay: 8 * 60,
      isRaining: false,
      congestionFactor: 1.3,
      enforcementPresence: 0.85,
    });
    const simA = new PolicePatrolSimulation({ maxPatrols: 6, seed: 1234 });
    const simB = new PolicePatrolSimulation({ maxPatrols: 6, seed: 1234 });
    const anchors = getHarareRoadSegmentsInRect(-800, 800, -800, 800)
      .filter((s) => s.lengthMeters > 40)
      .slice(0, 80)
      .map((s) => {
        const a = s.points[0];
        const b = s.points[1];
        return { x: a.x, z: a.z, headingRad: Math.atan2(b.x - a.x, b.z - a.z) };
      });

    for (let i = 0; i < 180; i += 1) {
      const input = {
        dt: 1 / 10,
        playerX: 0,
        playerZ: 0,
        districtId: 'cbd' as const,
        activity: { enforcementPresence: profile.enforcementPresence, hourBucket: profile.hourBucket, congestion: profile.congestion },
        roadAnchors: anchors,
      };
      simA.update(input);
      simB.update(input);
    }

    const activeA = simA.getActivePatrols();
    const activeB = simB.getActivePatrols();
    expect(activeA.length).toBeGreaterThan(0);
    expect(activeA.length).toBeLessThanOrEqual(6);
    expect(activeA.length).toBe(activeB.length);
    for (let i = 0; i < activeA.length; i += 1) {
      expect(activeA[i].slotIndex).toBe(activeB[i].slotIndex);
      expect(activeA[i].x).toBeCloseTo(activeB[i].x, 6);
      expect(activeA[i].z).toBeCloseTo(activeB[i].z, 6);
      expect(activeA[i].lifeSec).toBeGreaterThan(0);
      expect(activeA[i].maxLifeSec).toBeGreaterThanOrEqual(18);
      expect(activeA[i].maxLifeSec).toBeLessThanOrEqual(45);
    }

    // Pooling: slot array stays fixed size.
    expect(simA.agents.length).toBe(6);
    const slotIds = new Set(simA.agents.map((a) => a.slotIndex));
    expect(slotIds.size).toBe(6);
  });

  it('scales presence by district/time activity and exposes observation sources', () => {
    const high = new PolicePatrolSimulation({ maxPatrols: 6, seed: 77 });
    const low = new PolicePatrolSimulation({ maxPatrols: 6, seed: 77 });
    const anchors = [{ x: 120, z: 0, headingRad: 0 }, { x: -120, z: 0, headingRad: Math.PI }, { x: 0, z: 120, headingRad: 1.5 }];
    for (let i = 0; i < 30; i += 1) {
      high.update({
        dt: 0.5,
        playerX: 0,
        playerZ: 0,
        districtId: 'mbare',
        activity: { enforcementPresence: 0.9, hourBucket: 'evening_peak', congestion: 'heavy' },
        roadAnchors: anchors,
      });
      low.update({
        dt: 0.5,
        playerX: 0,
        playerZ: 0,
        districtId: 'borrowdale',
        activity: { enforcementPresence: 0.1, hourBucket: 'night', congestion: 'quiet' },
        roadAnchors: anchors,
      });
    }
    expect(high.getActivePatrols().length).toBeGreaterThan(low.getActivePatrols().length);

    const sources = getPatrolSources(high.getActivePatrols());
    expect(sources.length).toBe(high.getActivePatrols().length);
    for (const source of sources) {
      expect(source.kind).toBe('mobile_patrol');
      expect(source.id).toContain('zrp_mobile_');
      expect(source.name).toContain('ZRP Patrol');
    }
  });

  it('produces observation candidates compatible with observeSpeedEnforcement without creating fines', () => {
    const sim = new PolicePatrolSimulation({ maxPatrols: 4, seed: 909 });
    sim.update({
      dt: 1,
      playerX: 0,
      playerZ: 0,
      districtId: 'cbd',
      activity: { enforcementPresence: 0.9, hourBucket: 'morning_peak', congestion: 'heavy' },
      roadAnchors: [{ x: 10, z: 0, headingRad: 0 }],
    });
    const active = sim.getActivePatrols();
    expect(active.length).toBeGreaterThan(0);

    const candidates = sim.getObservationCandidates(active[0].x, active[0].z, { enforcementPresence: 0.9 });
    expect(candidates.length).toBeGreaterThan(0);
    const candidate = candidates[0];
    expect(candidate.source.kind).toBe('mobile_patrol');
    expect(candidate.activity.enforcementPresence).toBeGreaterThanOrEqual(MOBILE_PATROL_MIN_PRESENCE);

    const state = createInitialSpeedEnforcementState();
    const decision = observeSpeedEnforcement({
      state,
      source: candidate.source,
      speedKmh: 90,
      speedLimitKmh: 60,
      elapsedSeconds: 0,
      activity: candidate.activity,
    });
    expect(decision === null || decision.kind === 'caution' || decision.kind === 'citation').toBe(true);
    // No automatic fine creation in this module: only decision object returned by Lane A contract.
    if (decision) expect(['caution', 'citation']).toContain(decision.kind);
  });

  it('deterministic patrol seeds are stable', () => {
    expect(deterministicPatrolSeed('cbd', 480, 1)).toBe(deterministicPatrolSeed('cbd', 480, 1));
    expect(deterministicPatrolSeed('cbd', 480, 1)).not.toBe(deterministicPatrolSeed('cbd', 481, 1));
    expect(deterministicPatrolSeed('cbd', 480, 1)).not.toBe(deterministicPatrolSeed('mbare', 480, 1));
  });
});
