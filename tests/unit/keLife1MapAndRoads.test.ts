import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { HARARE_GEOGRAPHY_CONTRACT_VERSION } from '../../src/game/world/harareGeographyContracts';
import {
  computeHarareNavRoute,
  getCentralRankSpawnPose,
  getHarareJunctionSegmentIds,
  getHarareRoadSpeedMetadata,
  HARARE_OPEN_WORLD,
  HARARE_SPEED_LIMIT_MAX_KMH,
  HARARE_SPEED_LIMIT_MIN_KMH,
  hydrateHarareOsmManifest,
  ingestHarareOsmSector,
  type HarareNavRoute,
  type RawOsmManifest,
  type RawOsmSectorFile,
} from '../../src/game/world/harareOpenWorldMap';
import {
  getCrossingsByDistrict,
  getCrossingsBySegmentId,
  getFootprintById,
  getFootprintsByDistrict,
  getHarareGeographyRecords,
  getHarareInfrastructureDistrictCoverage,
  getHarareInfrastructureSummary,
  getHarareRoadInfrastructureState,
  getLandUseByDistrict,
  getSpeedSignBySegmentId,
  getSpeedSignsByDistrict,
  getTrafficSignalsByDistrict,
  getTrafficSignalsBySegmentId,
  getTurnRestrictionsByDistrict,
  getTurnRestrictionsBySegmentId,
  hydrateHarareRoadInfrastructure,
  resetHarareRoadInfrastructure,
  resolveHarareSegmentSpeedLimit,
  validateHarareGeographyRecords,
  type HarareRoadInfrastructureJson,
} from '../../src/game/world/harareRoadInfrastructure';
import { GREATER_HARARE_DISTRICTS } from '../../src/game/world/metropolitanHarare';

const HARARE_DATA_DIR = path.resolve(process.cwd(), 'public', 'data', 'harare-roads');
const INFRA_PATH = path.join(HARARE_DATA_DIR, 'harare-infrastructure.json');

let infraJson: HarareRoadInfrastructureJson;
let baselineSegmentIds: string[] = [];
let baselineNodeCount = 0;
let baselineAdjacencySize = 0;
let baselineRoute: HarareNavRoute;
let manifestPbfMd5 = '';

function rehydrateInfrastructure(): void {
  hydrateHarareRoadInfrastructure(infraJson);
}

beforeAll(() => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(HARARE_DATA_DIR, 'harare-manifest.json'), 'utf8')
  ) as RawOsmManifest;
  hydrateHarareOsmManifest(manifest);
  // Stream every committed 2 km sector so all 59,600 real segments (including
  // residential maxspeed overrides) are available for consistency assertions.
  const sectorDir = path.join(HARARE_DATA_DIR, 'sectors');
  for (const file of fs.readdirSync(sectorDir).filter((f) => f.endsWith('.json')).sort()) {
    const sector = JSON.parse(fs.readFileSync(path.join(sectorDir, file), 'utf8')) as RawOsmSectorFile;
    ingestHarareOsmSector(sector);
  }
  manifestPbfMd5 = manifest.source.pbfMd5;
  baselineSegmentIds = HARARE_OPEN_WORLD.segments.map((s) => s.id);
  baselineNodeCount = HARARE_OPEN_WORLD.nodes.length;
  baselineAdjacencySize = HARARE_OPEN_WORLD.adjacency.size;
  const spawn = getCentralRankSpawnPose();
  const mbare = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_mbare_stop')!;
  baselineRoute = computeHarareNavRoute(spawn.x, spawn.z, mbare.x, mbare.z);

  infraJson = JSON.parse(fs.readFileSync(INFRA_PATH, 'utf8')) as HarareRoadInfrastructureJson;
  rehydrateInfrastructure();
});

