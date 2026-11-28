import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HarareAudioEngine } from '../../src/game/audio/harareAudio';
import { AudioDirector } from '../../src/game/audio/audioDirector';
import { AUDIO_ASSET_MANIFEST } from '../../src/game/audio/audioAssets';
import {
  AUDIO_SETTINGS_STORAGE_KEY,
  DEFAULT_AUDIO_MIX,
  LEGACY_AUDIO_MIX_KEY,
  LEGACY_AUDIO_MUTED_KEY,
  loadAudioMix,
  sanitizeAudioMix,
  saveAudioMix,
} from '../../src/game/audio/audioSettings';
import type { AudioFrameState } from '../../src/game/audio/audioTypes';

function makeStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    clear: () => values.clear(),
    getItem: (key: string) => values.get(key) ?? null,
    key: (index: number) => Array.from(values.keys())[index] ?? null,
    removeItem: (key: string) => { values.delete(key); },
    setItem: (key: string, value: string) => { values.set(key, String(value)); },
  } as Storage;
}

function makeFrame(overrides: Partial<AudioFrameState> = {}): AudioFrameState {
  return {
    active: true,
    vehicleId: 'old_hiace',
    engineRunning: true,
    rpm: 1800,
    throttle: 0.4,
    speedKmh: 42,
    gear: '2',
    braking: false,
    handbrakeEngaged: false,
    reversing: false,
    perspective: 'exterior',
    isRaining: false,
    minuteOfDay: 8 * 60,
    position: { x: 0, z: 0, headingRad: 0 },
    passengersOnBoard: 6,
    chassisBounceVel: 0.2,
    zone: {
      districtId: 'mbare',
      districtName: 'Mbare',
      zoneKind: 'rank',
      roadClass: 'primary',
      surfaceClass: 'rough',
      surfaceFriction: 0.62,
      onRoad: true,
      rankProximity: 0.9,
      rankWaitingPassengers: 55,
      nearbyPoiKind: 'bus_stop',
    },
    nearbyTraffic: [],
    ...overrides,
  };
}

describe('KE-SOUND1 audio settings', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', makeStorage());
  });

  it('clamps values and keeps the legacy sfx alias coherent', () => {
    const mix = sanitizeAudioMix({
      masterVolume: 4,
      engineVolume: -2,
      effectsVolume: 0.4,
      sfxVolume: 0.9,
      voiceVolume: Number.NaN,
    });
    expect(mix.masterVolume).toBe(1);
    expect(mix.engineVolume).toBe(0);
    expect(mix.effectsVolume).toBe(0.4);
    expect(mix.sfxVolume).toBe(0.4);
    expect(mix.voiceVolume).toBe(DEFAULT_AUDIO_MIX.voiceVolume);
  });

  it('migrates KE-BETA1 localStorage keys into versioned settings', () => {
    localStorage.setItem(LEGACY_AUDIO_MUTED_KEY, '1');
    localStorage.setItem(
      LEGACY_AUDIO_MIX_KEY,
      JSON.stringify({ masterVolume: 0.5, engineVolume: 0.3, sfxVolume: 0.2 })
    );
    const migrated = loadAudioMix();
    expect(migrated.muted).toBe(true);
    expect(migrated.masterVolume).toBe(0.5);
    expect(migrated.engineVolume).toBe(0.3);
    expect(migrated.effectsVolume).toBe(0.2);
    expect(localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY)).toContain('"version":2');
  });

  it('persists independent category changes and restores legacy keys', () => {
    const first = saveAudioMix({ crowdEnvironmentVolume: 0.11, voiceVolume: 0.22 });
    const second = saveAudioMix({ trafficVolume: 0.33 }, first);
    expect(second.crowdEnvironmentVolume).toBe(0.11);
    expect(second.voiceVolume).toBe(0.22);
    expect(second.trafficVolume).toBe(0.33);
    expect(second.engineVolume).toBe(DEFAULT_AUDIO_MIX.engineVolume);
    expect(localStorage.getItem(LEGACY_AUDIO_MIX_KEY)).toContain('"sfxVolume"');
  });

  it('applies a patch-only legacy sfxVolume alias to the effects bus', () => {
    const engine = new HarareAudioEngine();
    expect(engine.getMixSettings().effectsVolume).toBe(DEFAULT_AUDIO_MIX.effectsVolume);

    const patch = { sfxVolume: 0.2 };
    const mix = engine.updateMixSettings(patch);

    expect(mix.effectsVolume).toBe(0.2);
    expect(mix.sfxVolume).toBe(0.2);
    expect(patch).toEqual({ sfxVolume: 0.2 });
    expect(JSON.parse(localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY) ?? '{}')).toMatchObject({
      version: 2,
      settings: { effectsVolume: 0.2, sfxVolume: 0.2 },
    });
    engine.dispose();
  });
});

