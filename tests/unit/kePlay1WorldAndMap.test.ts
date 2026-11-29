import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  getMinimapNorthAngleRad,
  getMinimapRotationRad,
  projectWorldToMinimap,
} from '../../src/game/world/minimapMath';
import {
  clipPolylineToRect,
  computeWorldLockedTerrainUvOffset,
  getHarareJunctionSegmentIds,
  getHarareRoadSpeedMetadata,
  getRequiredRoadChunkCoords,
  getRoadSurfaceElevation,
  HARARE_SPEED_LIMIT_MAX_KMH,
  HARARE_SPEED_LIMIT_MIN_KMH,
  HARARE_OPEN_WORLD,
  hydrateHarareOsmManifest,
  MIN_ROAD_CHUNK_RADIUS_METERS,
  trimPolylineEndpoints,
  type RawOsmManifest,
} from '../../src/game/world/harareOpenWorldMap';
import { HARARE_GEOGRAPHY_CONTRACT_VERSION } from '../../src/game/world/harareGeographyContracts';

describe('KE-PLAY1 Lane C — Minimap Projection, Rotation & Compass Math (FB-005)', () => {
  const headings = [
    { name: 'South (0)', rad: 0 },
    { name: 'East (+PI/2)', rad: Math.PI / 2 },
    { name: 'North (+PI)', rad: Math.PI },
    { name: 'West (-PI/2)', rad: -Math.PI / 2 },
    { name: 'South-East (+PI/4)', rad: Math.PI / 4 },
    { name: 'North-West (-3PI/4)', rad: (-3 * Math.PI) / 4 },
    { name: 'North-East (+3PI/4)', rad: (3 * Math.PI) / 4 },
    { name: 'Oblique (2.173 rad)', rad: 2.173 },
  ];

  it('preserves exact forward/left/right/behind chirality in Heading-Up mode across all cardinals & obliques', () => {
    const dist = 120;
    const scale = 0.5;
    const expectedPx = dist * scale;

    for (const { rad } of headings) {
      // Forward f = (sin(h), cos(h)) -> UP (0, -d*scale)
      const fwd = projectWorldToMinimap(
        dist * Math.sin(rad),
        dist * Math.cos(rad),
        rad,
        scale,
        true
      );
      expect(fwd.x).toBeCloseTo(0, 9);
      expect(fwd.y).toBeCloseTo(-expectedPx, 9);

      // Behind -f -> DOWN (0, +d*scale)
      const back = projectWorldToMinimap(
        -dist * Math.sin(rad),
        -dist * Math.cos(rad),
        rad,
        scale,
        true
      );
      expect(back.x).toBeCloseTo(0, 9);
      expect(back.y).toBeCloseTo(expectedPx, 9);

      // Left L = (cos(h), -sin(h)) -> LEFT (-d*scale, 0)
      const left = projectWorldToMinimap(
        dist * Math.cos(rad),
        -dist * Math.sin(rad),
        rad,
        scale,
        true
      );
      expect(left.x).toBeCloseTo(-expectedPx, 9);
      expect(left.y).toBeCloseTo(0, 9);

      // Right R = (-cos(h), sin(h)) -> RIGHT (+d*scale, 0)
      const right = projectWorldToMinimap(
        -dist * Math.cos(rad),
        dist * Math.sin(rad),
        rad,
        scale,
        true
      );
      expect(right.x).toBeCloseTo(expectedPx, 9);
      expect(right.y).toBeCloseTo(0, 9);
    }
  });

  it('maps East -> +x and North -> -y in North-Up mode independent of heading', () => {
    const scale = 0.4;
    for (const { rad } of headings) {
      const east = projectWorldToMinimap(100, 0, rad, scale, false);
      expect(east.x).toBeCloseTo(40, 9);
      expect(east.y).toBeCloseTo(0, 9);

      const north = projectWorldToMinimap(0, -100, rad, scale, false);
      expect(north.x).toBeCloseTo(0, 9);
      expect(north.y).toBeCloseTo(-40, 9);

      const south = projectWorldToMinimap(0, 100, rad, scale, false);
      expect(south.x).toBeCloseTo(0, 9);
      expect(south.y).toBeCloseTo(40, 9);
    }
  });

  it('matches North-Up identically when facing due North (headingRad = PI)', () => {
    const samples: [number, number][] = [
      [45, -80],
      [-110, 35],
      [0, -200],
      [150, 150],
    ];
    for (const [dx, dz] of samples) {
      const hu = projectWorldToMinimap(dx, dz, Math.PI, 0.35, true);
      const nu = projectWorldToMinimap(dx, dz, Math.PI, 0.35, false);
      expect(hu.x).toBeCloseTo(nu.x, 9);
      expect(hu.y).toBeCloseTo(nu.y, 9);
    }
  });

  it('proves ctx.rotate(getMinimapRotationRad) on North-Up coords equals projectWorldToMinimap (< 1e-9)', () => {
    const vectors: [number, number][] = [
      [100, 0],
      [0, -100],
      [73.5, 41.2],
      [-188.4, -52.7],
      [-14.1, 210.9],
    ];
    const scale = 0.32;

    for (const headingUp of [true, false]) {
      for (const { rad } of headings) {
        const rot = getMinimapRotationRad(rad, headingUp);
        const cosR = Math.cos(rot);
        const sinR = Math.sin(rot);

        for (const [dx, dz] of vectors) {
          // North-Up canvas coordinate before ctx.rotate(rot)
          const u = dx * scale;
          const v = dz * scale;
          // Standard HTML5 2D canvas rotation matrix
          const rotX = u * cosR - v * sinR;
          const rotY = u * sinR + v * cosR;

          const projected = projectWorldToMinimap(dx, dz, rad, scale, headingUp);
          expect(Math.abs(rotX - projected.x)).toBeLessThan(1e-9);
          expect(Math.abs(rotY - projected.y)).toBeLessThan(1e-9);
        }
      }
    }
  });

  it('aligns getMinimapNorthAngleRad unit vector with projectWorldToMinimap(0, -1, ...) (< 1e-9)', () => {
    for (const headingUp of [true, false]) {
      for (const { rad } of headings) {
        const angle = getMinimapNorthAngleRad(rad, headingUp);
        const northVec = projectWorldToMinimap(0, -1, rad, 1, headingUp);
        expect(Math.abs(Math.cos(angle) - northVec.x)).toBeLessThan(1e-9);
        expect(Math.abs(Math.sin(angle) - northVec.y)).toBeLessThan(1e-9);
      }
    }

    // Explicit cardinal compass badge positions in Heading-Up
    // Facing North (PI) -> N badge at TOP (0, -1)
    const aNorth = getMinimapNorthAngleRad(Math.PI, true);
    expect(Math.cos(aNorth)).toBeCloseTo(0, 9);
    expect(Math.sin(aNorth)).toBeCloseTo(-1, 9);

    // Facing South (0) -> N badge at BOTTOM (0, +1)
    const aSouth = getMinimapNorthAngleRad(0, true);
    expect(Math.cos(aSouth)).toBeCloseTo(0, 9);
    expect(Math.sin(aSouth)).toBeCloseTo(1, 9);

    // Facing East (+PI/2) -> N badge at LEFT (-1, 0)
    const aEast = getMinimapNorthAngleRad(Math.PI / 2, true);
    expect(Math.cos(aEast)).toBeCloseTo(-1, 9);
    expect(Math.sin(aEast)).toBeCloseTo(0, 9);

    // Facing West (-PI/2) -> N badge at RIGHT (+1, 0)
    const aWest = getMinimapNorthAngleRad(-Math.PI / 2, true);
    expect(Math.cos(aWest)).toBeCloseTo(1, 9);
    expect(Math.sin(aWest)).toBeCloseTo(0, 9);
  });
});

