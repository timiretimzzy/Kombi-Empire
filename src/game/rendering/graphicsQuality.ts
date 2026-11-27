/**
 * Kombi Empire — Graphics Quality Profiles (`KE-BETA4`)
 * -----------------------------------------------------
 * Player-configurable Low / Balanced / High rendering presets that scale
 * pixel ratio, shadow maps, open-world driving streaming radius, building/prop
 * density, and rain particle density cleanly WITHOUT compromising Harare art
 * direction or touching simulation state.
 */

export type GraphicsQualityPreset = 'low' | 'balanced' | 'high';

export interface GraphicsQualityConfig {
  id: GraphicsQualityPreset;
  label: string;
  description: string;
  maxPixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: 512 | 1024;
  drivingShadowRefreshStride: number; // 0 = off, N = refresh every Nth frame
  drivingChunkRadius: number;
  drivingBuildingRadius: number;
  drivingSmallPropRadius: number;
  drivingBuildingsPerChunk: number;
  drivingPropsPerChunk: number;
  rainParticleCount: number;
  fogFarScale: number;
}

export const GRAPHICS_QUALITY_PRESETS: Record<GraphicsQualityPreset, GraphicsQualityConfig> = {
  low: {
    id: 'low',
    label: 'Low (Battery & Mobile)',
    description: '0.78x scale, grounded contact shadows, frustum-culled GPU instancing for mobile & integrated GPUs.',
    maxPixelRatio: 0.78,
    shadowsEnabled: false,
    shadowMapSize: 512,
    drivingShadowRefreshStride: 0,
    drivingChunkRadius: 300,
    drivingBuildingRadius: 250,
    drivingSmallPropRadius: 135,
    drivingBuildingsPerChunk: 30,
    drivingPropsPerChunk: 18,
    rainParticleCount: 240,
    fogFarScale: 0.56,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced (Recommended)',
    description: 'Crisp resolution, grounded contact shadows in Driving Mode, frustum-culled 340 m Harare skyline.',
    maxPixelRatio: 0.92,
    shadowsEnabled: true,
    shadowMapSize: 512,
    drivingShadowRefreshStride: 0, // Driving Mode uses crisp zero-FBO grounded contact shadow; Management Mode keeps real shadows!
    drivingChunkRadius: 400,
    drivingBuildingRadius: 340,
    drivingSmallPropRadius: 175,
    drivingBuildingsPerChunk: 40,
    drivingPropsPerChunk: 26,
    rainParticleCount: 440,
    fogFarScale: 0.70,
  },
  high: {
    id: 'high',
    label: 'High (Desktop Visuals)',
    description: '1.35x crisp resolution, 1024px real-time PCF shadows, 620 m driving horizon & full streetscape.',
    maxPixelRatio: 1.35,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    drivingShadowRefreshStride: 2,
    drivingChunkRadius: 640,
    drivingBuildingRadius: 620,
    drivingSmallPropRadius: 300,
    drivingBuildingsPerChunk: 64,
    drivingPropsPerChunk: 44,
    rainParticleCount: 900,
    fogFarScale: 1.0,
  },
};

const STORAGE_KEY = 'kombi_empire_graphics_quality_v1';

export function getDefaultGraphicsQualityPreset(): GraphicsQualityPreset {
  if (typeof window !== 'undefined') {
    const isNarrowMobile = window.innerWidth <= 768;
    const cores = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency ?? 4) : 4;
    if (isNarrowMobile && cores <= 4) return 'low';
  }
  return 'balanced';
}

export function loadGraphicsQualityPreset(): GraphicsQualityPreset {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw === 'low' || raw === 'balanced' || raw === 'high') {
        return raw;
      }
    }
  } catch {
    // Ignore storage read errors in restricted environments
  }
  return getDefaultGraphicsQualityPreset();
}

export function saveGraphicsQualityPreset(preset: GraphicsQualityPreset): GraphicsQualityConfig {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, preset);
    }
  } catch {
    // Ignore storage write errors
  }
  return GRAPHICS_QUALITY_PRESETS[preset];
}

export function getGraphicsQualityConfig(preset: GraphicsQualityPreset): GraphicsQualityConfig {
  return GRAPHICS_QUALITY_PRESETS[preset];
}
