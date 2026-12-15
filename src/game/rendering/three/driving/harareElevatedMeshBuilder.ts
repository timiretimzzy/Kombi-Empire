import * as THREE from 'three';
import type { OpenWorldRoadSegment } from '../../../world/harareOpenWorldMap';
import { sampleHarareElevationMeters } from '../../../world/harareElevation';
import {
  type BridgePierPlacement,
  type ElevatedArchetype,
  type SegmentElevationProfile,
  sampleSegmentDeckLiftMeters,
} from '../../../world/harareElevatedStructures';

/**
 * KE-GEO4R — High-Craft Harare Elevated Civil Infrastructure Geometry & PBR Material Builder
 * ------------------------------------------------------------------------------------------
 * Reconstructs Mbudzi/Trabablas Interchange, Mbare 1970s Viaduct, Harare-Bulawayo & Lytton
 * overpasses, and Zimbabwean river/rail bridges with structure-specific architectural geometry:
 *   - Procedural Canvas 2D PBR concrete, weathered viaduct concrete, MSE segmental retaining
 *     wall blocks, shaded girder-web concrete, and galvanized steel (0 SVG).
 *   - Cantilevered deck lips, 3D longitudinal prestressed I-girders, transverse diaphragms,
 *     and bridge abutment headwalls/wingwalls.
 *   - Sculpted New Jersey barriers + steel top rails (Trabablas/Highways) and low concrete
 *     kerbs + open twin-rail steel tubular balustrades (Mbare/River bridges).
 *   - Archetype-specific piers (flared V/hammerhead piers with stepped plinths & elastomeric
 *     bearing pads at Trabablas; twin-column portal bents at Mbare).
 *   - High-mast 22 m galvanized LED floodlight towers at flagship interchanges.
 */

export interface ElevatedCivilMaterials {
  readonly trabablasConcreteMat: THREE.MeshStandardMaterial;
  readonly weatheredConcreteMat: THREE.MeshStandardMaterial;
  readonly mseRetainingWallMat: THREE.MeshStandardMaterial;
  readonly girderSoffitMat: THREE.MeshStandardMaterial;
  readonly galvanizedSteelMat: THREE.MeshStandardMaterial;
  readonly bridgeShadowMat: THREE.MeshBasicMaterial;
  readonly textures: THREE.CanvasTexture[];
}

export interface ElevatedChunkGeoBuckets {
  trabablasConcreteGeos: THREE.BufferGeometry[];
  weatheredConcreteGeos: THREE.BufferGeometry[];
  mseWallGeos: THREE.BufferGeometry[];
  girderSoffitGeos: THREE.BufferGeometry[];
  steelRailGeos: THREE.BufferGeometry[];
  shadowGeos: THREE.BufferGeometry[];
}

export function createEmptyElevatedGeoBuckets(): ElevatedChunkGeoBuckets {
  return {
    trabablasConcreteGeos: [],
    weatheredConcreteGeos: [],
    mseWallGeos: [],
    girderSoffitGeos: [],
    steelRailGeos: [],
    shadowGeos: [],
  };
}

