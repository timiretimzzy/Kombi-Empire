/**
 * KE-SOUND1 versioned local audio settings with backward-compatible migration
 * from the KE-BETA1 keys `kombi_empire_audio_muted` / `kombi_empire_audio_mix`.
 *
 * Audio preferences intentionally stay OUTSIDE Save V12: they are device-level
 * presentation settings, not campaign state.
 */

import type { AudioMixPatch, AudioMixSettings } from './audioTypes';

export const AUDIO_SETTINGS_VERSION = 2;
export const AUDIO_SETTINGS_STORAGE_KEY = 'kombi_empire_audio_settings_v2';
export const LEGACY_AUDIO_MUTED_KEY = 'kombi_empire_audio_muted';
export const LEGACY_AUDIO_MIX_KEY = 'kombi_empire_audio_mix';

export const DEFAULT_AUDIO_MIX: AudioMixSettings = Object.freeze({
  muted: false,
  masterVolume: 0.85,
  engineVolume: 0.72,
  trafficVolume: 0.68,
  crowdEnvironmentVolume: 0.62,
  effectsVolume: 0.85,
  voiceVolume: 0.78,
  sfxVolume: 0.85,
});

function clamp01(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function safeStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function sanitizeAudioMix(raw: unknown): AudioMixSettings {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const effects = clamp01(
    source.effectsVolume ?? source.sfxVolume,
    DEFAULT_AUDIO_MIX.effectsVolume
  );
  return {
    muted: typeof source.muted === 'boolean' ? source.muted : DEFAULT_AUDIO_MIX.muted,
    masterVolume: clamp01(source.masterVolume, DEFAULT_AUDIO_MIX.masterVolume),
    engineVolume: clamp01(source.engineVolume, DEFAULT_AUDIO_MIX.engineVolume),
    trafficVolume: clamp01(source.trafficVolume, DEFAULT_AUDIO_MIX.trafficVolume),
    crowdEnvironmentVolume: clamp01(
      source.crowdEnvironmentVolume,
      DEFAULT_AUDIO_MIX.crowdEnvironmentVolume
    ),
    effectsVolume: effects,
    voiceVolume: clamp01(source.voiceVolume, DEFAULT_AUDIO_MIX.voiceVolume),
    sfxVolume: effects,
  };
}

function migrateLegacyMix(storage: Storage | null): AudioMixSettings {
  const mix: AudioMixSettings = { ...DEFAULT_AUDIO_MIX };
  if (!storage) return mix;
  try {
    if (storage.getItem(LEGACY_AUDIO_MUTED_KEY) === '1') mix.muted = true;
    const rawLegacy = storage.getItem(LEGACY_AUDIO_MIX_KEY);
    if (rawLegacy) {
      const legacy = JSON.parse(rawLegacy) as Record<string, unknown>;
      const migrated = sanitizeAudioMix({
        muted: mix.muted,
        masterVolume: legacy.masterVolume ?? mix.masterVolume,
        engineVolume: legacy.engineVolume ?? mix.engineVolume,
        sfxVolume: legacy.sfxVolume ?? mix.effectsVolume,
      });
      Object.assign(mix, migrated);
    }
  } catch {
    // Ignore corrupt legacy values and keep safe defaults.
  }
  return mix;
}

export function loadAudioMix(): AudioMixSettings {
  const storage = safeStorage();
  if (!storage) return { ...DEFAULT_AUDIO_MIX };
  try {
    const rawV2 = storage.getItem(AUDIO_SETTINGS_STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as { version?: number; settings?: unknown };
      if (parsed && parsed.version === AUDIO_SETTINGS_VERSION && parsed.settings) {
        return sanitizeAudioMix(parsed.settings);
      }
    }
  } catch {
    // Fall through to legacy/default migration.
  }
  const migrated = migrateLegacyMix(storage);
  saveAudioMix({}, migrated);
  return migrated;
}

export function saveAudioMix(patch: AudioMixPatch, base?: AudioMixSettings): AudioMixSettings {
  // `sfxVolume` is a deprecated alias accepted from RC5 callers. Normalise it
  // before sanitisation so a patch-only legacy update cannot be shadowed by
  // `effectsVolume` already present in the base settings.
  const normalisedPatch: AudioMixPatch = { ...patch };
  if (normalisedPatch.sfxVolume !== undefined && normalisedPatch.effectsVolume === undefined) {
    normalisedPatch.effectsVolume = normalisedPatch.sfxVolume;
  }
  const next = sanitizeAudioMix({ ...(base ?? loadAudioMix()), ...normalisedPatch });
  const storage = safeStorage();
  if (storage) {
    try {
      storage.setItem(
        AUDIO_SETTINGS_STORAGE_KEY,
        JSON.stringify({ version: AUDIO_SETTINGS_VERSION, settings: next })
      );
      // Keep legacy keys coherent for older clients rolling back to RC5.
      storage.setItem(LEGACY_AUDIO_MUTED_KEY, next.muted ? '1' : '0');
      storage.setItem(
        LEGACY_AUDIO_MIX_KEY,
        JSON.stringify({
          masterVolume: next.masterVolume,
          engineVolume: next.engineVolume,
          sfxVolume: next.effectsVolume,
        })
      );
    } catch {
      // Storage failures must never break gameplay.
    }
  }
  return next;
}
