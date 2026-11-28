/**
 * KE-SOUND1 AudioDirector — the single presentation-facing audio facade.
 *
 * Translates simulation/world/camera state into backend layer targets and maps
 * gameplay events to cues. It never mutates simulation state.
 */

import { HarareAudioEngine } from './harareAudio';
import { getVehicleAudioProfile, getZoneAudioProfile } from './audioProfiles';
import type {
  AudioCameraPerspective,
  AudioCueEvent,
  AudioCueId,
  AudioFrameState,
  AudioMixPatch,
  AudioMixSettings,
  AudioVehicleId,
  ZoneAudioProfile,
} from './audioTypes';

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function lerp(a: number, b: number, alpha: number): number {
  return a + (b - a) * alpha;
}

function blendZoneProfile(
  from: ZoneAudioProfile,
  to: ZoneAudioProfile,
  alpha: number
): ZoneAudioProfile {
  return {
    kind: to.kind,
    crowdDensity: lerp(from.crowdDensity, to.crowdDensity, alpha),
    trafficDensity: lerp(from.trafficDensity, to.trafficDensity, alpha),
    vendorActivity: lerp(from.vendorActivity, to.vendorActivity, alpha),
    conductorActivity: lerp(from.conductorActivity, to.conductorActivity, alpha),
    environmentalTone: lerp(from.environmentalTone, to.environmentalTone, alpha),
    birdActivity: lerp(from.birdActivity, to.birdActivity, alpha),
    windActivity: lerp(from.windActivity, to.windActivity, alpha),
  };
}

const CUE_MIN_GAP_MS: Readonly<Partial<Record<AudioCueId, number>>> = {
  ui_click: 45,
  cash: 120,
  dispatch_horn: 350,
  horn: 350,
  engine_start: 800,
  engine_stop: 500,
  gear_shift: 160,
  brake: 280,
  door: 180,
  indicator: 140,
  passenger_board: 400,
  passenger_alight: 400,
  refuel: 500,
  repair: 500,
  checkpoint: 800,
  pothole_hit: 180,
  collision_impact: 250,
  wrong_way: 1200,
  traffic_passby: 750,
  thunder: 20000,
  wiper: 1300,
};

/** Curated one-shots preferred when decoded; procedural cues remain the fallback. */
const CUE_ASSET_MAP: Readonly<Partial<Record<AudioCueId, { id: string; volume: number }>>> = {
  brake: { id: 'cue/pedal_brake', volume: 1 },
  door: { id: 'cue/car_door', volume: 1 },
  indicator: { id: 'cue/switch_click', volume: 0.75 },
  passenger_board: { id: 'cue/car_door', volume: 0.9 },
  passenger_alight: { id: 'cue/car_door', volume: 0.8 },
  traffic_passby: { id: 'cue/traffic_passby', volume: 1 },
  thunder: { id: 'cue/thunder', volume: 1 },
};

const CONDUCTOR_VOICE_IDS = [
  'voice/conductor/mbare_departure',
  'voice/conductor/cbd_board',
  'voice/conductor/highfield_route',
  'voice/conductor/chitungwiza_route',
] as const;

const VENDOR_VOICE_IDS = [
  'voice/vendor/market_call',
  'voice/vendor/drinks_call',
] as const;

const PASSENGER_VOICE_IDS = [
  'voice/passenger/fare_question',
  'voice/passenger/destination_question',
] as const;

export interface AudioDirectorOptions {
  now?: () => number;
}

export class AudioDirector {
  private readonly now: () => number;
  private vehicleId: AudioVehicleId = 'old_hiace';
  private zoneProfile: ZoneAudioProfile = getZoneAudioProfile('quiet');
  private lastCueAt = new Map<AudioCueId, number>();
  private lastTrafficDistance = new Map<string, number>();
  private lastTrafficCueAt = new Map<string, number>();
  private lastWiperAt = 0;
  private lastBirdAt = 0;
  private lastThunderAt = 0;
  private lastVoiceAt = 0;
  private voiceCursor = 0;
  private engineRunning = true;
  private cueCount = 0;
  private lastCueId: AudioCueId | null = null;
  private disposed = false;
  /** No authentic Shona/English human recordings are integrated yet. */
  private readonly voiceAssetsEnabled = false;

