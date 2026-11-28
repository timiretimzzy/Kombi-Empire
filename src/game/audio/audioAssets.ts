/**
 * KE-SOUND1 on-demand audio asset loader.
 *
 * Only curated, processed Sonniss candidates listed here are fetched. The
 * source bundle stays outside the repository and is never fetched as a
 * collection. Missing or failed decodes degrade gracefully to procedural
 * layers. Provenance/hashes are recorded in
 * docs/reports/KE-SOUND1_PROCESSED_ASSET_PROVENANCE.csv.
 */

import type { AudioCategory } from './audioTypes';

const BASE_URL = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');

export interface AudioAssetDefinition {
  id: string;
  url: string;
  category: AudioCategory;
  loop: boolean;
  baseVolume: number;
}

export const AUDIO_ASSET_MANIFEST: Readonly<Record<string, AudioAssetDefinition>> = Object.freeze({
  'bed/cabin_city_drive': {
    id: 'bed/cabin_city_drive',
    url: 'audio/beds/cabin_city_drive_loop.wav',
    category: 'traffic',
    loop: true,
    baseVolume: 0.5,
  },
  'bed/urban_courtyard': {
    id: 'bed/urban_courtyard',
    url: 'audio/beds/urban_courtyard_loop.wav',
    category: 'crowdEnvironment',
    loop: true,
    baseVolume: 0.5,
  },
  'bed/industrial_street': {
    id: 'bed/industrial_street',
    url: 'audio/beds/industrial_street_loop.wav',
    category: 'crowdEnvironment',
    loop: true,
    baseVolume: 0.5,
  },
  'bed/rain_exterior': {
    id: 'bed/rain_exterior',
    url: 'audio/beds/rain_exterior_loop.wav',
    category: 'crowdEnvironment',
    loop: true,
    baseVolume: 0.55,
  },
  'bed/rain_interior': {
    id: 'bed/rain_interior',
    url: 'audio/beds/rain_interior_loop.wav',
    category: 'crowdEnvironment',
    loop: true,
    baseVolume: 0.55,
  },
  'bed/wind_rattle': {
    id: 'bed/wind_rattle',
    url: 'audio/beds/wind_rattle_loop.wav',
    category: 'crowdEnvironment',
    loop: true,
    baseVolume: 0.42,
  },
  'cue/traffic_passby': {
    id: 'cue/traffic_passby',
    url: 'audio/cues/traffic_passby.wav',
    category: 'traffic',
    loop: false,
    baseVolume: 0.52,
  },
  'cue/truck_passby': {
    id: 'cue/truck_passby',
    url: 'audio/cues/truck_passby.wav',
    category: 'traffic',
    loop: false,
    baseVolume: 0.5,
  },
  'cue/car_door': {
    id: 'cue/car_door',
    url: 'audio/cues/car_door.wav',
    category: 'effects',
    loop: false,
    baseVolume: 0.48,
  },
  'cue/pedal_brake': {
    id: 'cue/pedal_brake',
    url: 'audio/cues/pedal_brake.wav',
    category: 'engine',
    loop: false,
    baseVolume: 0.4,
  },
  'cue/thunder': {
    id: 'cue/thunder',
    url: 'audio/cues/thunder.wav',
    category: 'crowdEnvironment',
    loop: false,
    baseVolume: 0.55,
  },
  'cue/dial_click': {
    id: 'cue/dial_click',
    url: 'audio/cues/dial_click.wav',
    category: 'effects',
    loop: false,
    baseVolume: 0.32,
  },
  'cue/switch_click': {
    id: 'cue/switch_click',
    url: 'audio/cues/switch_click.wav',
    category: 'effects',
    loop: false,
    baseVolume: 0.32,
  },
});

const decodedAssets = new Map<string, AudioBuffer>();

export function registerDecodedAudioAsset(id: string, buffer: AudioBuffer): void {
  decodedAssets.set(id, buffer);
}

export function getDecodedAudioAsset(id: string): AudioBuffer | null {
  return decodedAssets.get(id) ?? null;
}

export function hasDecodedAudioAsset(id: string): boolean {
  return decodedAssets.has(id);
}

export function clearDecodedAudioAssets(): void {
  decodedAssets.clear();
}

export function listAudioAssetIds(): string[] {
  return Object.keys(AUDIO_ASSET_MANIFEST);
}

function resolveAssetUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return `${BASE_URL}${url.replace(/^\//, '')}`;
}

export async function loadAudioAsset(
  ctx: AudioContext,
  id: string
): Promise<AudioBuffer | null> {
  const existing = decodedAssets.get(id);
  if (existing) return existing;
  const definition = AUDIO_ASSET_MANIFEST[id];
  if (!definition || typeof fetch !== 'function') return null;
  try {
    const response = await fetch(resolveAssetUrl(definition.url));
    if (!response.ok) return null;
    const bytes = await response.arrayBuffer();
    const decoded = await ctx.decodeAudioData(bytes);
    decodedAssets.set(id, decoded);
    return decoded;
  } catch {
    return null;
  }
}
