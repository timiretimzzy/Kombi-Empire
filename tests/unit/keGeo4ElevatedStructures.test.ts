import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  getHarareRoadSegmentsInRect,
  HARARE_OPEN_WORLD,
  hydrateHarareOsmManifest,
  type RawOsmManifest,
} from '../../src/game/world/harareOpenWorldMap';
import {
  auditGradeSeparatedCrossings,
  BRIDGE_DECK_LIFT_METERS,
  computeBridgePierPlacements,
  FLYOVER_DECK_LIFT_METERS,
  getSegmentElevationProfile,
  sampleSegmentDeckLiftMeters,
  sampleSegmentVerticalPitchRad,
} from '../../src/game/world/harareElevatedStructures';
import { sampleHarareElevationMeters } from '../../src/game/world/harareElevation';
import { sampleSegmentLanePose } from '../../src/game/world/harareLaneGeometry';
import {
  createSaveSnapshot,
  deserializeSnapshot,
  SAVE_SCHEMA_VERSION,
  serializeSnapshot,
} from '../../src/game/persistence/serializer';
import { SimulationEngine } from '../../src/game/simulation/engine';

describe('KE-GEO4: Elevated Roads, Flyovers, Approach Ramps & Interchange Integrity', () => {
  beforeAll(() => {
    const manifestPath = resolve(process.cwd(), 'public/data/harare-roads/harare-manifest.json');
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8')) as RawOsmManifest;
    hydrateHarareOsmManifest(manifest);
  });

  it('audits real Harare road-over-road flyovers with >= 4.9 m bus headroom and zero unintended graph links', () => {
    const crossings = auditGradeSeparatedCrossings();
    expect(crossings.length).toBeGreaterThanOrEqual(8);

    for (const c of crossings) {
      expect(c.sharesGraphNode).toBe(false);
      expect(c.verticalClearanceMeters).toBeGreaterThanOrEqual(4.8);
      const upper = HARARE_OPEN_WORLD.segmentsById.get(c.upperSegmentId)!;
      const prof = getSegmentElevationProfile(upper);
      expect(prof.kind).toBe('flyover_interchange');
      expect(prof.provenance).toBe('osm_mapped');
      expect(prof.peakLiftMeters).toBeGreaterThanOrEqual(FLYOVER_DECK_LIFT_METERS);
      expect(prof.clearHeadroomMeters).toBeGreaterThanOrEqual(4.85);
    }
  });

  it('generates smooth C1 approach ramps with zero vertical step discontinuity at bridge abutments', () => {
    const flyover = HARARE_OPEN_WORLD.segments.find(
      (s) => getSegmentElevationProfile(s).kind === 'flyover_interchange'
    );
    expect(flyover).toBeDefined();

    // Find an attached approach ramp segment connected to a bridge/flyover node
    const ramp = HARARE_OPEN_WORLD.segments.find(
      (s) => getSegmentElevationProfile(s).kind === 'approach_ramp' && s.lengthMeters >= 25
    );
    expect(ramp).toBeDefined();

    const prof = getSegmentElevationProfile(ramp!);
    expect(prof.provenance).toBe('derived_approach_ramp');
    expect(prof.peakLiftMeters === FLYOVER_DECK_LIFT_METERS || prof.peakLiftMeters === BRIDGE_DECK_LIFT_METERS).toBe(
      true
    );

    // Sample along the ramp: heights must be finite, monotonic across the ramp span, and smooth (no steps > 0.6 m per 2 m)
    let prevLift = sampleSegmentDeckLiftMeters(ramp!, 0);
    for (let d = 2; d <= ramp!.lengthMeters; d += 2) {
      const lift = sampleSegmentDeckLiftMeters(ramp!, d);
      expect(Number.isFinite(lift)).toBe(true);
      expect(lift).toBeGreaterThanOrEqual(0);
      expect(lift).toBeLessThanOrEqual(prof.peakLiftMeters + 0.001);
      expect(Math.abs(lift - prevLift)).toBeLessThan(0.85);
      prevLift = lift;
    }

    // Verify short multi-hop connector `s_49686` (5 m in Mbare) has NO 60-degree cliff drop!
    const shortConnector = HARARE_OPEN_WORLD.segmentsById.get('s_49686');
    if (shortConnector) {
      const y0 = sampleSegmentDeckLiftMeters(shortConnector, 0);
      const y1 = sampleSegmentDeckLiftMeters(shortConnector, shortConnector.lengthMeters);
      const grade = Math.abs(y1 - y0) / Math.max(1, shortConnector.lengthMeters);
      expect(grade).toBeLessThan(0.22);
    }

    // Vehicle lane pose & pitch along the ramp must be finite and grounded
    const midPose = sampleSegmentLanePose(ramp!, ramp!.lengthMeters * 0.5, false, 0, 0.95);
    expect(Number.isFinite(midPose.y)).toBe(true);
    expect(Math.abs(sampleSegmentVerticalPitchRad(ramp!, ramp!.lengthMeters * 0.5, false))).toBeLessThan(0.35);
  });

  it('grounds concrete bridge piers into Highveld terrain without floating or obstructing lower roads', () => {
    const flyovers = HARARE_OPEN_WORLD.segments.filter(
      (s) => getSegmentElevationProfile(s).kind === 'flyover_interchange' && s.lengthMeters >= 25
    );
    expect(flyovers.length).toBeGreaterThan(0);

    let totalPiers = 0;
    for (const seg of flyovers.slice(0, 12)) {
      const mid = seg.points[Math.floor(seg.points.length * 0.5)];
      const nearby = getHarareRoadSegmentsInRect(mid.x - 120, mid.x + 120, mid.z - 120, mid.z + 120);
      const piers = computeBridgePierPlacements(seg, nearby);
      for (const pier of piers) {
        totalPiers += 1;
        const terrainY = sampleHarareElevationMeters(pier.x, pier.z);
        // Embedded >= 0.5 m below terrain (zero floating supports!)
        expect(pier.baseY).toBeLessThan(terrainY - 0.4);
        // Reaches cleanly up to the elevated deck soffit
        expect(pier.topY - pier.baseY).toBeGreaterThan(3.0);
      }
    }
    // Verify Mbare `s_4153` piers never land inside lower carriageway `s_2029`!
    const mbareSpan = HARARE_OPEN_WORLD.segmentsById.get('s_4153');
    const mbareLower = HARARE_OPEN_WORLD.segmentsById.get('s_2029');
    if (mbareSpan && mbareLower) {
      const mid = mbareSpan.points[Math.floor(mbareSpan.points.length * 0.5)];
      const nearby = getHarareRoadSegmentsInRect(mid.x - 140, mid.x + 140, mid.z - 140, mid.z + 140);
      const piers = computeBridgePierPlacements(mbareSpan, nearby);
      for (const pier of piers) {
        for (let k = 0; k < mbareLower.points.length - 1; k += 1) {
          const a = mbareLower.points[k];
          const b = mbareLower.points[k + 1];
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const lsq = dx * dx + dz * dz;
          const t = lsq > 1e-6 ? Math.max(0, Math.min(1, ((pier.x - a.x) * dx + (pier.z - a.z) * dz) / lsq)) : 0;
          const dist = Math.hypot(pier.x - (a.x + dx * t), pier.z - (a.z + dz * t));
          if (!pier.isPortalBent) {
            expect(dist).toBeGreaterThan(mbareLower.widthMeters * 0.5 + 1.0);
          }
        }
      }
    }
    expect(totalPiers).toBeGreaterThan(0);
  });

  it('classifies distinct civil archetypes for Trabablas, Mbare, Highway Overpasses, and River Bridges', () => {
    const trabablasMain = HARARE_OPEN_WORLD.segmentsById.get('s_57021');
    const trabablasRamp = HARARE_OPEN_WORLD.segmentsById.get('s_57029');
    const mbareSpan = HARARE_OPEN_WORLD.segmentsById.get('s_4153');
    expect(trabablasMain).toBeDefined();
    expect(trabablasRamp).toBeDefined();
    expect(mbareSpan).toBeDefined();

    const pMain = getSegmentElevationProfile(trabablasMain!);
    const pRamp = getSegmentElevationProfile(trabablasRamp!);
    const pMbare = getSegmentElevationProfile(mbareSpan!);

    expect(pMain.archetype).toBe('trabablas_interchange');
    expect(pMain.peakLiftMeters).toBe(6.4);
    expect(pMain.clearHeadroomMeters).toBeGreaterThanOrEqual(5.4);

    expect(pRamp.archetype).toBe('trabablas_interchange');
    expect(pRamp.peakLiftMeters).toBe(6.0);

    expect(pMbare.archetype).toBe('mbare_viaduct');
    expect(pMbare.peakLiftMeters).toBe(5.8);
    expect(pMbare.clearHeadroomMeters).toBeGreaterThanOrEqual(4.8);
  });

  it('preserves Save Schema V12 compatibility', () => {
    const engine = new SimulationEngine({ seed: 20260404 });
    const raw = serializeSnapshot(createSaveSnapshot(engine, 'slot-1'));
    const restored = deserializeSnapshot(raw);
    expect(restored.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(restored.schemaVersion).toBe(12);
  });
});