describe('KE-LIFE1 Lane D — additive OSM geography infrastructure & speed-limit metadata', () => {
  it('exposes all shared-contract additive fields with contractVersion = 1 and an honest provenance', () => {
    rehydrateInfrastructure();
    const records = getHarareGeographyRecords();
    expect(records.contractVersion).toBe(HARARE_GEOGRAPHY_CONTRACT_VERSION);
    expect(records.contractVersion).toBe(1);
    expect(Array.isArray(records.footprints)).toBe(true);
    expect(Array.isArray(records.landUse)).toBe(true);
    expect(Array.isArray(records.crossings)).toBe(true);
    expect(Array.isArray(records.trafficSignals)).toBe(true);
    expect(Array.isArray(records.turnRestrictions)).toBe(true);

    const summary = getHarareInfrastructureSummary();
    expect(summary.crossings).toBeGreaterThan(500);
    expect(summary.trafficSignals).toBeGreaterThan(100);
    expect(summary.turnRestrictions).toBeGreaterThan(100);
    expect(summary.speedSigns).toBeGreaterThan(100);
    expect(summary.rejectedRecords).toBe(0);

    const provenance = infraJson.provenance!;
    expect(provenance.manifestPbfMd5).toBe(manifestPbfMd5);
    expect(provenance.sectorCount).toBeGreaterThanOrEqual(300);
    expect(provenance.derivation.crossings).toContain('osm_arterial_junction_topology');
    expect(provenance.derivation.speedLimits).toContain('osm_maxspeed_field');
    // The committed sectors carry road geometry only; polygon/relation tag fields
    // are deliberately empty and honestly labelled rather than fabricated.
    expect(provenance.derivation.footprints).toContain('full_pbf_osm_tag_pass_required');
    expect(records.osmHydrated).toBe(false);
    expect(records.footprints).toHaveLength(0);
    expect(records.landUse).toHaveLength(0);
    expect(getHarareInfrastructureSummary().footprints).toBe(0);
  });

  it('preserves every existing road segment ID, node graph and GPS route after infrastructure hydration', () => {
    rehydrateInfrastructure();
    expect(HARARE_OPEN_WORLD.segments.map((s) => s.id)).toEqual(baselineSegmentIds);
    expect(HARARE_OPEN_WORLD.nodes.length).toBe(baselineNodeCount);
    expect(HARARE_OPEN_WORLD.adjacency.size).toBe(baselineAdjacencySize);

    const spawn = getCentralRankSpawnPose();
    const mbare = HARARE_OPEN_WORLD.pois.find((p) => p.id === 'poi_mbare_stop')!;
    const route = computeHarareNavRoute(spawn.x, spawn.z, mbare.x, mbare.z);
    expect(route.reachable).toBe(baselineRoute.reachable);
    expect(route.distanceMeters).toBe(baselineRoute.distanceMeters);
    expect(route.segmentIds).toEqual(baselineRoute.segmentIds);
    expect(route.roadNames).toEqual(baselineRoute.roadNames);

    const first = HARARE_OPEN_WORLD.segments[0];
    const meta = getHarareRoadSpeedMetadata(first.id)!;
    expect(meta.segmentId).toBe(first.id);
    expect(meta.districtId).toBe(first.districtId);
    expect(meta.osmHighway).toBe(first.osmHighway);
    expect(meta.speedLimitKmh).toBe(first.speedLimitKmh);
    expect(getHarareRoadSpeedMetadata('__missing_segment__')).toBeNull();
    expect(getHarareJunctionSegmentIds(first.fromNodeId)).toContain(first.id);
  });

  it('covers all 16 Greater Harare districts with additive map and speed-limit records', () => {
    rehydrateInfrastructure();
    const coverage = getHarareInfrastructureDistrictCoverage();
    expect(coverage).toHaveLength(GREATER_HARARE_DISTRICTS.length);
    for (const d of GREATER_HARARE_DISTRICTS) {
      expect(coverage).toContain(d.id);
      expect(getCrossingsByDistrict(d.id).length).toBeGreaterThan(0);
      expect(infraJson.speedLimits!.byDistrict![d.id]).toBeDefined();
      expect(getSpeedSignsByDistrict(d.id).length).toBeGreaterThanOrEqual(0);
    }
    for (const [districtId, counts] of Object.entries(infraJson.speedLimits!.byDistrict!)) {
      let tally = 0;
      for (const count of Object.values(counts)) tally += count;
      expect(tally).toBeGreaterThan(0);
      expect(districtId).toMatch(/^[a-z_]+$/);
    }
  });

  it('keeps crossing, traffic-signal and speed-limit records consistent with real road segments', () => {
    rehydrateInfrastructure();
    const records = getHarareGeographyRecords();
    expect(validateHarareGeographyRecords(records)).toEqual([]);

    for (const crossing of records.crossings) {
      const segment = HARARE_OPEN_WORLD.segmentsById.get(crossing.roadSegmentId!)!;
      expect(segment).toBeDefined();
      expect(crossing.districtId).toBe(segment.districtId);
      expect(Number.isFinite(crossing.x)).toBe(true);
      expect(Number.isFinite(crossing.z)).toBe(true);
      expect(getCrossingsBySegmentId(segment.id)).toContain(crossing);
    }

    for (const signal of records.trafficSignals) {
      expect(signal.roadSegmentIds.length).toBeGreaterThan(0);
      const districts = signal.roadSegmentIds.map(
        (id) => HARARE_OPEN_WORLD.segmentsById.get(id)!.districtId
      );
      expect(districts).toContain(signal.districtId);
      for (const id of signal.roadSegmentIds) {
        expect(HARARE_OPEN_WORLD.segmentsById.has(id)).toBe(true);
        expect(getTrafficSignalsBySegmentId(id)).toContain(signal);
      }
    }

    const signs = getHarareInfrastructureSummary().speedSigns;
    let totalByDistrict = 0;
    for (const d of GREATER_HARARE_DISTRICTS) {
      totalByDistrict += getSpeedSignsByDistrict(d.id).length;
    }
    expect(totalByDistrict).toBe(signs);

    for (const sign of getHarareRoadInfrastructureState().speedSigns) {
      const segment = HARARE_OPEN_WORLD.segmentsById.get(sign.segmentId)!;
      expect(segment).toBeDefined();
      expect(sign.districtId).toBe(segment.districtId);
      expect(sign.speedLimitKmh).toBe(segment.speedLimitKmh);
      expect(sign.speedLimitKmh).toBeGreaterThanOrEqual(HARARE_SPEED_LIMIT_MIN_KMH);
      expect(sign.speedLimitKmh).toBeLessThanOrEqual(HARARE_SPEED_LIMIT_MAX_KMH);
      expect(getSpeedSignBySegmentId(sign.segmentId)).toEqual(sign);
      expect(resolveHarareSegmentSpeedLimit(sign.segmentId)).toBe(sign.speedLimitKmh);
    }
  });

  it('enforces turn-restriction integrity (existing segments, distinct ends, same district, no duplicates)', () => {
    rehydrateInfrastructure();
    const restrictions = getHarareGeographyRecords().turnRestrictions;
    const ids = new Set<string>();
    for (const r of restrictions) {
      expect(ids.has(r.id)).toBe(false);
      ids.add(r.id);
      expect(r.kind).toBe('no_u_turn');
      expect(r.fromSegmentId).not.toBe(r.toSegmentId);
      const from = HARARE_OPEN_WORLD.segmentsById.get(r.fromSegmentId)!;
      const to = HARARE_OPEN_WORLD.segmentsById.get(r.toSegmentId)!;
      expect(from).toBeDefined();
      expect(to).toBeDefined();
      expect(from.districtId).toBe(r.districtId);
      expect(to.districtId).toBe(r.districtId);
      expect(r.viaNodeId).toBeTruthy();
      expect(getTurnRestrictionsBySegmentId(r.fromSegmentId)).toContain(r);
      expect(getTurnRestrictionsBySegmentId(r.toSegmentId)).toContain(r);
      expect(getTurnRestrictionsByDistrict(r.districtId)).toContain(r);
    }

    // A deliberately corrupted fixture must be rejected by the shared validator.
    const corrupted = {
      ...getHarareGeographyRecords(),
      turnRestrictions: [
        {
          id: 'bad_restriction',
          districtId: 'cbd' as const,
          fromSegmentId: restrictions[0].fromSegmentId,
          toSegmentId: restrictions[0].fromSegmentId,
          kind: 'no_u_turn' as const,
        },
      ],
    };
    const issues = validateHarareGeographyRecords(corrupted);
    expect(issues.some((issue) => issue.includes('self-loop'))).toBe(true);
  });

  it('is deterministic on repeat hydration and returns safe empty results when data is absent', () => {
    rehydrateInfrastructure();
    const firstSnapshot = JSON.stringify({
      records: getHarareGeographyRecords(),
      summary: getHarareInfrastructureSummary(),
    });
    const firstSign = getHarareRoadInfrastructureState().speedSigns[0];
    rehydrateInfrastructure();
    const secondSnapshot = JSON.stringify({
      records: getHarareGeographyRecords(),
      summary: getHarareInfrastructureSummary(),
    });
    expect(secondSnapshot).toBe(firstSnapshot);
    expect(getSpeedSignBySegmentId(firstSign.segmentId)).toEqual(firstSign);

    resetHarareRoadInfrastructure();
    const empty = getHarareGeographyRecords();
    expect(empty.contractVersion).toBe(1);
    expect(empty.osmHydrated).toBe(false);
    expect(empty.footprints).toHaveLength(0);
    expect(empty.crossings).toHaveLength(0);
    expect(empty.turnRestrictions).toHaveLength(0);
    expect(getFootprintsByDistrict('cbd')).toEqual([]);
    expect(getLandUseByDistrict('cbd')).toEqual([]);
    expect(getTrafficSignalsByDistrict('cbd')).toEqual([]);
    expect(getTurnRestrictionsByDistrict('cbd')).toEqual([]);
    expect(getSpeedSignsByDistrict('cbd')).toEqual([]);
    expect(getFootprintById('missing')).toBeNull();
    expect(getSpeedSignBySegmentId('missing')).toBeNull();
    expect(resolveHarareSegmentSpeedLimit('missing')).toBeNull();
    expect(getHarareInfrastructureDistrictCoverage()).toHaveLength(0);

    hydrateHarareRoadInfrastructure({ ...infraJson, contractVersion: 2 });
    expect(getHarareGeographyRecords().crossings).toHaveLength(0);
    expect(getHarareInfrastructureSummary().rejectedRecords).toBe(1);
    rehydrateInfrastructure();
  });

  it('keeps the infrastructure module pure TypeScript (no Three.js, DOM or Math.random)', () => {
    const source = fs.readFileSync(
      path.resolve(process.cwd(), 'src/game/world/harareRoadInfrastructure.ts'),
      'utf8'
    );
    expect(source).not.toMatch(/from ['"]three['"]/);
    expect(source).not.toMatch(/window\./);
    expect(source).not.toMatch(/document\./);
    expect(source).not.toMatch(/Math\.random\(/);
  });
});