  constructor(
    private readonly backend: HarareAudioEngine,
    options: AudioDirectorOptions = {}
  ) {
    this.now = options.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  }

  public attachGestureUnlock(targets: readonly EventTarget[]): void {
    this.backend.attachGestureUnlock(targets);
  }

  public getMixSettings(): AudioMixSettings {
    return this.backend.getMixSettings();
  }

  public updateMixSettings(patch: AudioMixPatch): AudioMixSettings {
    return this.backend.updateMixSettings(patch);
  }

  public isMuted(): boolean {
    return this.backend.isMuted();
  }

  public toggleMuted(): boolean {
    const muted = this.backend.toggleMuted();
    return muted;
  }

  public enterDrivingMode(vehicleId: AudioVehicleId): void {
    if (this.disposed) return;
    this.vehicleId = vehicleId;
    this.backend.setVehicleProfile(vehicleId);
    this.engineRunning = true;
    this.lastTrafficDistance.clear();
    this.lastTrafficCueAt.clear();
    this.emit({ id: 'engine_start' });
    void this.backend.preloadAssets();
  }

  public exitDrivingMode(): void {
    if (this.disposed) return;
    this.backend.stopDrivingEngine();
    this.backend.stopRoadLayers();
    this.backend.stopTrafficBed();
    this.backend.stopEnvironmentLayers();
    this.backend.stopRainAmbience();
    this.lastTrafficDistance.clear();
    this.lastTrafficCueAt.clear();
  }

  public update(frame: AudioFrameState, dtSeconds = 1 / 60): void {
    if (this.disposed || !frame.active) {
      this.exitDrivingMode();
      return;
    }

    if (frame.vehicleId !== this.vehicleId) {
      this.vehicleId = frame.vehicleId;
      this.backend.setVehicleProfile(frame.vehicleId);
    }

    const engineLoad = clamp01(
      frame.throttle * 0.72 +
        clamp01(frame.passengersOnBoard / 14) * 0.18 +
        clamp01(Math.abs(frame.chassisBounceVel) / 3) * 0.1
    );

    this.backend.updateEngineState({
      active: true,
      engineRunning: frame.engineRunning,
      rpm: frame.rpm,
      throttle: engineLoad,
      perspective: frame.perspective,
    });

    if (this.engineRunning && !frame.engineRunning) {
      this.emit({ id: 'engine_stop' });
    } else if (!this.engineRunning && frame.engineRunning) {
      this.emit({ id: 'engine_start' });
    }
    this.engineRunning = frame.engineRunning;

    this.backend.updateRoadState({
      speedKmh: frame.speedKmh,
      surfaceClass: frame.zone.surfaceClass,
      surfaceFriction: frame.zone.surfaceFriction,
      onRoad: frame.zone.onRoad,
      isRaining: frame.isRaining,
      perspective: frame.perspective,
      chassisBounceVel: frame.chassisBounceVel,
    });
    if (frame.braking && frame.speedKmh > 12) {
      this.emit({ id: 'brake', intensity: clamp01(frame.speedKmh / 80) });
    }

    const targetProfile = getZoneAudioProfile(frame.zone.zoneKind);
    const alpha = clamp01(1 - Math.exp(-Math.max(0, dtSeconds) * 0.9));
    this.zoneProfile = blendZoneProfile(this.zoneProfile, targetProfile, alpha);

    const peakHour = frame.minuteOfDay >= 360 && frame.minuteOfDay <= 570;
    const eveningPeak = frame.minuteOfDay >= 960 && frame.minuteOfDay <= 1140;
    const night = frame.minuteOfDay < 300 || frame.minuteOfDay > 1320;
    const timeFactor = night ? 0.45 : peakHour || eveningPeak ? 1.15 : 0.82;
    const rankBoost = clamp01(frame.zone.rankProximity) * 0.55;
    const waitingBoost = clamp01(frame.zone.rankWaitingPassengers / 70) * 0.35;
    const crowdLevel = clamp01(
      (this.zoneProfile.crowdDensity + rankBoost + waitingBoost) * timeFactor
    );
    const trafficLevel = clamp01(
      (this.zoneProfile.trafficDensity + rankBoost * 0.45) * timeFactor
    );
    const windLevel = clamp01(this.zoneProfile.windActivity);
    const birdLevel = clamp01(this.zoneProfile.birdActivity * (night ? 0 : 1));

    this.backend.updateTrafficBed(trafficLevel, frame.perspective);
    this.backend.updateEnvironmentBed({
      crowdLevel,
      trafficLevel,
      windLevel,
      birdLevel,
      perspective: frame.perspective,
      assetId:
        frame.zone.zoneKind === 'industrial' ? 'bed/industrial_street' : 'bed/urban_courtyard',
    });
    this.backend.updateRainAmbience(frame.isRaining, 1, frame.perspective);

    this.updateTrafficPassBys(frame);
    this.updateAmbientEvents(frame, crowdLevel, birdLevel);
    this.updateVoices(frame, crowdLevel);
  }