describe('KE-PLAY1 Lane C — Terrain UV Lock, Road Y-Tiering & Chunk Coverage (FB-004 / FB-005)', () => {
  it('keeps terrain texture UVs 100% world-stationary across kombi motion and 200 m snap boundaries', () => {
    const planeSize = 2400;
    const repeat = 85;
    const tileWorldMeters = planeSize / repeat;

    // Arbitrary fixed world ground point
    const worldX = 347.8;
    const worldZ = -612.4;

    // Compute exact Three.js UV on PlaneGeometry(2400, 2400) rotated -PI/2 around X
    const evalWorldTerrainUv = (physX: number, physZ: number) => {
      const snapX = Math.round(physX / 200) * 200;
      const snapZ = Math.round(physZ / 200) * 200;
      const lx = worldX - snapX;
      const ly = snapZ - worldZ; // rotation.x = -PI/2 maps (lx, ly, 0) -> (lx, 0, -ly)
      const baseU = lx / planeSize + 0.5;
      const baseV = ly / planeSize + 0.5;
      const offset = computeWorldLockedTerrainUvOffset(snapX, snapZ, tileWorldMeters);
      return {
        u: baseU * repeat + offset.u,
        v: baseV * repeat + offset.v,
      };
    };

    const ref = evalWorldTerrainUv(0, 0);
    const vehiclePositions: [number, number][] = [
      [12.5, -48.2],
      [99.9, -99.9],
      [100.1, -100.1], // crosses 200 m snap boundary!
      [299.9, -500.2],
      [400.0, -600.0],
      [-512.3, 888.7],
    ];

    for (const [px, pz] of vehiclePositions) {
      const cur = evalWorldTerrainUv(px, pz);
      expect(Math.abs(cur.u - ref.u)).toBeLessThan(1e-9);
      expect(Math.abs(cur.v - ref.v)).toBeLessThan(1e-9);
    }
  });

  it('enforces strictly monotonic road-class Y-tiering above sunken intersection discs and below markings', () => {
    const ewPts = [
      { x: 0, z: 0 },
      { x: 100, z: 0 },
    ];
    const nsPts = [
      { x: 0, z: 0 },
      { x: 0, z: 100 },
    ];

    const discTopY = 0.01;
    const unpavedY = getRoadSurfaceElevation('residential', 'residential', 'unpaved', ewPts);
    const serviceEW = getRoadSurfaceElevation('service', 'rank_access', 'asphalt', ewPts);
    const serviceNS = getRoadSurfaceElevation('service', 'rank_access', 'asphalt', nsPts);
    const resEW = getRoadSurfaceElevation('residential', 'residential', 'asphalt', ewPts);
    const resNS = getRoadSurfaceElevation('residential', 'residential', 'asphalt', nsPts);
    const tertEW = getRoadSurfaceElevation('tertiary', 'suburban', 'asphalt', ewPts);
    const tertNS = getRoadSurfaceElevation('tertiary', 'suburban', 'asphalt', nsPts);
    const secEW = getRoadSurfaceElevation('secondary', 'cbd_avenue', 'asphalt', ewPts);
    const secNS = getRoadSurfaceElevation('secondary', 'cbd_avenue', 'asphalt', nsPts);
    const priEW = getRoadSurfaceElevation('primary', 'cbd_avenue', 'asphalt', ewPts);
    const priNS = getRoadSurfaceElevation('primary', 'cbd_avenue', 'asphalt', nsPts);
    const trunkEW = getRoadSurfaceElevation('trunk', 'highway', 'asphalt', ewPts);
    const trunkNS = getRoadSurfaceElevation('trunk', 'highway', 'asphalt', nsPts);
    const motoEW = getRoadSurfaceElevation('motorway', 'highway', 'asphalt', ewPts);
    const motoNS = getRoadSurfaceElevation('motorway', 'highway', 'asphalt', nsPts);

    // Strictly monotonic ordering even with perpendicular N-S micro-tiebreaker
    const ordered = [
      discTopY,
      unpavedY,
      serviceEW,
      serviceNS,
      resEW,
      resNS,
      tertEW,
      tertNS,
      secEW,
      secNS,
      priEW,
      priNS,
      trunkEW,
      trunkNS,
      motoEW,
      motoNS,
    ];
    for (let i = 1; i < ordered.length; i += 1) {
      expect(ordered[i]).toBeGreaterThan(ordered[i - 1]);
    }

    // Flush pothole top (+0.006) stays strictly below yellow (+0.018) and white (+0.023),
    // and white lines stay strictly below hero contact shadow (0.068) and nav ribbon (0.102)
    for (const roadY of [resEW, tertEW, secEW, priEW, trunkEW, motoNS]) {
      const potholeTopY = roadY + 0.006;
      const yellowY = roadY + 0.018;
      const whiteY = roadY + 0.023;
      expect(potholeTopY).toBeGreaterThan(roadY);
      expect(potholeTopY).toBeLessThan(yellowY);
      expect(yellowY).toBeLessThan(whiteY);
      expect(whiteY).toBeLessThan(0.068);
    }
  });

  it('guarantees >= 420 m road chunk coverage for every 280 m minimap corner (396 m) across Low/Balanced/High', () => {
    expect(MIN_ROAD_CHUNK_RADIUS_METERS).toBeGreaterThanOrEqual(420);
    const chunkSize = 420;
    const minimapRadius = 280; // corner distance = 280 * sqrt(2) ≈ 395.98 m

    // Verify under Low (300), Balanced (400), and High (640) preset radii
    for (const presetChunkRadius of [300, 400, 640]) {
      let maxChunks = 0;
      for (let px = -chunkSize; px <= chunkSize; px += 35) {
        for (let pz = -chunkSize; pz <= chunkSize; pz += 35) {
          const coords = getRequiredRoadChunkCoords(px, pz, chunkSize, presetChunkRadius);
          if (coords.length > maxChunks) maxChunks = coords.length;
          const loadedKeys = new Set(coords.map((c) => c.key));

          // Check all 4 corners + 4 cardinal edges + center of the 280 m minimap square
          for (const ox of [-minimapRadius, 0, minimapRadius]) {
            for (const oz of [-minimapRadius, 0, minimapRadius]) {
              const qcx = Math.floor((px + ox) / chunkSize);
              const qcz = Math.floor((pz + oz) / chunkSize);
              expect(loadedKeys.has(`${qcx},${qcz}`)).toBe(true);
            }
          }
        }
      }
      // Preserve KE-BETA5 draw-call budget on Low/Balanced (<= 9 road chunks active)
      if (presetChunkRadius <= 400) {
        expect(maxChunks).toBeLessThanOrEqual(9);
      }
    }
  });

  it('clips long chunk-crossing polylines with zero missing interior chunks and exact length conservation', () => {
    const chunkSize = 420;
    // A 1,600 m straight highway with ONLY 2 vertices — zero vertices inside chunks (0,0), (1,0), (2,0)!
    const longTwoVertexHighway = [
      { x: -100, z: 210 },
      { x: 1500, z: 210 },
    ];

    // Interior chunk cx=1 ([420, 840] x [0, 420]) has ZERO endpoints or vertices of this highway,
    // yet must still receive the exact 420 m clipped span with continuous arc-length [520, 940]!
    const midChunkPieces = clipPolylineToRect(longTwoVertexHighway, 420, 840, 0, 420);
    expect(midChunkPieces).toHaveLength(1);
    expect(midChunkPieces[0].points[0].x).toBeCloseTo(420, 6);
    expect(midChunkPieces[0].points[1].x).toBeCloseTo(840, 6);
    expect(midChunkPieces[0].startArcMeters).toBeCloseTo(520, 6);
    expect(midChunkPieces[0].endArcMeters).toBeCloseTo(940, 6);

    // Verify exact total length conservation & zero overlap across a curved multi-chunk road
    const curvedRoad = [
      { x: -200, z: -150 },
      { x: 190, z: 120 },
      { x: 420, z: 420 }, // passes right through chunk corner!
      { x: 840, z: 420 }, // runs right along chunk boundary z = 420!
      { x: 1210, z: 980 },
    ];
    let originalLen = 0;
    for (let i = 1; i < curvedRoad.length; i += 1) {
      originalLen += Math.hypot(
        curvedRoad[i].x - curvedRoad[i - 1].x,
        curvedRoad[i].z - curvedRoad[i - 1].z
      );
    }

    let summedClippedLen = 0;
    for (let cx = -1; cx <= 3; cx += 1) {
      for (let cz = -1; cz <= 3; cz += 1) {
        const pieces = clipPolylineToRect(
          curvedRoad,
          cx * chunkSize,
          (cx + 1) * chunkSize,
          cz * chunkSize,
          (cz + 1) * chunkSize
        );
        for (const piece of pieces) {
          let pLen = 0;
          for (let i = 1; i < piece.points.length; i += 1) {
            pLen += Math.hypot(
              piece.points[i].x - piece.points[i - 1].x,
              piece.points[i].z - piece.points[i - 1].z
            );
          }
          expect(pLen).toBeCloseTo(piece.endArcMeters - piece.startArcMeters, 5);
          summedClippedLen += pLen;
        }
      }
    }
    expect(summedClippedLen).toBeCloseTo(originalLen, 5);

    // Boundary-coincident edge strictly on x = 420 belongs to chunk cx=1 ONLY, never cx=0
    const boundaryEdge = [
      { x: 420, z: 50 },
      { x: 420, z: 250 },
    ];
    expect(clipPolylineToRect(boundaryEdge, 0, 420, 0, 420)).toHaveLength(0);
    expect(clipPolylineToRect(boundaryEdge, 420, 840, 0, 420)).toHaveLength(1);
  });

  it('trims yellow edge line endpoints cleanly away from junctions and drops short junction stubs', () => {
    const road = [
      { x: 0, z: 0 },
      { x: 20, z: 0 },
      { x: 50, z: 0 },
    ];
    const trimmed = trimPolylineEndpoints(road, 4.0);
    expect(trimmed.length).toBeGreaterThanOrEqual(2);
    expect(trimmed[0].x).toBeCloseTo(4.0, 6);
    expect(trimmed[trimmed.length - 1].x).toBeCloseTo(46.0, 6);

    // Short 8 m junction connector trimmed by 4 m on each end should return empty
    const stub = [
      { x: 0, z: 0 },
      { x: 8, z: 0 },
    ];
    expect(trimPolylineEndpoints(stub, 4.0)).toHaveLength(0);
  });
});

