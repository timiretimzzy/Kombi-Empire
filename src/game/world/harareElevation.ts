/**
 * KE-GEO1 — Harare Highveld Terrain Elevation Model (Pure TypeScript)
 * --------------------------------------------------------------------
 * Grounded in real Greater Harare Highveld topography (Zimbabwe Geological
 * Survey / SRTM datum: Rezende Bus Stop CBD ≈ 1,483 m ASL -> 0.0 m game Y).
 *
 * Uses smooth C1 radial-basis elevation anchors with a level CBD apron around
 * Rezende and gentle Highveld gradients (<= 2% grade) so 3D roads, markings,
 * bridges, vehicles, and stylized buildings conform cleanly without artificial
 * mountains or Z-fighting.
 *
 * Zero DOM / Three.js / Canvas / non-deterministic RNG dependencies.
 */

export const HARARE_DATUM_ASL_METERS = 1483.0;

interface ElevationAnchor {
  readonly name: string;
  /** World X in meters East of Rezende Bus Stop */
  readonly x: number;
  /** World Z in meters South of Rezende Bus Stop */
  readonly z: number;
  /** Real-world ASL offset relative to Harare CBD (1,483 m ASL) */
  readonly realDeltaAslM: number;
  /** Gentle game-world vertical offset (m) keeping driving grades smooth & realistic */
  readonly gameDeltaY: number;
  /** Gaussian influence radius (m) */
  readonly sigmaM: number;
}

const HARARE_ELEVATION_ANCHORS: readonly ElevationAnchor[] = [
  // Harare Kopje (1,528 m ASL — iconic granite hill immediately SW of Rezende)
  { name: 'Harare Kopje', x: -540, z: 780, realDeltaAslM: 45, gameDeltaY: 4.5, sigmaM: 520 },
  // Mukuvisi River / Mbare Valley (1,456 m ASL — southern drainage basin)
  { name: 'Mbare / Mukuvisi Valley', x: -1020, z: 3450, realDeltaAslM: -27, gameDeltaY: -2.8, sigmaM: 2200 },
  // Avondale / Mount Pleasant Northern Rise (1,508 m ASL)
  { name: 'Mount Pleasant Ridge', x: 700, z: -6350, realDeltaAslM: 25, gameDeltaY: 3.2, sigmaM: 3200 },
  // Vainona / Borrowdale Highveld Plateau (1,526 m ASL)
  { name: 'Borrowdale / Vainona Plateau', x: 5200, z: -8200, realDeltaAslM: 43, gameDeltaY: 4.8, sigmaM: 4500 },
  // Mabvuku / Tafara Eastern Ridge (1,512 m ASL)
  { name: 'Mabvuku / Tafara Ridge', x: 15000, z: 600, realDeltaAslM: 29, gameDeltaY: 3.4, sigmaM: 4200 },
  // Southerton / Highfield / Glen View Western Basin (1,464 m ASL)
  { name: 'Highfield / Glen View Basin', x: -8600, z: 7500, realDeltaAslM: -19, gameDeltaY: -2.0, sigmaM: 4500 },
  // Mufakose / Warren Park Gentle Slope (1,471 m ASL)
  { name: 'Mufakose / Warren Park', x: -11500, z: 2200, realDeltaAslM: -12, gameDeltaY: -1.4, sigmaM: 4000 },
  // Chitungwiza / Manyame Plain (1,449 m ASL)
  { name: 'Chitungwiza / Manyame Plain', x: 2800, z: 20400, realDeltaAslM: -34, gameDeltaY: -3.6, sigmaM: 5500 },
];

/** Smooth attenuation near Rezende CBD core (0..450 m) so Central Rank stays flat & crisp. */
function cbdFlatBlend(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  if (dist <= 220) return 0;
  if (dist >= 680) return 1;
  const t = (dist - 220) / (680 - 220);
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic game-world terrain height Y (in meters) at world coordinate (x, z).
 * Always 0.0 m inside the immediate Rezende Bus Stop apron, smoothly conforming
 * to Harare's real Highveld relief across the 18 districts.
 */
export function sampleHarareElevationMeters(x: number, z: number): number {
  const blend = cbdFlatBlend(x, z);
  if (blend <= 0) return 0;
  let y = 0;
  for (let i = 0; i < HARARE_ELEVATION_ANCHORS.length; i += 1) {
    const a = HARARE_ELEVATION_ANCHORS[i];
    const dx = x - a.x;
    const dz = z - a.z;
    const inv2Sig2 = 1 / (2 * a.sigmaM * a.sigmaM);
    y += a.gameDeltaY * Math.exp(-(dx * dx + dz * dz) * inv2Sig2);
  }
  return Number((y * blend).toFixed(3));
}

/**
 * Approximate real-world Harare elevation above sea level (m ASL) for the
 * Geographic Inspector and geospatial diagnostics.
 */
export function sampleHarareAslMeters(x: number, z: number): number {
  let delta = 0;
  for (let i = 0; i < HARARE_ELEVATION_ANCHORS.length; i += 1) {
    const a = HARARE_ELEVATION_ANCHORS[i];
    const dx = x - a.x;
    const dz = z - a.z;
    const inv2Sig2 = 1 / (2 * a.sigmaM * a.sigmaM);
    delta += a.realDeltaAslM * Math.exp(-(dx * dx + dz * dz) * inv2Sig2);
  }
  return Number((HARARE_DATUM_ASL_METERS + delta).toFixed(1));
}
