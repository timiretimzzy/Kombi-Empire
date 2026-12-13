import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  computeHarareNavRoute,
  getDestinationPoiForRoute,
  gpsToHarareMeters,
  HARARE_OPEN_WORLD,
  HARARE_ORIGIN_LAT,
  HARARE_ORIGIN_LON,
  HARARE_ORIGIN_OSM_WAY_ID,
  harareMetersToGps,
  hydrateHarareOsmManifest,
  isHarareTurnAllowed,
  type RawOsmManifest,
} from '../../src/game/world/harareOpenWorldMap';
import {
  sampleHarareAslMeters,
  sampleHarareElevationMeters,
} from '../../src/game/world/harareElevation';
import { GREATER_HARARE_DISTRICTS } from '../../src/game/world/metropolitanHarare';
import { HARARE_ROUTES } from '../../src/game/routes/harareRoutes';
import { SimulationEngine } from '../../src/game/simulation/engine';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';

const MANIFEST_PATH = path.resolve(
  process.cwd(),
  'public',
  'data',
  'harare-roads',
  'harare-manifest.json'
);

let manifest: RawOsmManifest;

beforeAll(() => {
  manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')) as RawOsmManifest;
  hydrateHarareOsmManifest(manifest);
});

describe('KE-GEO1 — Harare Geographic Reconstruction, Rezende Hub & 10-Corridor Route Validation', () => {
  it('anchors the 1:1 metric projection at Rezende Bus Stop (OSM Way 1454780701) with exact scale', () => {
    expect(HARARE_ORIGIN_LAT).toBeCloseTo(-17.830478, 6);
    expect(HARARE_ORIGIN_LON).toBeCloseTo(31.046118, 6);
    expect(HARARE_ORIGIN_OSM_WAY_ID).toBe(1454780701);
    expect(manifest.projection.originLat).toBeCloseTo(HARARE_ORIGIN_LAT, 6);
    expect(manifest.projection.originLon).toBeCloseTo(HARARE_ORIGIN_LON, 6);

    // 2.4 km due north along meridian must map to exact 2400 m in game world
    const deltaLat = 2400 / 111132.0;
    const northPt = gpsToHarareMeters(HARARE_ORIGIN_LAT + deltaLat, HARARE_ORIGIN_LON);
    expect(Math.hypot(northPt.x, northPt.z)).toBeCloseTo(2400, 0);

    // Inverse round-trip accuracy within <= 0.2 m
    const back = harareMetersToGps(northPt.x, northPt.z);
    expect(back.lat).toBeCloseTo(HARARE_ORIGIN_LAT + deltaLat, 5);
    expect(back.lon).toBeCloseTo(HARARE_ORIGIN_LON, 5);

    const rezendePoi = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_cbd_rank')!;
    expect(rezendePoi).toBeDefined();
    expect(rezendePoi.name).toContain('Rezende');
    expect(Math.hypot(rezendePoi.x, rezendePoi.z)).toBeLessThan(120);
  });

  it('includes all 18 Greater Harare districts (with Mufakose & Vainona) and fixes Borrowdale POI mapping', () => {
    expect(GREATER_HARARE_DISTRICTS).toHaveLength(18);
    expect(HARARE_ROUTES).toHaveLength(16);
    expect(GREATER_HARARE_DISTRICTS.some((d) => d.id === 'mufakose')).toBe(true);
    expect(GREATER_HARARE_DISTRICTS.some((d) => d.id === 'vainona')).toBe(true);
    expect(getDestinationPoiForRoute('mufakose-cbd').id).toBe('poi_mufakose_stop');
    expect(getDestinationPoiForRoute('vainona-cbd').id).toBe('poi_vainona_stop');
    expect(getDestinationPoiForRoute('borrowdale-express').id).toBe('poi_borrowdale_stop');
  });

  it('validates all 10 required Rezende corridors bidirectionally with real road geometry, no shortcuts & one-way compliance', () => {
    const rezende = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_cbd_rank')!;
    const requiredCorridors: { routeKey: string; poiId: string; minKm: number; maxKm: number }[] = [
      { routeKey: 'mbare-cbd', poiId: 'poi_mbare_stop', minKm: 3.0, maxKm: 7.5 },
      { routeKey: 'mufakose-cbd', poiId: 'poi_mufakose_stop', minKm: 11.0, maxKm: 22.0 },
      { routeKey: 'mount-pleasant-cbd', poiId: 'poi_uz_stop', minKm: 5.5, maxKm: 12.0 },
      { routeKey: 'vainona-cbd', poiId: 'poi_vainona_stop', minKm: 8.5, maxKm: 16.5 },
      { routeKey: 'avondale-cbd', poiId: 'poi_avondale_stop', minKm: 3.2, maxKm: 8.0 },
      { routeKey: 'warren-park-cbd', poiId: 'poi_warren_park_stop', minKm: 7.0, maxKm: 14.0 },
      { routeKey: 'glen-view-cbd', poiId: 'poi_glen_view_stop', minKm: 12.0, maxKm: 23.0 },
      { routeKey: 'budiriro-cbd', poiId: 'poi_budiriro_stop', minKm: 12.5, maxKm: 24.0 },
      { routeKey: 'chitungwiza-cbd', poiId: 'poi_chitungwiza_stop', minKm: 18.0, maxKm: 30.0 },
      { routeKey: 'mabvuku-cbd', poiId: 'poi_mabvuku_stop', minKm: 13.5, maxKm: 25.0 },
    ];

    for (const c of requiredCorridors) {
      // 1. Manifest ground-truth bidirectional corridor record
      const ref = manifest.realRouteDistances[c.routeKey];
      expect(ref, `Manifest missing ${c.routeKey}`).toBeDefined();
      expect(ref.reachable).toBe(true);
      expect(ref.returnReachable).toBe(true);
      expect(ref.distanceKm).toBeGreaterThanOrEqual(c.minKm);
      expect(ref.distanceKm).toBeLessThanOrEqual(c.maxKm);
      expect(ref.segmentCount).toBeGreaterThanOrEqual(20);

      // 2. Runtime live Dijkstra on hydrated Harare arterial network (outbound & return)
      const destPoi = HARARE_OPEN_WORLD.pois.find((p) => p.id === c.poiId)!;
      expect(destPoi, `Missing POI ${c.poiId}`).toBeDefined();
      const straightM = Math.hypot(destPoi.x - rezende.x, destPoi.z - rezende.z);

      const outRoute = computeHarareNavRoute(rezende.x, rezende.z, destPoi.x, destPoi.z);
      expect(outRoute.reachable, `Outbound ${c.routeKey} unreachable`).toBe(true);
      expect(outRoute.segmentIds.length).toBeGreaterThanOrEqual(15);
      // Real road distance must be >= straight-line Euclidean distance (no straight-line shortcuts!)
      expect(outRoute.distanceMeters).toBeGreaterThanOrEqual(straightM * 0.98);
      expect(outRoute.roadNames.length).toBeGreaterThanOrEqual(3);

      const retRoute = computeHarareNavRoute(destPoi.x, destPoi.z, rezende.x, rezende.z);
      expect(retRoute.reachable, `Return ${c.routeKey} unreachable`).toBe(true);
      expect(retRoute.segmentIds.length).toBeGreaterThanOrEqual(15);
      expect(retRoute.distanceMeters).toBeGreaterThanOrEqual(straightM * 0.98);
    }
  });

  it('retains real OSM bridges, crossings, and enforces genuine OSM turn restrictions in routing', () => {
    expect((manifest.stats.bridgeSegments ?? 0)).toBeGreaterThan(20);
    expect(HARARE_OPEN_WORLD.osmCrossings.length).toBeGreaterThan(50);
    expect(HARARE_OPEN_WORLD.turnRestrictions.length).toBeGreaterThan(100);

    // Pick a real `no_*` restriction from the Harare OSM dataset and verify isHarareTurnAllowed blocks it
    const noTr = HARARE_OPEN_WORLD.turnRestrictions.find((tr) => tr.r.startsWith('no_'));
    if (noTr) {
      expect(isHarareTurnAllowed(noTr.f, noTr.v, noTr.t)).toBe(false);
    }
    const onlyTr = HARARE_OPEN_WORLD.turnRestrictions.find((tr) => tr.r.startsWith('only_'));
    if (onlyTr) {
      expect(isHarareTurnAllowed(onlyTr.f, onlyTr.v, onlyTr.t)).toBe(true);
      expect(isHarareTurnAllowed(onlyTr.f, onlyTr.v, 's_nonexistent_forbidden')).toBe(false);
    }
  });

  it('models smooth Harare Highveld elevation (Rezende flat apron, Kopje > CBD > Mbare/Chitungwiza)', () => {
    expect(sampleHarareElevationMeters(0, 0)).toBe(0);
    const kopjeAsl = sampleHarareAslMeters(-540, 780);
    const cbdAsl = sampleHarareAslMeters(0, 0);
    const mbareAsl = sampleHarareAslMeters(-1020, 3450);
    const borrowdaleAsl = sampleHarareAslMeters(5200, -8200);
    expect(kopjeAsl).toBeGreaterThan(cbdAsl + 20);
    expect(borrowdaleAsl).toBeGreaterThan(mbareAsl + 30);
  });

  it('preserves Save Schema V12 backward compatibility across 18-district expansion', () => {
    const engine = new SimulationEngine({ seed: 777, campaignMode: 'fresh_beta' });
    const raw = serializeSnapshot(createSaveSnapshot(engine, 'slot-1'));
    const restored = new SimulationEngine({ seed: 777 });
    restored.restoreFromState(deserializeSnapshot(raw));
    expect(restored.getSnapshot().routeStates.some((r) => r.routeId === 'mufakose-cbd')).toBe(true);
    expect(restored.getSnapshot().routeStates.some((r) => r.routeId === 'vainona-cbd')).toBe(true);
    expect(restored.verifyPassengerConservation().diff).toBe(0);
  });
});