describe('KE-SOUND1 audio backend lifecycle (headless)', () => {
  it('never throws for new cues, diagnostics, gesture unlock or repeated dispose', () => {
    const engine = new HarareAudioEngine();
    expect(() => {
      engine.attachGestureUnlock([]);
      engine.resumeContext();
      engine.setVehicleProfile('newer_hiace');
      engine.playHorn(0.8, -0.4);
      engine.playBrake();
      engine.playDoor();
      engine.playIndicator();
      engine.playPassengerBoard();
      engine.playPassengerAlight();
      engine.playRefuel();
      engine.playRepair();
      engine.playCheckpoint();
      engine.playTrafficPassBy(0.5, 0.3);
      engine.playBirdChirp();
      engine.playThunder();
      engine.playWiper();
      engine.playVoiceAsset('voice/conductor/mbare_departure');
      expect(engine.getDiagnostics().activeVoices).toBe(0);
    }).not.toThrow();
    expect(() => {
      engine.dispose();
      engine.dispose();
    }).not.toThrow();
  });

  it('replaces curated zone and rain beds instead of stacking them on transitions', () => {
    const engine = new HarareAudioEngine();
    const stopAssetLoop = vi.spyOn(engine, 'stopAssetLoop');
    const updateAssetLoop = vi.spyOn(engine, 'updateAssetLoop').mockReturnValue(true);

    engine.updateEnvironmentBed({
      crowdLevel: 0.6,
      trafficLevel: 0.4,
      windLevel: 0.1,
      birdLevel: 0.2,
      perspective: 'exterior',
      assetId: 'bed/urban_courtyard',
    });
    engine.updateEnvironmentBed({
      crowdLevel: 0.6,
      trafficLevel: 0.4,
      windLevel: 0.1,
      birdLevel: 0.2,
      perspective: 'exterior',
      assetId: 'bed/industrial_street',
    });
    expect(stopAssetLoop).toHaveBeenCalledWith('bed/urban_courtyard');
    expect(updateAssetLoop.mock.calls.map((call) => call[0])).toEqual([
      'bed/urban_courtyard',
      'bed/industrial_street',
    ]);
    expect(engine.getDiagnostics().activeAssetLoopIds).toEqual([]);

    stopAssetLoop.mockClear();
    updateAssetLoop.mockClear();
    engine.updateRainAmbience(true, 0.7, 'exterior');
    engine.updateRainAmbience(true, 0.7, 'interior');
    expect(stopAssetLoop).toHaveBeenCalledWith('bed/rain_exterior');
    expect(updateAssetLoop.mock.calls.map((call) => call[0])).toEqual([
      'bed/rain_exterior',
      'bed/rain_interior',
    ]);
    engine.dispose();
  });

  it('exposes only curated assets and degrades safely before decode', async () => {
    const definitions = Object.values(AUDIO_ASSET_MANIFEST);
    expect(definitions).toHaveLength(13);
    expect(new Set(definitions.map((asset) => asset.url)).size).toBe(13);
    expect(definitions.every((asset) => asset.url.startsWith('audio/'))).toBe(true);

    const engine = new HarareAudioEngine();
    expect(engine.hasAsset('cue/car_door')).toBe(false);
    expect(engine.playAssetCue('cue/car_door')).toBe(false);
    expect(engine.getDiagnostics()).toMatchObject({ expectedAssets: 13, loadedAssets: 0 });
    await expect(engine.preloadAssets()).resolves.toBeUndefined();
    engine.dispose();
  });
});