  private updateTrafficPassBys(frame: AudioFrameState): void {
    const activeIds = new Set<string>();
    for (const car of frame.nearbyTraffic) {
      activeIds.add(car.id);
      const previous = this.lastTrafficDistance.get(car.id);
      this.lastTrafficDistance.set(car.id, car.distanceMeters);
      if (previous === undefined || previous <= 34 || car.distanceMeters > 34) continue;
      const lastCue = this.lastTrafficCueAt.get(car.id) ?? Number.NEGATIVE_INFINITY;
      if (this.now() - lastCue < 1400) continue;
      this.lastTrafficCueAt.set(car.id, this.now());
      const rightX = Math.cos(frame.position.headingRad);
      const rightZ = -Math.sin(frame.position.headingRad);
      const dx = car.x - frame.position.x;
      const dz = car.z - frame.position.z;
      const lateral = dx * rightX + dz * rightZ;
      const pan = Math.max(-1, Math.min(1, lateral / 55));
      this.emit({
        id: 'traffic_passby',
        intensity: clamp01(1 - car.distanceMeters / 100),
        pan,
      });
    }
    for (const id of this.lastTrafficDistance.keys()) {
      if (!activeIds.has(id) && (this.lastTrafficDistance.get(id) ?? 0) > 90) {
        this.lastTrafficDistance.delete(id);
      }
    }
  }

  private updateAmbientEvents(
    frame: AudioFrameState,
    crowdLevel: number,
    birdLevel: number
  ): void {
    const now = this.now();
    if (frame.isRaining && frame.perspective === 'interior' && now - this.lastWiperAt > 1500) {
      this.lastWiperAt = now;
      this.emit({ id: 'wiper' });
    }
    if (
      birdLevel > 0.32 &&
      crowdLevel < 0.42 &&
      frame.minuteOfDay >= 330 &&
      frame.minuteOfDay <= 1110 &&
      now - this.lastBirdAt > 6200
    ) {
      this.lastBirdAt = now;
      this.backend.playBirdChirp();
    }
    if (frame.isRaining && this.zoneProfile.environmentalTone > 0.45 && now - this.lastThunderAt > 28000) {
      this.lastThunderAt = now;
      this.emit({ id: 'thunder', intensity: 0.55 });
    }
  }

  private updateVoices(frame: AudioFrameState, crowdLevel: number): void {
    if (!this.voiceAssetsEnabled) return;
    if (this.getMixSettings().voiceVolume <= 0.01 || crowdLevel < 0.28) return;
    const now = this.now();
    if (now - this.lastVoiceAt < 5200) return;
    const rankLike = frame.zone.zoneKind === 'rank' || frame.zone.rankProximity > 0.45;
    const pool = rankLike
      ? [...CONDUCTOR_VOICE_IDS, ...VENDOR_VOICE_IDS, ...PASSENGER_VOICE_IDS]
      : frame.zone.zoneKind === 'cbd' || frame.zone.zoneKind === 'commercial'
        ? [...VENDOR_VOICE_IDS, ...PASSENGER_VOICE_IDS]
        : [];
    if (pool.length === 0) return;
    this.lastVoiceAt = now;
    const id = pool[this.voiceCursor % pool.length];
    this.voiceCursor += 1;
    this.backend.playVoiceAsset(id, clamp01(0.5 + crowdLevel * 0.45));
  }

