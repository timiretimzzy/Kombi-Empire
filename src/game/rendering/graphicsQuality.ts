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
  drivingChunkRadius: number;
  drivingBuildingsPerChunk: number;
  drivingPropsPerChunk: number;
  rainParticleCount: number;
  fogFarScale: number;
}

export const GRAPHICS_QUALITY_PRESETS: Record<GraphicsQualityPreset, GraphicsQualityConfig> = {
  low: {
    id: 'low',
    label: 'Low (Battery & Mobile)',
    description: '1.0x resolution, shadows off, compact driving stream radius for mid/low-tier phones.',
    maxPixelRatio: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    drivingChunkRadius: 460,
    drivingBuildingsPerChunk: 28,
    drivingPropsPerChunk: 18,
    rainParticleCount: 300,
    fogFarScale: 0.78,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced (Recommended)',
    description: '1.35x resolution, soft shadows, smooth 600 m driving horizon for laptops & modern phones.',
    maxPixelRatio: 1.35,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    drivingChunkRadius: 600,
    drivingBuildingsPerChunk: 48,
    drivingPropsPerChunk: 32,
    rainParticleCount: 600,
    fogFarScale: 0.92,
  },
  high: {
    id: 'high',
    label: 'High (Desktop Visuals)',
    description: '1.75x crisp resolution, full 1024px PCF shadows, 720 m driving horizon & full streetscape.',
    maxPixelRatio: 1.75,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    drivingChunkRadius: 720,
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