describe('KE-SOUND1 AudioDirector', () => {
  let nowMs: number;
  let engine: HarareAudioEngine;
  let director: AudioDirector;

  beforeEach(() => {
    nowMs = 1000;
    engine = new HarareAudioEngine();
    director = new AudioDirector(engine, { now: () => nowMs });
  });

  it('maps cue events to the backend and enforces anti-repeat gaps', () => {
    const horn = vi.spyOn(engine, 'playHorn');
    director.emit({ id: 'horn', intensity: 0.7, pan: -0.5 });
    director.emit({ id: 'horn', intensity: 0.7 });
    expect(horn).toHaveBeenCalledTimes(1);
    expect(horn).toHaveBeenCalledWith(0.7, -0.5);
    expect(director.getDiagnostics()).toMatchObject({ cueCount: 1, lastCueId: 'horn' });
    nowMs += 400;
    director.emit({ id: 'horn' });
    expect(horn).toHaveBeenCalledTimes(2);
    expect(director.getDiagnostics().cueCount).toBe(2);
  });

  it('counts the engine-start cue and exposes presentation diagnostics', () => {
    const start = vi.spyOn(engine, 'playEngineStart');
    director.enterDrivingMode('old_hiace');
    expect(start).toHaveBeenCalledTimes(1);
    expect(director.getDiagnostics()).toMatchObject({
      cueCount: 1,
      lastCueId: 'engine_start',
      voiceAssetsEnabled: false,
      vehicleId: 'old_hiace',
      vehicleBaseFrequencyHz: 38,
      activeAssetLoopIds: [],
    });
  });

  it('maps simulation frame state into engine, road and environment layers', () => {
    const engineState = vi.spyOn(engine, 'updateEngineState');
    const roadState = vi.spyOn(engine, 'updateRoadState');
    const trafficBed = vi.spyOn(engine, 'updateTrafficBed');
    const environment = vi.spyOn(engine, 'updateEnvironmentBed');

    director.update(makeFrame({ perspective: 'interior' }), 5);

    expect(engineState).toHaveBeenCalledWith(
      expect.objectContaining({ rpm: 1800, perspective: 'interior', engineRunning: true })
    );
    expect(engineState.mock.calls[0][0].throttle).toBeGreaterThan(0.35);
    expect(roadState).toHaveBeenCalledWith(
      expect.objectContaining({ surfaceClass: 'rough', perspective: 'interior' })
    );
    expect(trafficBed).toHaveBeenCalled();
    expect(environment.mock.calls[0][0].crowdLevel).toBeGreaterThan(0.5);

    const quietEnvironment = environment.mock.calls[0][0];
    director.update(
      makeFrame({
        zone: {
          districtId: 'borrowdale',
          districtName: 'Borrowdale',
          zoneKind: 'quiet',
          roadClass: 'residential',
          surfaceClass: 'asphalt',
          surfaceFriction: 0.9,
          onRoad: true,
          rankProximity: 0,
          rankWaitingPassengers: 0,
        },
      }),
      5
    );
    expect(environment.mock.calls[1][0].crowdLevel).toBeLessThan(
      quietEnvironment.crowdLevel
    );
  });

  it('emits traffic pass-by only when a nearby vehicle crosses the range threshold', () => {
    const passBy = vi.spyOn(engine, 'playTrafficPassBy');
    const car = {
      id: 'civ-1',
      x: 45,
      z: 0,
      headingRad: Math.PI / 2,
      speedKmh: 52,
      distanceMeters: 45,
    };
    director.update(makeFrame({ nearbyTraffic: [car] }));
    expect(passBy).not.toHaveBeenCalled();
    director.update(makeFrame({ nearbyTraffic: [{ ...car, distanceMeters: 20 }] }));
    expect(passBy).toHaveBeenCalledTimes(1);
    expect(passBy.mock.calls[0][1]).toBeGreaterThan(0);
  });

  it('stops every continuous layer when driving mode exits', () => {
    const stopEngine = vi.spyOn(engine, 'stopDrivingEngine');
    const stopRoad = vi.spyOn(engine, 'stopRoadLayers');
    const stopTraffic = vi.spyOn(engine, 'stopTrafficBed');
    const stopEnvironment = vi.spyOn(engine, 'stopEnvironmentLayers');
    const stopRain = vi.spyOn(engine, 'stopRainAmbience');
    director.exitDrivingMode();
    expect(stopEngine).toHaveBeenCalledTimes(1);
    expect(stopRoad).toHaveBeenCalledTimes(1);
    expect(stopTraffic).toHaveBeenCalledTimes(1);
    expect(stopEnvironment).toHaveBeenCalledTimes(1);
    expect(stopRain).toHaveBeenCalledTimes(1);
  });

  it('prefers a decoded curated cue over the procedural fallback', () => {
    const assetCue = vi.spyOn(engine, 'playAssetCue').mockReturnValue(true);
    const proceduralBrake = vi.spyOn(engine, 'playBrake');
    director.emit({ id: 'brake', intensity: 0.6 });
    expect(assetCue).toHaveBeenCalledWith('cue/pedal_brake', 0.6, 0);
    expect(proceduralBrake).not.toHaveBeenCalled();
  });

  it('selects the industrial zone bed for Southerton and passes camera perspective to rain', () => {
    const environment = vi.spyOn(engine, 'updateEnvironmentBed');
    const rain = vi.spyOn(engine, 'updateRainAmbience');
    director.update(
      makeFrame({
        isRaining: true,
        perspective: 'interior',
        zone: {
          districtId: 'southerton',
          districtName: 'Southerton',
          zoneKind: 'industrial',
          roadClass: 'primary',
          surfaceClass: 'asphalt',
          surfaceFriction: 0.85,
          onRoad: true,
          rankProximity: 0,
          rankWaitingPassengers: 0,
        },
      }),
      5
    );
    expect(environment.mock.calls[0][0].assetId).toBe('bed/industrial_street');
    expect(rain).toHaveBeenCalledWith(true, 1, 'interior');
  });
});