  public emit(event: AudioCueEvent): void {
    if (this.disposed) return;
    const now = this.now();
    const minGap = CUE_MIN_GAP_MS[event.id] ?? 0;
    const last = this.lastCueAt.get(event.id);
    if (last !== undefined && now - last < minGap) return;
    this.lastCueAt.set(event.id, now);
    this.cueCount += 1;
    this.lastCueId = event.id;
    const intensity = event.intensity === undefined ? 1 : clamp01(event.intensity);
    const pan = event.pan ?? 0;
    const b = this.backend;
    const cueAsset = CUE_ASSET_MAP[event.id];
    if (
      cueAsset &&
      b.playAssetCue(cueAsset.id, intensity * cueAsset.volume, pan)
    ) {
      return;
    }
    switch (event.id) {
      case 'ui_click': b.playClick(); break;
      case 'cash': b.playCoin(); break;
      case 'dispatch_horn': b.playDispatchHorn(); break;
      case 'construction': b.playConstruction(); break;
      case 'alert': b.playAlert(); break;
      case 'milestone': b.playMilestone(); break;
      case 'engine_start': b.playEngineStart(); break;
      case 'engine_stop': b.playEngineStop(); break;
      case 'gear_shift': b.playGearShift(); break;
      case 'brake': b.playBrake(intensity); break;
      case 'door': b.playDoor(); break;
      case 'indicator': b.playIndicator(); break;
      case 'horn': b.playHorn(intensity, pan); break;
      case 'pothole_hit': b.playPotholeThump(); break;
      case 'collision_impact': b.playCollisionImpact(); break;
      case 'wrong_way': b.playWrongWayBeep(); break;
      case 'passenger_board': b.playPassengerBoard(); break;
      case 'passenger_alight': b.playPassengerAlight(); break;
      case 'refuel': b.playRefuel(); break;
      case 'repair': b.playRepair(); break;
      case 'checkpoint': b.playCheckpoint(); break;
      case 'traffic_passby': b.playTrafficPassBy(intensity, pan); break;
      case 'thunder': b.playThunder(intensity); break;
      case 'wiper': b.playWiper(); break;
    }
  }

  // Convenience wrappers preserve the existing main.ts call sites while routing
  // every cue through this single facade.
  public playClick(): void { this.emit({ id: 'ui_click' }); }
  public playCoin(): void { this.emit({ id: 'cash' }); }
  public playDispatchHorn(): void { this.emit({ id: 'dispatch_horn' }); }
  public playConstruction(): void { this.emit({ id: 'construction' }); }
  public playAlert(): void { this.emit({ id: 'alert' }); }
  public playMilestone(): void { this.emit({ id: 'milestone' }); }
  public playEngineStart(): void { this.emit({ id: 'engine_start' }); }
  public playEngineStop(): void { this.emit({ id: 'engine_stop' }); }
  public playGearShift(): void { this.emit({ id: 'gear_shift' }); }
  public playPotholeThump(): void { this.emit({ id: 'pothole_hit' }); }
  public playCollisionImpact(): void { this.emit({ id: 'collision_impact' }); }
  public playWrongWayBeep(): void { this.emit({ id: 'wrong_way' }); }
  public playPassengerChime(): void { this.emit({ id: 'passenger_board' }); }
  public playHorn(): void { this.emit({ id: 'horn', intensity: 1 }); }
  public stopDrivingEngine(): void { this.backend.stopDrivingEngine(); }
  public stopRainAmbience(): void { this.backend.stopRainAmbience(); }

  public getDiagnostics(): {
    contextState: string;
    perspective: AudioCameraPerspective;
    activeVoices: number;
    activeAssetLoops: number;
    activeAssetLoopIds: string[];
    loadedAssets: number;
    expectedAssets: number;
    cueCount: number;
    lastCueId: AudioCueId | null;
    voiceAssetsEnabled: boolean;
    vehicleId: AudioVehicleId;
    vehicleBaseFrequencyHz: number;
    zoneKind: string;
    mix: AudioMixSettings;
  } {
    return {
      ...this.backend.getDiagnostics(),
      cueCount: this.cueCount,
      lastCueId: this.lastCueId,
      voiceAssetsEnabled: this.voiceAssetsEnabled,
      vehicleId: this.vehicleId,
      vehicleBaseFrequencyHz: getVehicleAudioProfile(this.vehicleId).baseFrequencyHz,
      zoneKind: this.zoneProfile.kind,
      mix: this.getMixSettings(),
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.exitDrivingMode();
    this.backend.dispose();
    this.disposed = true;
  }
}