function makeConcreteCanvasTexture(
  baseRgb: [number, number, number],
  opts: { weathered: boolean; mseBlocks?: boolean; darkSoffit?: boolean }
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const [r, g, b] = baseRgb;
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, 0, size, size);

    // Deterministic micro-aggregate concrete grain (no Math.random)
    let seed = opts.mseBlocks ? 7319 : opts.weathered ? 4127 : 1907;
    const nextRand = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };
    for (let i = 0; i < 4200; i += 1) {
      const x = Math.floor(nextRand() * size);
      const y = Math.floor(nextRand() * size);
      const delta = Math.floor((nextRand() - 0.5) * (opts.weathered ? 28 : 18));
      const a = 0.12 + nextRand() * 0.16;
      const cr = Math.max(0, Math.min(255, r + delta));
      const cg = Math.max(0, Math.min(255, g + delta));
      const cb = Math.max(0, Math.min(255, b + delta));
      ctx.fillStyle = `rgba(${cr},${cg},${cb},${a.toFixed(2)})`;
      ctx.fillRect(x, y, 2, 2);
    }

    if (opts.mseBlocks) {
      // Interlocking MSE (Mechanically Stabilized Earth) segmental concrete panels
      const rows = 4;
      const cols = 4;
      const rowH = size / rows;
      const colW = size / cols;
      for (let row = 0; row < rows; row += 1) {
        const y0 = row * rowH;
        const xOff = (row % 2) * (colW * 0.5);
        for (let col = -1; col <= cols; col += 1) {
          const x0 = col * colW + xOff;
          const shade = ((row * 7 + col * 13) & 3) * 4 - 6;
          ctx.fillStyle = `rgb(${r + shade},${g + shade},${b + shade})`;
          ctx.fillRect(x0 + 2, y0 + 2, colW - 4, rowH - 4);
          // Subtle bevel highlight top/left & shadow bottom/right
          ctx.fillStyle = 'rgba(255,255,255,0.14)';
          ctx.fillRect(x0 + 2, y0 + 2, colW - 4, 2);
          ctx.fillStyle = 'rgba(25,28,32,0.34)';
          ctx.fillRect(x0, y0, colW, 2);
          ctx.fillRect(x0, y0, 2, rowH);
        }
      }
    } else {
      // Cast-in-situ / precast formwork panel joints & tie-rod dimples
      ctx.strokeStyle = opts.darkSoffit ? 'rgba(15,18,22,0.35)' : 'rgba(55,58,62,0.22)';
      ctx.lineWidth = 2;
      for (let y = 0; y <= size; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }
      for (let x = 0; x <= size; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, size);
        ctx.stroke();
      }
      // Formwork tie-rod holes
      ctx.fillStyle = 'rgba(42,45,50,0.32)';
      for (let y = 32; y < size; y += 64) {
        for (let x = 32; x < size; x += 64) {
          ctx.beginPath();
          ctx.arc(x, y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Subtle vertical rain-streak & top-coping ambient weathering
      if (opts.weathered) {
        const grad = ctx.createLinearGradient(0, 0, 0, size);
        grad.addColorStop(0, 'rgba(40,38,34,0.20)');
        grad.addColorStop(0.22, 'rgba(40,38,34,0.0)');
        grad.addColorStop(0.82, 'rgba(30,28,24,0.0)');
        grad.addColorStop(1, 'rgba(30,28,24,0.22)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
        for (let s = 0; s < 18; s += 1) {
          const sx = Math.floor(nextRand() * size);
          const sw = 2 + Math.floor(nextRand() * 4);
          const sh = 40 + Math.floor(nextRand() * 140);
          ctx.fillStyle = 'rgba(48,46,40,0.10)';
          ctx.fillRect(sx, 0, sw, sh);
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createElevatedCivilMaterials(): ElevatedCivilMaterials {
  const trabablasTex = makeConcreteCanvasTexture([202, 204, 198], { weathered: false });
  const weatheredTex = makeConcreteCanvasTexture([168, 165, 156], { weathered: true });
  const mseTex = makeConcreteCanvasTexture([184, 181, 173], { weathered: true, mseBlocks: true });
  const soffitTex = makeConcreteCanvasTexture([96, 100, 108], { weathered: true, darkSoffit: true });

  return {
    trabablasConcreteMat: new THREE.MeshStandardMaterial({
      map: trabablasTex,
      roughness: 0.84,
      metalness: 0.04,
    }),
    weatheredConcreteMat: new THREE.MeshStandardMaterial({
      map: weatheredTex,
      roughness: 0.9,
      metalness: 0.03,
    }),
    mseRetainingWallMat: new THREE.MeshStandardMaterial({
      map: mseTex,
      roughness: 0.92,
      metalness: 0.02,
    }),
    girderSoffitMat: new THREE.MeshStandardMaterial({
      map: soffitTex,
      roughness: 0.92,
      metalness: 0.05,
    }),
    galvanizedSteelMat: new THREE.MeshStandardMaterial({
      color: 0xbac2ca,
      roughness: 0.42,
      metalness: 0.58,
    }),
    bridgeShadowMat: new THREE.MeshBasicMaterial({
      color: 0x0b0e14,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    textures: [trabablasTex, weatheredTex, mseTex, soffitTex],
  };
}

interface DenseSample {
  x: number;
  z: number;
  arc: number;
  tx: number;
  tz: number;
  lx: number;
  lz: number;
  terrainY: number;
  lift: number;
  deckY: number;
  soffitY: number;
}

function subdividePieceWithArc(
  pts: readonly { x: number; z: number }[],
  startArcMeters: number,
  maxStep = 5.0
): Array<{ x: number; z: number; arc: number }> {
  const out: Array<{ x: number; z: number; arc: number }> = [];
  let arc = startArcMeters;
  for (let i = 0; i < pts.length; i += 1) {
    const cur = pts[i];
    if (i === 0) {
      out.push({ x: cur.x, z: cur.z, arc });
      continue;
    }
    const prev = pts[i - 1];
    const dist = Math.hypot(cur.x - prev.x, cur.z - prev.z);
    if (dist > maxStep) {
      const steps = Math.ceil(dist / maxStep);
      for (let s = 1; s < steps; s += 1) {
        const t = s / steps;
        out.push({
          x: prev.x + (cur.x - prev.x) * t,
          z: prev.z + (cur.z - prev.z) * t,
          arc: arc + dist * t,
        });
      }
    }
    arc += dist;
    out.push({ x: cur.x, z: cur.z, arc });
  }
  return out;
}

/**
 * Lofts a closed or open cross-section profile along `span` with verified outward-facing CCW
 * normals (`profile` points are `[lateralOffset, yOffsetFromDeck]` ordered along the cross-section).
 */
function loftProfileAlongSpan(
  span: readonly DenseSample[],
  profile: ReadonlyArray<readonly [number, number]>,
  mirrorSide: 1 | -1,
  baseYSelector: (s: DenseSample, yOff: number) => number,
  uvScaleU = 0.25,
  uvScaleV = 0.25
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertCursor = 0;

  for (let segIdx = 0; segIdx < profile.length - 1; segIdx += 1) {
    const [latA, yOffA] = profile[segIdx];
    const [latB, yOffB] = profile[segIdx + 1];
    const oA = latA * mirrorSide;
    const oB = latB * mirrorSide;

    // Cross-section segment tangent (dLat, dY) in (left, up) plane
    const dLat = oB - oA;
    const dY = yOffB - yOffA;
    const segLen = Math.max(0.001, Math.hypot(dLat, dY));
    // Outward normal in (left, up) plane: rotate tangent by 90 deg depending on mirrorSide
    const nLat = (dY / segLen) * mirrorSide;
    const nY = (-dLat / segLen) * mirrorSide;

    const stripStart = vertCursor;
    for (let i = 0; i < span.length; i += 1) {
      const s = span[i];
      const yA = baseYSelector(s, yOffA);
      const yB = baseYSelector(s, yOffB);
      positions.push(s.x + s.lx * oA, yA, s.z + s.lz * oA);
      positions.push(s.x + s.lx * oB, yB, s.z + s.lz * oB);
      const nx = s.lx * nLat;
      const nz = s.lz * nLat;
      normals.push(nx, nY, nz, nx, nY, nz);
      uvs.push(s.arc * uvScaleU, yA * uvScaleV);
      uvs.push(s.arc * uvScaleU, yB * uvScaleV);
      vertCursor += 2;
      if (i < span.length - 1) {
        const b = stripStart + i * 2;
        if (mirrorSide > 0) {
          indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
        } else {
          indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Lofts a horizontal ribbon (facing +Y or -Y) between lateral offsets `oL` and `oR`. */
function loftHorizontalRibbon(
  span: readonly DenseSample[],
  oL: number,
  oR: number,
  yAt: (s: DenseSample) => number,
  faceUp: boolean,
  uvScale = 0.2
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const ny = faceUp ? 1 : -1;

  for (let i = 0; i < span.length; i += 1) {
    const s = span[i];
    const y = yAt(s);
    positions.push(s.x + s.lx * oL, y, s.z + s.lz * oL);
    positions.push(s.x + s.lx * oR, y, s.z + s.lz * oR);
    normals.push(0, ny, 0, 0, ny, 0);
    uvs.push(oL * uvScale, s.arc * uvScale, oR * uvScale, s.arc * uvScale);
    if (i < span.length - 1) {
      const b = i * 2;
      if (faceUp) {
        indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      } else {
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Lofts a rectangular beam/rail (top, bottom, both sides) along `span` at `(latCenter, yCenter)`. */
function loftRectangularBeamAlongSpan(
  span: readonly DenseSample[],
  latCenter: number,
  halfW: number,
  yCenterFn: (s: DenseSample) => number,
  halfH: number
): THREE.BufferGeometry {
  const profile: ReadonlyArray<readonly [number, number]> = [
    [latCenter - halfW, halfH],
    [latCenter + halfW, halfH],
    [latCenter + halfW, -halfH],
    [latCenter - halfW, -halfH],
    [latCenter - halfW, halfH],
  ];
  return loftProfileAlongSpan(span, profile, 1, (s, dy) => yCenterFn(s) + dy, 0.35, 0.35);
}

function createOrientedBox(
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  rotY: number
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  if (rotY !== 0) g.rotateY(rotY);
  g.translate(cx, cy, cz);
  return g;
}

function pickConcreteBucket(
  archetype: ElevatedArchetype,
  buckets: ElevatedChunkGeoBuckets
): THREE.BufferGeometry[] {
  return archetype === 'trabablas_interchange'
    ? buckets.trabablasConcreteGeos
    : buckets.weatheredConcreteGeos;
}

/** Returns true if `(wx, wz)` falls inside another road's carriageway at a comparable elevation tier. */
function pointInsideSameTierRoad(
  wx: number,
  wz: number,
  myLift: number,
  excludeSegId: string,
  nearbySegs: readonly OpenWorldRoadSegment[],
  extraPad = 0.35
): boolean {
  for (let i = 0; i < nearbySegs.length; i += 1) {
    const other = nearbySegs[i];
    if (other.id === excludeSegId) continue;
    const pad = other.widthMeters * 0.5 + extraPad;
    if (wx < other.minX - pad || wx > other.maxX + pad || wz < other.minZ - pad || wz > other.maxZ + pad) {
      continue;
    }
    const padSq = pad * pad;
    const pts = other.points;
    let accum = 0;
    for (let j = 0; j < pts.length - 1; j += 1) {
      const ax = pts[j].x;
      const az = pts[j].z;
      const dx = pts[j + 1].x - ax;
      const dz = pts[j + 1].z - az;
      const lsq = dx * dx + dz * dz;
      const l = Math.sqrt(lsq);
      const t = lsq > 1e-6 ? Math.max(0, Math.min(1, ((wx - ax) * dx + (wz - az) * dz) / lsq)) : 0;
      const ex = wx - (ax + dx * t);
      const ez = wz - (az + dz * t);
      if (ex * ex + ez * ez < padSq) {
        const otherLift = sampleSegmentDeckLiftMeters(other, accum + l * t);
        if (Math.abs(otherLift - myLift) < 1.85) {
          return true;
        }
      }
      accum += l;
    }
  }
  return false;
}

/** Splits `span` into contiguous sub-spans where `keep(s)` is true (length >= 2). */
function filterCleanSubSpans(
  span: readonly DenseSample[],
  keep: (s: DenseSample) => boolean
): DenseSample[][] {
  const out: DenseSample[][] = [];
  let cur: DenseSample[] = [];
  for (let i = 0; i < span.length; i += 1) {
    if (keep(span[i])) {
      cur.push(span[i]);
    } else {
      if (cur.length >= 2) out.push(cur);
      cur = [];
    }
  }
  if (cur.length >= 2) out.push(cur);
  return out;
}

/**
 * Appends high-detail civil-engineering geometry for an elevated bridge, flyover, or approach ramp.
 */
export function appendElevatedCivilStructureGeometries(
  pts: readonly { x: number; z: number }[],
  startArcMeters: number,
  seg: OpenWorldRoadSegment,
  prof: SegmentElevationProfile,
  baseSurfaceY: number,
  buckets: ElevatedChunkGeoBuckets,
  nearbySegs: readonly OpenWorldRoadSegment[] = []
): void {
  const denseRaw = subdividePieceWithArc(pts, startArcMeters, 5.0);
  if (denseRaw.length < 2) return;

  const halfW = seg.widthMeters * 0.5;
  const isBridgeOrFlyover = prof.kind === 'flyover_interchange' || prof.kind === 'bridge';
  const concreteBucket = pickConcreteBucket(prof.archetype, buckets);

  const samples: DenseSample[] = denseRaw.map((p, i) => {
    const prev = denseRaw[Math.max(0, i - 1)];
    const next = denseRaw[Math.min(denseRaw.length - 1, i + 1)];
    let tx = next.x - prev.x;
    let tz = next.z - prev.z;
    const len = Math.max(0.001, Math.hypot(tx, tz));
    tx /= len;
    tz /= len;
    const terrainY = sampleHarareElevationMeters(p.x, p.z);
    const lift = sampleSegmentDeckLiftMeters(seg, p.arc);
    const deckY = terrainY + baseSurfaceY + lift;
    const soffitY = isBridgeOrFlyover ? deckY - prof.deckThicknessMeters : terrainY - 0.55;
    return {
      x: p.x,
      z: p.z,
      arc: p.arc,
      tx,
      tz,
      lx: tz,
      lz: -tx,
      terrainY,
      lift,
      deckY,
      soffitY,
    };
  });

  if (isBridgeOrFlyover) {
    const overhang = prof.archetype === 'trabablas_interchange' ? 0.68 : 0.52;
    const deckOuter = halfW + overhang;
    const slabThickness = 0.28;
    const webOuter = halfW - 0.15;

    // 1. Sculpted cantilevered fascia + safety barrier on both sides
    for (const side of [1, -1] as const) {
      if (prof.archetype === 'trabablas_interchange' || prof.archetype === 'highway_overpass') {
        // Sculpted New Jersey concrete safety barrier + cantilevered sloped deck fascia
        const njProfile: ReadonlyArray<readonly [number, number]> = [
          [halfW + 0.02, -0.02],
          [halfW + 0.14, 0.24], // Lower sloped Jersey kick
          [halfW + 0.22, 0.78], // Upper tapered Jersey face
          [halfW + 0.44, 0.78], // Barrier top coping
          [deckOuter, 0.22], // Outer chamfered parapet shoulder
          [deckOuter, -slabThickness], // Cantilevered deck fascia edge
          [webOuter, -slabThickness - 0.18], // Sloped cantilever soffit return
        ];
        concreteBucket.push(
          loftProfileAlongSpan(samples, njProfile, side, (s, dy) => s.deckY + dy, 0.22, 0.25)
        );
        // Galvanized steel top splash/guard rail above New Jersey barrier + stanchions
        buckets.steelRailGeos.push(
          loftRectangularBeamAlongSpan(
            samples,
            side * (halfW + 0.34),
            0.045,
            (s) => s.deckY + 1.06,
            0.035
          )
        );
        for (let i = 0; i < samples.length; i += 1) {
          const s = samples[i];
          if (i === 0 || i === samples.length - 1 || i % 2 === 0) {
            const px = s.x + s.lx * side * (halfW + 0.34);
            const pz = s.z + s.lz * side * (halfW + 0.34);
            buckets.steelRailGeos.push(
              createOrientedBox(px, s.deckY + 0.92, pz, 0.07, 0.3, 0.07, Math.atan2(s.tx, s.tz))
            );
          }
        }
      } else {
        // Mbare 1970s Viaduct & River Bridges: Low concrete safety kerb + OPEN twin-rail steel balustrade!
        // Completely eliminates the claustrophobic concrete trench look!
        const kerbProfile: ReadonlyArray<readonly [number, number]> = [
          [halfW + 0.02, -0.02],
          [halfW + 0.1, 0.34],
          [deckOuter, 0.34],
          [deckOuter, -slabThickness],
          [webOuter, -slabThickness - 0.14],
        ];
        concreteBucket.push(
          loftProfileAlongSpan(samples, kerbProfile, side, (s, dy) => s.deckY + dy, 0.22, 0.25)
        );
        // Open twin-rail galvanized steel tubular bridge balustrades (0.68 m and 1.02 m)
        const railLat = side * (halfW + 0.28);
        buckets.steelRailGeos.push(
          loftRectangularBeamAlongSpan(samples, railLat, 0.04, (s) => s.deckY + 0.68, 0.03),
          loftRectangularBeamAlongSpan(samples, railLat, 0.045, (s) => s.deckY + 1.02, 0.035)
        );
        for (let i = 0; i < samples.length; i += 1) {
          const s = samples[i];
          if (i === 0 || i === samples.length - 1 || i % 1 === 0) {
            const px = s.x + s.lx * railLat;
            const pz = s.z + s.lz * railLat;
            buckets.steelRailGeos.push(
              createOrientedBox(px, s.deckY + 0.68, pz, 0.065, 0.72, 0.065, Math.atan2(s.tx, s.tz))
            );
          }
        }
      }
    }

    // 2. Real 3D Structural Underside: shaded soffit slab + longitudinal prestressed concrete I-girders
    const slabSoffitOffset = slabThickness + 0.14;
    buckets.girderSoffitGeos.push(
      loftHorizontalRibbon(samples, -webOuter, webOuter, (s) => s.deckY - slabSoffitOffset, false, 0.18)
    );
    const girderCount = Math.max(3, Math.min(5, Math.round(seg.widthMeters / 2.2)));
    const girderSpanW = Math.max(2.0, webOuter * 2 - 0.8);
    const girderDepth = Math.max(0.32, prof.deckThicknessMeters - slabSoffitOffset);
    for (let g = 0; g < girderCount; g += 1) {
      const frac = girderCount > 1 ? g / (girderCount - 1) - 0.5 : 0;
      const lat = frac * girderSpanW;
      buckets.girderSoffitGeos.push(
        loftRectangularBeamAlongSpan(
          samples,
          lat,
          0.21,
          (s) => s.deckY - slabSoffitOffset - girderDepth * 0.5,
          girderDepth * 0.5
        )
      );
    }

    // 3. Transverse concrete cross-diaphragms every ~15 m + true-endpoint abutment seats & expansion joints
    //    (gated on `s.arc` vs `seg.lengthMeters` so 420 m chunk seams NEVER emit false mid-span joints!)
    const diaphragmStep = Math.max(2, Math.round(samples.length / Math.max(2, Math.round(seg.lengthMeters / 15))));
    for (let i = 0; i < samples.length; i += 1) {
      const s = samples[i];
      const rotY = Math.atan2(s.tx, s.tz);
      const isTrueSegEnd = s.arc <= 0.35 || s.arc >= seg.lengthMeters - 0.35;
      if (isTrueSegEnd) {
        // Steel deck expansion joint across the carriageway at true bridge abutment
        buckets.steelRailGeos.push(
          createOrientedBox(s.x, s.deckY + 0.015, s.z, seg.widthMeters + 0.4, 0.03, 0.28, rotY)
        );
        // Solid concrete abutment diaphragm seat anchoring the girder ends
        buckets.girderSoffitGeos.push(
          createOrientedBox(
            s.x,
            s.deckY - prof.deckThicknessMeters * 0.5 - 0.1,
            s.z,
            seg.widthMeters + overhang * 1.6,
            prof.deckThicknessMeters + 0.25,
            0.95,
            rotY
          )
        );
      } else if (i > 0 && i < samples.length - 1 && i % diaphragmStep === 0) {
        buckets.girderSoffitGeos.push(
          createOrientedBox(
            s.x,
            s.deckY - slabSoffitOffset - girderDepth * 0.45,
            s.z,
            girderSpanW + 0.35,
            girderDepth * 0.82,
            0.34,
            rotY
          )
        );
      }
    }

    // 4. Soft ambient ground contact shadow beneath bridge span
    buckets.shadowGeos.push(
      loftHorizontalRibbon(samples, -(halfW + 1.1), halfW + 1.1, (s) => s.terrainY + 0.045, true, 0.1)
    );
    return;
  }

  // Approach ramp: emit clean MSE segmental-block (Trabablas) or weathered concrete retaining walls
  // ONLY on contiguous elevated sub-spans (`lift > 0.22 m`) to prevent floating fins or flat-road walls.
  const elevatedSubSpans: DenseSample[][] = [];
  let cur: DenseSample[] = [];
  for (let i = 0; i < samples.length; i += 1) {
    const s = samples[i];
    const nextElev = i + 1 < samples.length && samples[i + 1].lift > 0.22;
    const prevElev = i > 0 && samples[i - 1].lift > 0.22;
    if (s.lift > 0.22 || nextElev || prevElev) {
      cur.push(s);
    } else if (cur.length >= 2) {
      elevatedSubSpans.push(cur);
      cur = [];
    } else {
      cur = [];
    }
  }
  if (cur.length >= 2) elevatedSubSpans.push(cur);

  const wallBucket =
    prof.archetype === 'trabablas_interchange' ? buckets.mseWallGeos : concreteBucket;

  for (const span of elevatedSubSpans) {
    const wallOuter = halfW + 0.42;
    for (const side of [1, -1] as const) {
      // Suppress retaining wall, coping & guardrail wherever this side intrudes into an adjacent
      // merging/diverging carriageway at a comparable elevation tier (eliminates Y-merge barrier crossings!)
      const checkLat = side * (halfW + 0.28);
      const cleanSideSpans = filterCleanSubSpans(
        span,
        (s) =>
          !pointInsideSameTierRoad(
            s.x + s.lx * checkLat,
            s.z + s.lz * checkLat,
            s.lift,
            seg.id,
            nearbySegs,
            0.45
          )
      );

      for (const sideSpan of cleanSideSpans) {
        // Tapered retaining wall body (MSE blocks on Trabablas, weathered concrete elsewhere)
        const wallProfile: ReadonlyArray<readonly [number, number]> = [
          [wallOuter, 0.0], // Deck coping base
          [wallOuter + 0.18, -1.0], // Subtle 18 cm batter slope down to ground
        ];
        wallBucket.push(
          loftProfileAlongSpan(
            sideSpan,
            wallProfile,
            side,
            (s, mode) => (mode === 0 ? s.deckY + 0.08 : s.terrainY - 0.5),
            0.28,
            0.28
          )
        );

        // Clean cantilevered concrete coping cap + low safety kerb along top of retaining wall
        const copingProfile: ReadonlyArray<readonly [number, number]> = [
          [halfW + 0.02, -0.02],
          [halfW + 0.12, 0.26],
          [wallOuter + 0.14, 0.26],
          [wallOuter + 0.14, -0.14],
          [wallOuter, -0.14],
        ];
        concreteBucket.push(
          loftProfileAlongSpan(
            sideSpan,
            copingProfile,
            side,
            (s, dy) => s.deckY + dy * Math.min(1, s.lift * 1.4),
            0.25,
            0.25
          )
        );

        // Galvanized W-beam highway guardrail along elevated ramp edges
        const railLat = side * (halfW + 0.24);
        buckets.steelRailGeos.push(
          loftRectangularBeamAlongSpan(
            sideSpan,
            railLat,
            0.045,
            (s) => s.deckY + Math.min(0.76, Math.max(0.28, s.lift * 1.1)),
            0.11
          )
        );
        for (let i = 0; i < sideSpan.length; i += 2) {
          const s = sideSpan[i];
          if (s.lift < 0.3) continue;
          const postH = Math.min(0.82, s.lift * 1.15);
          buckets.steelRailGeos.push(
            createOrientedBox(
              s.x + s.lx * railLat,
              s.deckY + postH * 0.5,
              s.z + s.lz * railLat,
              0.075,
              postH,
              0.075,
              Math.atan2(s.tx, s.tz)
            )
          );
        }
      }
    }
  }
}

/**
 * Appends archetype-specific grounded concrete bridge piers, stepped foundation plinths,
 * tapered crosshead hammerhead caps, and dark elastomeric bearing pads.
 */
export function appendArchetypePierGeometries(
  pier: BridgePierPlacement,
  buckets: ElevatedChunkGeoBuckets
): void {
  const concreteBucket = pickConcreteBucket(pier.archetype, buckets);
  const rotY = pier.headingRad;
  const fx = Math.sin(rotY);
  const fz = Math.cos(rotY);
  const lx = fz;
  const lz = -fx;

  const capH = pier.archetype === 'trabablas_interchange' ? 0.78 : 0.68;
  const capW = pier.isPortalBent
    ? pier.portalHalfSpanMeters * 2 + 1.5
    : Math.max(pier.widthMeters * 0.92, 4.4);
  const capDepth = pier.archetype === 'trabablas_interchange' ? 1.55 : 1.35;
  const capCenterY = pier.topY - capH * 0.5;

  // 1. Crosshead pier cap beam
  concreteBucket.push(
    createOrientedBox(pier.x, capCenterY, pier.z, capW, capH, capDepth, rotY)
  );

  // 2. Dark neoprene elastomeric bearing pads seating the longitudinal girders on top of the pier cap
  const bearingCount = Math.max(3, Math.min(5, Math.round(pier.widthMeters / 2.2)));
  const bearingSpan = Math.max(2.0, pier.widthMeters - 1.2);
  for (let b = 0; b < bearingCount; b += 1) {
    const frac = bearingCount > 1 ? b / (bearingCount - 1) - 0.5 : 0;
    const lat = frac * bearingSpan;
    buckets.girderSoffitGeos.push(
      createOrientedBox(
        pier.x + lx * lat,
        pier.topY + 0.06,
        pier.z + lz * lat,
        0.52,
        0.16,
        0.64,
        rotY
      )
    );
  }

  // 3. Archetype-specific columns & stepped foundation plinths
  const colTopY = pier.topY - capH;
  const colH = Math.max(0.8, colTopY - pier.baseY);
  const colMidY = pier.baseY + colH * 0.5;
  const plinthH = 0.85;
  const plinthY = pier.baseY + plinthH * 0.5;

  const addColumnWithPlinth = (cx: number, cz: number, radiusTop: number, radiusBot: number, rect: boolean): void => {
    if (rect) {
      concreteBucket.push(
        createOrientedBox(cx, colMidY, cz, radiusTop * 2, colH, radiusBot * 1.9, rotY)
      );
      concreteBucket.push(
        createOrientedBox(cx, plinthY, cz, radiusTop * 2.55, plinthH, radiusBot * 2.45, rotY)
      );
    } else {
      const col = new THREE.CylinderGeometry(radiusTop, radiusBot, colH, 10);
      col.translate(cx, colMidY, cz);
      concreteBucket.push(col);
      concreteBucket.push(
        createOrientedBox(cx, plinthY, cz, radiusBot * 2.65, plinthH, radiusBot * 2.65, rotY)
      );
    }
  };

  if (pier.isPortalBent) {
    const isRect = pier.archetype === 'mbare_viaduct';
    for (const side of [-1, 1] as const) {
      const cx = pier.x + lx * side * pier.portalHalfSpanMeters;
      const cz = pier.z + lz * side * pier.portalHalfSpanMeters;
      addColumnWithPlinth(cx, cz, 0.52, 0.62, isRect);
    }
  } else if (pier.archetype === 'trabablas_interchange') {
    // Sculpted flared hammerhead / V-pier stem (iconic modern Trabablas precast aesthetic)
    addColumnWithPlinth(pier.x, pier.z, 0.92, 0.72, false);
    // Flared twin haunch brackets under crosshead cap
    const haunchY = colTopY - 0.55;
    concreteBucket.push(
      createOrientedBox(pier.x, haunchY, pier.z, capW * 0.62, 0.72, capDepth * 0.84, rotY)
    );
  } else if (pier.archetype === 'mbare_viaduct') {
    // 1970s Harare chamfered rectangular twin-column viaduct pier
    const offset = Math.max(1.3, pier.widthMeters * 0.28);
    for (const side of [-1, 1] as const) {
      addColumnWithPlinth(pier.x + lx * side * offset, pier.z + lz * side * offset, 0.48, 0.54, true);
    }
  } else {
    // Highway overpass / river bridge cylindrical pier with foundation plinth
    addColumnWithPlinth(pier.x, pier.z, 0.58, 0.68, false);
  }
}

/** Fixed world positions for 22 m high-mast LED floodlight towers at Trabablas & Mbare interchanges. */
const HIGH_MAST_LIGHT_ANCHORS: ReadonlyArray<{ x: number; z: number; heightM: number }> = [
  // Trabablas / Mbudzi Interchange focal islands (verified clear of carriageways)
  { x: -6415, z: 9998, heightM: 22 },
  { x: -6512, z: 10042, heightM: 22 },
  { x: -6592, z: 9955, heightM: 22 },
  { x: -6352, z: 10040, heightM: 20 },
  // Mbare Flyover Complex focal islands
  { x: -782, z: 1742, heightM: 18 },
  { x: -846, z: 1756, heightM: 18 },
];

export function appendHighMastLightTowersForChunk(
  chunkMinX: number,
  chunkMaxX: number,
  chunkMinZ: number,
  chunkMaxZ: number,
  buckets: ElevatedChunkGeoBuckets
): void {
  for (let i = 0; i < HIGH_MAST_LIGHT_ANCHORS.length; i += 1) {
    const a = HIGH_MAST_LIGHT_ANCHORS[i];
    if (a.x < chunkMinX || a.x >= chunkMaxX || a.z < chunkMinZ || a.z >= chunkMaxZ) continue;
    const baseY = sampleHarareElevationMeters(a.x, a.z);
    // Concrete octagonal pedestal base
    buckets.trabablasConcreteGeos.push(
      createOrientedBox(a.x, baseY + 0.65, a.z, 1.35, 1.5, 1.35, 0)
    );
    // Tapered galvanized steel mast
    const mast = new THREE.CylinderGeometry(0.14, 0.34, a.heightM, 8);
    mast.translate(a.x, baseY + 1.2 + a.heightM * 0.5, a.z);
    buckets.steelRailGeos.push(mast);
    // 4-way LED luminaire head ring at mast crown
    const crownY = baseY + 1.2 + a.heightM;
    buckets.steelRailGeos.push(
      createOrientedBox(a.x, crownY, a.z, 2.2, 0.24, 0.42, 0),
      createOrientedBox(a.x, crownY, a.z, 0.42, 0.24, 2.2, 0)
    );
  }
}