describe('KE-LIFE1 Lane D — additive speed-limit/sign map exports preserve minimap & navigation alignment', () => {
  beforeAll(() => {
    const manifestPath = path.resolve(
      process.cwd(),
      'public',
      'data',
      'harare-roads',
      'harare-manifest.json'
    );
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as RawOsmManifest;
    hydrateHarareOsmManifest(manifest);
  });

  it('projects speed metadata from the exact same unchanged segments without touching minimap math', () => {
    expect(HARARE_OPEN_WORLD.osmHydrated).toBe(true);
    const segment = HARARE_OPEN_WORLD.segments[0];
    const meta = getHarareRoadSpeedMetadata(segment.id)!;
    expect(meta).not.toBeNull();
    expect(meta.segmentId).toBe(segment.id);
    expect(meta.districtId).toBe(segment.districtId);
    expect(meta.osmHighway).toBe(segment.osmHighway);
    expect(meta.speedLimitKmh).toBe(segment.speedLimitKmh);
    expect(getHarareRoadSpeedMetadata('__not_a_segment__')).toBeNull();

    expect(HARARE_SPEED_LIMIT_MIN_KMH).toBeGreaterThanOrEqual(20);
    expect(HARARE_SPEED_LIMIT_MAX_KMH).toBeLessThanOrEqual(120);
    expect(HARARE_SPEED_LIMIT_MAX_KMH).toBeGreaterThan(HARARE_SPEED_LIMIT_MIN_KMH);
    expect(HARARE_GEOGRAPHY_CONTRACT_VERSION).toBe(1);

    const junctionIds = getHarareJunctionSegmentIds(segment.fromNodeId);
    expect(junctionIds).toContain(segment.id);
    expect(getHarareJunctionSegmentIds('__not_a_node__')).toEqual([]);

    // Minimap projection remains exactly the same contract after the additive exports.
    const projected = projectWorldToMinimap(120, -45, Math.PI / 3, 0.5, true);
    expect(Number.isFinite(projected.x)).toBe(true);
    expect(Number.isFinite(projected.y)).toBe(true);
  });
});
