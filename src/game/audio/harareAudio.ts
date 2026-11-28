/**
 * KE-SOUND1 HarareAudioEngine — central browser Web Audio backend.
 *
 * Evolves the KE-BETA1 procedural engine into a multi-bus, simulation-driven
 * audio backend. All audio stays in the browser presentation layer: no pure-TS
 * simulation module imports this file. Raw Web Audio is used directly (no
 * THREE.AudioListener coupling), with optional StereoPannerNode for pass-bys.
 */

import { loadAudioMix, saveAudioMix } from './audioSettings';
import {
  AUDIO_ASSET_MANIFEST,
  getDecodedAudioAsset,
  hasDecodedAudioAsset,
  listAudioAssetIds,
  loadAudioAsset,
  registerDecodedAudioAsset,
} from './audioAssets';
import { getVehicleAudioProfile } from './audioProfiles';
import type {
  AudioCameraPerspective,
  AudioCategory,
  AudioMixPatch,
  AudioMixSettings,
  AudioSurfaceClass,
  AudioVehicleId,
  VehicleAudioProfile,
} from './audioTypes';

/** Backward-compatible alias retained for existing HUD/tests. */
export type { AudioMixSettings } from './audioTypes';

export interface EngineAudioState {
  active: boolean;
  engineRunning: boolean;
  rpm: number;
  throttle: number;
  perspective: AudioCameraPerspective;
}

export interface RoadAudioState {
  speedKmh: number;
  surfaceClass: AudioSurfaceClass;
  surfaceFriction: number;
  onRoad: boolean;
  isRaining: boolean;
  perspective: AudioCameraPerspective;
  chassisBounceVel: number;
}

export interface EnvironmentAudioState {
  crowdLevel: number;
  trafficLevel: number;
  windLevel: number;
  birdLevel: number;
  perspective: AudioCameraPerspective;
  /** Curated zone bed selected by AudioDirector; procedural fallback when absent. */
  assetId?: 'bed/urban_courtyard' | 'bed/industrial_street';
}

const BUSES: readonly AudioCategory[] = [
  'master',
  'engine',
  'traffic',
  'crowdEnvironment',
  'effects',
  'voice',
];

const MAX_ACTIVE_VOICES = 28;

interface EngineNodes {
  main: OscillatorNode;
  sub: OscillatorNode;
  filter: BiquadFilterNode;
  gain: GainNode;
}

interface LoopNodes {
  source: AudioBufferSourceNode;
  filter: BiquadFilterNode;
  gain: GainNode;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export class HarareAudioEngine {
  private ctx: AudioContext | null = null;
  private mix: AudioMixSettings;
  private readonly buses = new Map<AudioCategory, GainNode>();
  private readonly gestureCleanups: Array<() => void> = [];
  private readonly assetLoops = new Map<string, LoopNodes>();
  private activeZoneAssetId: 'bed/urban_courtyard' | 'bed/industrial_street' | null = null;
  private activeRainAssetId: 'bed/rain_interior' | 'bed/rain_exterior' | null = null;
  private activeVoiceCount = 0;
  private disposed = false;

  private profile: VehicleAudioProfile = getVehicleAudioProfile('old_hiace');
  private perspective: AudioCameraPerspective = 'exterior';

  private engineNodes: EngineNodes | null = null;
  private roadNodes: LoopNodes | null = null;
  private roadDetailNodes: LoopNodes | null = null;
  private trafficBedNodes: LoopNodes | null = null;
  private crowdNodes: LoopNodes | null = null;
  private windNodes: LoopNodes | null = null;
  private rainNodes: LoopNodes | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  constructor() {
    this.mix = loadAudioMix();
  }

  public getMixSettings(): AudioMixSettings {
    return { ...this.mix };
  }

  public updateMixSettings(patch: AudioMixPatch): AudioMixSettings {
    if (this.disposed) return this.getMixSettings();
    this.mix = saveAudioMix(patch, this.mix);
    this.applyMixToBuses();
    if (this.mix.muted || this.mix.masterVolume <= 0.001) {
      this.stopDrivingEngine();
      this.stopRoadLayers();
      this.stopRainAmbience();
      this.stopEnvironmentLayers();
      this.stopTrafficBed();
      this.stopAllAssetLoops();
    } else {
      void this.preloadAssets();
    }
    return this.getMixSettings();
  }

  public isMuted(): boolean {
    return this.mix.muted;
  }

  public setMuted(muted: boolean): void {
    this.updateMixSettings({ muted });
  }

  public toggleMuted(): boolean {
    this.setMuted(!this.mix.muted);
    if (!this.mix.muted) this.playClick();
    return this.mix.muted;
  }

  /** Resume from a real pointer/key/touch gesture to satisfy browser autoplay policy. */
  public attachGestureUnlock(targets: readonly EventTarget[]): void {
    if (this.disposed || typeof window === 'undefined') return;
    const events = ['pointerdown', 'keydown', 'touchstart'] as const;
    const unlock = (): void => {
      this.resumeContext();
      void this.preloadAssets();
      for (const cleanup of this.gestureCleanups.splice(0)) cleanup();
    };
    for (const target of targets) {
      for (const event of events) {
        target.addEventListener(event, unlock, { passive: true });
        this.gestureCleanups.push(() => target.removeEventListener(event, unlock));
      }
    }
  }

  public resumeContext(): AudioContext | null {
    if (this.disposed || this.mix.muted || this.mix.masterVolume <= 0.001) return null;
    return this.getContext();
  }

  private getContext(): AudioContext | null {
    if (this.disposed || this.mix.muted || this.mix.masterVolume <= 0.001) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    this.ensureBuses();
    return this.ctx;
  }

  private ensureBuses(): void {
    const ctx = this.ctx;
    if (!ctx || this.buses.size > 0) return;
    try {
      const master = ctx.createGain();
      master.connect(ctx.destination);
      this.buses.set('master', master);
      for (const category of BUSES) {
        if (category === 'master') continue;
        const gain = ctx.createGain();
        gain.connect(master);
        this.buses.set(category, gain);
      }
      this.applyMixToBuses();
    } catch {
      // Never throw on Web Audio restrictions.
    }
  }

  private applyMixToBuses(): void {
    const master = this.buses.get('master');
    if (master && this.ctx) {
      master.gain.setTargetAtTime(this.mix.muted ? 0 : this.mix.masterVolume, this.ctx.currentTime, 0.03);
    }
    const values: Record<Exclude<AudioCategory, 'master'>, number> = {
      engine: this.mix.engineVolume,
      traffic: this.mix.trafficVolume,
      crowdEnvironment: this.mix.crowdEnvironmentVolume,
      effects: this.mix.effectsVolume,
      voice: this.mix.voiceVolume,
    };
    for (const [category, value] of Object.entries(values) as Array<
      [Exclude<AudioCategory, 'master'>, number]
    >) {
      const gain = this.buses.get(category);
      if (gain && this.ctx) {
        gain.gain.setTargetAtTime(clamp01(value), this.ctx.currentTime, 0.03);
      }
    }
  }

  private bus(category: AudioCategory): GainNode | null {
    if (!this.ctx || this.buses.size === 0) return null;
    return this.buses.get(category) ?? null;
  }

  private canStartVoice(): boolean {
    return !this.disposed && !this.mix.muted && this.activeVoiceCount < MAX_ACTIVE_VOICES;
  }

  private trackVoice(source: AudioScheduledSourceNode, nodes: readonly AudioNode[]): void {
    this.activeVoiceCount += 1;
    source.onended = () => {
      this.activeVoiceCount = Math.max(0, this.activeVoiceCount - 1);
      for (const node of nodes) {
        try {
          node.disconnect();
        } catch {
          // ignore
        }
      }
    };
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) return this.noiseBuffer;
    try {
      const size = Math.floor(ctx.sampleRate * 2);
      const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < size; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.035 * white) / 1.035;
        data[i] = last * 3.2;
      }
      this.noiseBuffer = buffer;
      return buffer;
    } catch {
      return null;
    }
  }

  private createPanner(ctx: AudioContext, pan: number): StereoPannerNode | null {
    if (!Number.isFinite(pan) || Math.abs(pan) < 0.01) return null;
    try {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      return panner;
    } catch {
      return null;
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    category: AudioCategory = 'effects',
    startOffsetSec = 0,
    endFreq?: number,
    pan = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx || !this.canStartVoice()) return;
    const targetBus = this.bus(category);
    if (!targetBus || volume <= 0) return;
    try {
      const now = ctx.currentTime + Math.max(0, startOffsetSec);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const panner = this.createPanner(ctx, pan);
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), now);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.014, durationSec * 0.3));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(gain);
      if (panner) {
        gain.connect(panner);
        panner.connect(targetBus);
      } else {
        gain.connect(targetBus);
      }
      const nodes: AudioNode[] = panner ? [osc, gain, panner] : [osc, gain];
      this.trackVoice(osc, nodes);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Never throw on headless audio restrictions.
    }
  }

  private playNoiseBurst(
    durationSec: number,
    filterFreq: number,
    volume: number,
    category: AudioCategory,
    filterType: BiquadFilterType = 'bandpass',
    pan = 0,
    sweepToFreq?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx || !this.canStartVoice()) return;
    const targetBus = this.bus(category);
    const buffer = this.getNoiseBuffer(ctx);
    if (!targetBus || !buffer || volume <= 0) return;
    try {
      const now = ctx.currentTime;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(Math.max(40, filterFreq), now);
      filter.Q.value = 0.8;
      if (sweepToFreq !== undefined) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(40, sweepToFreq),
          now + durationSec
        );
      }
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.02, durationSec * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      const panner = this.createPanner(ctx, pan);
      source.connect(filter);
      filter.connect(gain);
      if (panner) {
        gain.connect(panner);
        panner.connect(targetBus);
      } else {
        gain.connect(targetBus);
      }
      const nodes: AudioNode[] = panner ? [source, filter, gain, panner] : [source, filter, gain];
      this.trackVoice(source, nodes);
      source.start(now);
      source.stop(now + durationSec + 0.02);
    } catch {
      // ignore
    }
  }

  private createLoop(
    filterType: BiquadFilterType,
    frequencyHz: number,
    category: AudioCategory,
    q = 0.7
  ): LoopNodes | null {
    const ctx = this.getContext();
    if (!ctx) return null;
    const targetBus = this.bus(category);
    const buffer = this.getNoiseBuffer(ctx);
    if (!targetBus || !buffer) return null;
    try {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = frequencyHz;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(targetBus);
      source.start();
      return { source, filter, gain };
    } catch {
      return null;
    }
  }

  private stopLoop(nodes: LoopNodes | null): void {
    if (!nodes) return;
    try {
      nodes.source.stop();
      nodes.source.disconnect();
      nodes.filter.disconnect();
      nodes.gain.disconnect();
    } catch {
      // ignore
    }
  }

  // ---------------------------------------------------------------------------
  // Curated Sonniss assets (graceful procedural fallback)
  // ---------------------------------------------------------------------------

  /** Fetch/decode curated assets after a user gesture; network/decode errors are non-fatal. */
  public async preloadAssets(): Promise<void> {
    const ctx = this.getContext();
    if (!ctx) return;
    await Promise.all(listAudioAssetIds().map((id) => loadAudioAsset(ctx, id)));
  }

  public hasAsset(id: string): boolean {
    return hasDecodedAudioAsset(id);
  }

  private createAssetLoop(
    id: string,
    category: AudioCategory,
    filterType: BiquadFilterType,
    frequencyHz: number,
    q: number
  ): LoopNodes | null {
    const ctx = this.getContext();
    const targetBus = this.bus(category);
    const buffer = getDecodedAudioAsset(id);
    if (!ctx || !targetBus || !buffer) return null;
    try {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = frequencyHz;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(targetBus);
      source.start();
      return { source, filter, gain };
    } catch {
      return null;
    }
  }

  /** Returns true only when a decoded curated bed is actively driving the layer. */
  public updateAssetLoop(
    id: string,
    level: number,
    category: AudioCategory,
    filterType: BiquadFilterType,
    frequencyHz: number,
    q = 0.7
  ): boolean {
    if (!hasDecodedAudioAsset(id)) {
      this.stopAssetLoop(id);
      return false;
    }
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return false;
    try {
      let nodes: LoopNodes | null | undefined = this.assetLoops.get(id);
      if (!nodes) {
        nodes = this.createAssetLoop(id, category, filterType, frequencyHz, q);
        if (!nodes) return false;
        this.assetLoops.set(id, nodes);
      }
      const base = AUDIO_ASSET_MANIFEST[id]?.baseVolume ?? 0.5;
      nodes.gain.gain.setTargetAtTime(
        base * clamp01(level),
        ctx.currentTime,
        0.25
      );
      nodes.filter.frequency.setTargetAtTime(frequencyHz, ctx.currentTime, 0.25);
      return true;
    } catch {
      return false;
    }
  }

  public stopAssetLoop(id: string): void {
    const nodes = this.assetLoops.get(id);
    if (!nodes) return;
    this.stopLoop(nodes);
    this.assetLoops.delete(id);
  }

  private stopAllAssetLoops(): void {
    for (const id of Array.from(this.assetLoops.keys())) this.stopAssetLoop(id);
    this.activeZoneAssetId = null;
    this.activeRainAssetId = null;
  }

  /** Play a curated one-shot. Returns false so callers can use a procedural fallback. */
  public playAssetCue(id: string, volume = 1, pan = 0): boolean {
    const definition = AUDIO_ASSET_MANIFEST[id];
    if (!definition || definition.loop) return false;
    const ctx = this.getContext();
    if (!ctx || !this.canStartVoice()) return false;
    const targetBus = this.bus(definition.category);
    const buffer = getDecodedAudioAsset(id);
    if (!buffer) {
      void loadAudioAsset(ctx, id);
      return false;
    }
    try {
      const now = ctx.currentTime;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.value = definition.baseVolume * clamp01(volume);
      const panner = this.createPanner(ctx, pan);
      source.connect(gain);
      if (panner) {
        gain.connect(panner);
        panner.connect(targetBus!);
      } else {
        gain.connect(targetBus!);
      }
      const nodes: AudioNode[] = panner ? [source, gain, panner] : [source, gain];
      this.trackVoice(source, nodes);
      source.start(now);
      return true;
    } catch {
      return false;
    }
  }

  // ---------------------------------------------------------------------------
  // Legacy / UI cues (all routed through category buses)
  // ---------------------------------------------------------------------------

  public playClick(): void {
    this.playTone(540, 0.045, 'triangle', 0.04, 'effects', 0, 320);
  }

  public playCoin(): void {
    this.playTone(880, 0.09, 'sine', 0.055, 'effects');
    this.playTone(1320, 0.14, 'sine', 0.05, 'effects', 0.06);
  }

  public playDispatchHorn(): void {
    this.playHorn(0.75, 0);
  }

  public playConstruction(): void {
    this.playTone(170, 0.11, 'triangle', 0.07, 'effects', 0, 72);
    this.playTone(240, 0.09, 'square', 0.03, 'effects', 0.09, 110);
  }

  public playAlert(): void {
    this.playTone(620, 0.12, 'triangle', 0.055, 'effects');
    this.playTone(480, 0.16, 'triangle', 0.05, 'effects', 0.13);
  }

  public playMilestone(): void {
    this.playTone(523.25, 0.14, 'triangle', 0.06, 'effects');
    this.playTone(659.25, 0.14, 'triangle', 0.06, 'effects', 0.09);
    this.playTone(783.99, 0.22, 'triangle', 0.065, 'effects', 0.18);
  }

  public playEngineStart(): void {
    const sec = this.profile.crankDurationSec;
    this.playTone(78, sec * 0.45, 'sawtooth', 0.038, 'engine', 0, 112);
    this.playTone(92, sec * 0.32, 'sawtooth', 0.042, 'engine', sec * 0.38, 128);
    this.playTone(
      this.profile.baseFrequencyHz * 2.2,
      0.19,
      'triangle',
      0.05,
      'engine',
      sec * 0.72,
      this.profile.baseFrequencyHz * 1.5
    );
  }

  public playEngineStop(): void {
    this.playTone(96, 0.22, 'triangle', 0.036, 'engine', 0, 38);
    this.playNoiseBurst(0.18, 260, 0.018, 'engine', 'lowpass');
  }

  public playGearShift(): void {
    this.playTone(290, 0.038, 'triangle', 0.028, 'effects', 0, 180);
    this.playNoiseBurst(0.035, 1700, 0.012, 'effects', 'highpass');
  }

  public playBrake(intensity = 1): void {
    this.playNoiseBurst(0.16, 2400, 0.018 * clamp01(intensity), 'engine', 'bandpass', 0, 900);
  }

  public playDoor(): void {
    this.playTone(190, 0.05, 'square', 0.02, 'effects', 0, 120);
    this.playNoiseBurst(0.07, 820, 0.016, 'effects', 'bandpass');
  }

  public playIndicator(): void {
    this.playTone(1180, 0.028, 'triangle', 0.022, 'effects');
  }

  public playHorn(intensity = 1, pan = 0): void {
    const level = clamp01(intensity);
    this.playTone(370, 0.13, 'sawtooth', 0.03 * level, 'traffic', 0, undefined, pan);
    this.playTone(466, 0.13, 'sawtooth', 0.025 * level, 'traffic', 0, undefined, pan);
    this.playTone(370, 0.11, 'sawtooth', 0.024 * level, 'traffic', 0.17, undefined, pan);
    this.playTone(466, 0.11, 'sawtooth', 0.02 * level, 'traffic', 0.17, undefined, pan);
  }

  public playPotholeThump(): void {
    this.playTone(110, 0.11, 'sine', 0.085, 'engine', 0, 42);
    this.playTone(78, 0.13, 'triangle', 0.06, 'engine', 0.03, 36);
    this.playNoiseBurst(0.1, 320, 0.035, 'effects', 'lowpass');
  }

  public playCollisionImpact(): void {
    this.playTone(145, 0.18, 'sawtooth', 0.085, 'effects', 0, 45);
    this.playTone(92, 0.22, 'square', 0.055, 'effects', 0.02, 34);
    this.playNoiseBurst(0.2, 520, 0.05, 'effects', 'lowpass');
  }

  public playWrongWayBeep(): void {
    this.playTone(740, 0.09, 'square', 0.032, 'effects');
    this.playTone(740, 0.09, 'square', 0.032, 'effects', 0.14);
  }

  public playPassengerChime(): void {
    this.playTone(660, 0.08, 'sine', 0.045, 'effects');
    this.playTone(990, 0.12, 'sine', 0.042, 'effects', 0.07);
  }

  public playPassengerBoard(): void {
    this.playDoor();
    this.playNoiseBurst(0.12, 460, 0.022, 'effects', 'bandpass');
    this.playPassengerChime();
  }

  public playPassengerAlight(): void {
    this.playDoor();
    this.playNoiseBurst(0.14, 520, 0.02, 'effects', 'bandpass');
  }

  public playRefuel(): void {
    this.playNoiseBurst(0.32, 720, 0.02, 'effects', 'bandpass');
    this.playTone(210, 0.09, 'triangle', 0.022, 'effects', 0, 170);
  }

  public playRepair(): void {
    this.playNoiseBurst(0.14, 1800, 0.024, 'effects', 'bandpass');
    this.playTone(330, 0.06, 'square', 0.018, 'effects', 0.08, 240);
  }

  public playCheckpoint(): void {
    this.playTone(520, 0.08, 'triangle', 0.028, 'effects');
    this.playTone(680, 0.12, 'triangle', 0.03, 'effects', 0.11);
  }

  public playTrafficPassBy(intensity = 1, pan = 0): void {
    const level = clamp01(intensity);
    this.playNoiseBurst(
      0.55,
      260,
      0.026 * level,
      'traffic',
      'bandpass',
      pan,
      1450
    );
    this.playTone(105, 0.42, 'sawtooth', 0.012 * level, 'traffic', 0, 72, pan);
  }

  public playBirdChirp(): void {
    this.playTone(2400, 0.055, 'sine', 0.011, 'crowdEnvironment', 0, 3100);
    this.playTone(2750, 0.04, 'sine', 0.009, 'crowdEnvironment', 0.08, 2200);
  }

  public playThunder(intensity = 1): void {
    this.playNoiseBurst(1.15, 180, 0.042 * clamp01(intensity), 'crowdEnvironment', 'lowpass', 0, 70);
  }

  public playWiper(): void {
    this.playNoiseBurst(0.16, 900, 0.012, 'effects', 'bandpass', 0, 420);
  }

  /** Play an approved human-recorded voice asset. No procedural fake voice fallback. */
  public playVoiceAsset(id: string, volume = 1): void {
    const ctx = this.getContext();
    if (!ctx || !this.canStartVoice()) return;
    const targetBus = this.bus('voice');
    if (!targetBus) return;
    const buffer = getDecodedAudioAsset(id);
    if (!buffer) {
      void loadAudioAsset(ctx, id).then((decoded) => {
        if (decoded && !this.disposed) {
          // Play on the next cue; avoids surprising audio on the loading frame.
          registerDecodedAudioAsset(id, decoded);
        }
      });
      return;
    }
    try {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.value = clamp01(volume);
      source.connect(gain);
      gain.connect(targetBus);
      this.trackVoice(source, [source, gain]);
      source.start();
    } catch {
      // ignore
    }
  }

  // ---------------------------------------------------------------------------
  // Continuous simulation-driven layers
  // ---------------------------------------------------------------------------

  public setVehicleProfile(id: AudioVehicleId): void {
    this.profile = getVehicleAudioProfile(id);
  }

  public updateDrivingEngine(rpm: number, throttle: number, active: boolean): void {
    this.updateEngineState({
      active,
      engineRunning: active,
      rpm,
      throttle,
      perspective: this.perspective,
    });
  }

  public updateEngineState(state: EngineAudioState): void {
    this.perspective = state.perspective;
    const gainScale = this.mix.engineVolume;
    if (
      !state.active ||
      !state.engineRunning ||
      state.rpm < 120 ||
      this.mix.muted ||
      this.mix.masterVolume <= 0.001 ||
      gainScale <= 0.002
    ) {
      this.stopDrivingEngine();
      return;
    }
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      if (!this.engineNodes) {
        const main = ctx.createOscillator();
        const sub = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        main.type = 'sawtooth';
        sub.type = 'triangle';
        filter.type = 'lowpass';
        filter.Q.value = this.profile.resonantQuality;
        gain.gain.value = 0.0001;
        const targetBus = this.bus('engine');
        if (!targetBus) return;
        main.connect(filter);
        sub.connect(filter);
        filter.connect(gain);
        gain.connect(targetBus);
        main.start();
        sub.start();
        this.engineNodes = { main, sub, filter, gain };
      }
      const now = ctx.currentTime;
      const baseHz = Math.max(
        this.profile.minFrequencyHz,
        Math.min(
          this.profile.maxFrequencyHz,
          this.profile.baseFrequencyHz + (state.rpm - 750) * this.profile.rpmFrequencyScale
        )
      );
      const load = clamp01(state.throttle);
      this.engineNodes.main.frequency.setTargetAtTime(baseHz, now, 0.05);
      this.engineNodes.sub.frequency.setTargetAtTime(
        baseHz * this.profile.subHarmonicRatio,
        now,
        0.05
      );
      const openFilter =
        this.profile.filterBaseHz +
        load * this.profile.filterThrottleHz +
        (state.rpm / 4500) * this.profile.filterRpmHz;
      const filterTarget =
        state.perspective === 'interior'
          ? Math.min(openFilter, this.profile.cabinMuffleHz)
          : openFilter;
      this.engineNodes.filter.frequency.setTargetAtTime(filterTarget, now, 0.06);
      this.engineNodes.gain.gain.setTargetAtTime(
        (this.profile.idleGain + load * this.profile.loadGain) * gainScale,
        now,
        0.06
      );
    } catch {
      // Ignore WebAudio headless failures.
    }
  }

  public stopDrivingEngine(): void {
    if (!this.engineNodes) return;
    try {
      this.engineNodes.main.stop();
      this.engineNodes.main.disconnect();
      this.engineNodes.sub.stop();
      this.engineNodes.sub.disconnect();
      this.engineNodes.filter.disconnect();
      this.engineNodes.gain.disconnect();
    } catch {
      // ignore
    } finally {
      this.engineNodes = null;
    }
  }

  public updateRoadState(state: RoadAudioState): void {
    this.perspective = state.perspective;
    if (this.mix.muted || this.mix.masterVolume <= 0.001 || this.mix.engineVolume <= 0.001) {
      this.stopRoadLayers();
      return;
    }
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      if (!this.roadNodes) this.roadNodes = this.createLoop('bandpass', 520, 'engine', 0.6);
      if (!this.roadDetailNodes) {
        this.roadDetailNodes = this.createLoop('highpass', 1400, 'engine', 0.8);
      }
      if (!this.roadNodes || !this.roadDetailNodes) return;
      const surfaceGain =
        state.surfaceClass === 'gravel' || state.surfaceClass === 'rough'
          ? 1.45
          : state.surfaceClass === 'offroad'
            ? 1.6
            : 1;
      const wetGain = state.isRaining ? 1.28 : 1;
      const offRoadGain = state.onRoad ? 1 : 0.72;
      const speed = clamp01(state.speedKmh / 95) * clamp01(state.surfaceFriction / 0.9 || 1);
      const baseLevel = speed * surfaceGain * wetGain * offRoadGain;
      const cabinDamp = state.perspective === 'interior' ? 0.62 : 1;
      this.roadNodes.gain.gain.setTargetAtTime(
        Math.min(0.03, 0.003 + baseLevel * 0.022) * cabinDamp,
        ctx.currentTime,
        0.12
      );
      this.roadNodes.filter.frequency.setTargetAtTime(
        (state.perspective === 'interior' ? 330 : 540) + speed * 520 + (state.isRaining ? 180 : 0),
        ctx.currentTime,
        0.12
      );
      const bounce = clamp01(Math.abs(state.chassisBounceVel) / 2.6);
      this.roadDetailNodes.gain.gain.setTargetAtTime(
        Math.min(0.02, bounce * this.profile.rattleAmount * 0.018 * cabinDamp),
        ctx.currentTime,
        0.08
      );
      this.roadDetailNodes.filter.frequency.setTargetAtTime(
        state.perspective === 'interior' ? 900 : 1800,
        ctx.currentTime,
        0.1
      );
    } catch {
      // ignore
    }
  }

  public stopRoadLayers(): void {
    this.stopLoop(this.roadNodes);
    this.stopLoop(this.roadDetailNodes);
    this.roadNodes = null;
    this.roadDetailNodes = null;
  }

  public updateTrafficBed(level: number, perspective: AudioCameraPerspective): void {
    this.perspective = perspective;
    const target = clamp01(level);
    if (this.mix.muted || this.mix.masterVolume <= 0.001 || this.mix.trafficVolume <= 0.001 || target <= 0.002) {
      this.stopTrafficBed();
      return;
    }
    const filterHz = perspective === 'interior' ? 260 : 520;
    if (
      this.updateAssetLoop(
        'bed/cabin_city_drive',
        target,
        'traffic',
        'lowpass',
        filterHz,
        0.55
      )
    ) {
      this.stopLoop(this.trafficBedNodes);
      this.trafficBedNodes = null;
      return;
    }
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      if (!this.trafficBedNodes) {
        this.trafficBedNodes = this.createLoop('lowpass', 460, 'traffic', 0.55);
      }
      if (!this.trafficBedNodes) return;
      const cabinDamp = perspective === 'interior' ? 0.55 : 1;
      this.trafficBedNodes.gain.gain.setTargetAtTime(
        (0.004 + target * 0.019) * cabinDamp,
        ctx.currentTime,
        0.3
      );
      this.trafficBedNodes.filter.frequency.setTargetAtTime(filterHz, ctx.currentTime, 0.3);
    } catch {
      // ignore
    }
  }

  public stopTrafficBed(): void {
    this.stopLoop(this.trafficBedNodes);
    this.trafficBedNodes = null;
    this.stopAssetLoop('bed/cabin_city_drive');
  }

  public updateEnvironmentBed(state: EnvironmentAudioState): void {
    this.perspective = state.perspective;
    const crowd = clamp01(state.crowdLevel);
    const wind = clamp01(state.windLevel);
    if (
      this.mix.muted ||
      this.mix.masterVolume <= 0.001 ||
      this.mix.crowdEnvironmentVolume <= 0.001
    ) {
      this.stopEnvironmentLayers();
      return;
    }
    const zoneAssetId = state.assetId ?? 'bed/urban_courtyard';
    const crowdHz = state.perspective === 'interior' ? 360 : 640;
    // A district/zone change must replace the previous curated bed rather than
    // layering a second zone loop on top of it.
    if (this.activeZoneAssetId && this.activeZoneAssetId !== zoneAssetId) {
      this.stopAssetLoop(this.activeZoneAssetId);
      this.activeZoneAssetId = null;
    }
    const usedZoneAsset = this.updateAssetLoop(
      zoneAssetId,
      crowd,
      'crowdEnvironment',
      'lowpass',
      crowdHz,
      0.7
    );
    if (usedZoneAsset) {
      this.activeZoneAssetId = zoneAssetId;
      this.stopLoop(this.crowdNodes);
      this.crowdNodes = null;
    } else {
      this.activeZoneAssetId = null;
    }
    const usedWindAsset =
      wind > 0.18 &&
      this.updateAssetLoop('bed/wind_rattle', wind, 'crowdEnvironment', 'lowpass', 300, 0.5);
    if (usedWindAsset) {
      this.stopLoop(this.windNodes);
      this.windNodes = null;
    } else {
      this.stopAssetLoop('bed/wind_rattle');
    }

    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      if (!usedZoneAsset) {
        if (!this.crowdNodes) {
          this.crowdNodes = this.createLoop('bandpass', 620, 'crowdEnvironment', 0.7);
        }
        if (this.crowdNodes) {
          const cabinDamp = state.perspective === 'interior' ? 0.45 : 1;
          this.crowdNodes.gain.gain.setTargetAtTime(
            (0.002 + crowd * 0.02) * cabinDamp,
            ctx.currentTime,
            0.45
          );
          this.crowdNodes.filter.frequency.setTargetAtTime(crowdHz, ctx.currentTime, 0.45);
        }
      }
      if (!usedWindAsset) {
        if (wind <= 0.18) {
          this.stopLoop(this.windNodes);
          this.windNodes = null;
        } else {
          if (!this.windNodes) {
            this.windNodes = this.createLoop('lowpass', 300, 'crowdEnvironment', 0.5);
          }
          if (this.windNodes) {
            this.windNodes.gain.gain.setTargetAtTime(0.002 + wind * 0.012, ctx.currentTime, 0.5);
          }
        }
      }
    } catch {
      // ignore
    }
  }

  public stopEnvironmentLayers(): void {
    this.stopLoop(this.crowdNodes);
    this.stopLoop(this.windNodes);
    this.crowdNodes = null;
    this.windNodes = null;
    this.stopAssetLoop('bed/urban_courtyard');
    this.stopAssetLoop('bed/industrial_street');
    this.stopAssetLoop('bed/wind_rattle');
    this.activeZoneAssetId = null;
  }

  public updateRainAmbience(
    isRaining: boolean,
    intensity = 1,
    perspective: AudioCameraPerspective = this.perspective
  ): void {
    this.perspective = perspective;
    const level = clamp01(intensity);
    const vol = this.mix.masterVolume * this.mix.crowdEnvironmentVolume * 0.02 * level;
    if (!isRaining || this.mix.muted || vol <= 0.0005) {
      this.stopRainAmbience();
      return;
    }
    const rainAssetId = perspective === 'interior' ? 'bed/rain_interior' : 'bed/rain_exterior';
    const rainHz = perspective === 'interior' ? 620 : 1050;
    // Interior/exterior transitions must swap the rain bed, not stack both.
    if (this.activeRainAssetId && this.activeRainAssetId !== rainAssetId) {
      this.stopAssetLoop(this.activeRainAssetId);
      this.activeRainAssetId = null;
    }
    if (
      this.updateAssetLoop(rainAssetId, level, 'crowdEnvironment', 'bandpass', rainHz, 0.7)
    ) {
      this.activeRainAssetId = rainAssetId;
      this.stopLoop(this.rainNodes);
      this.rainNodes = null;
      return;
    }
    this.activeRainAssetId = null;
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      if (!this.rainNodes) this.rainNodes = this.createLoop('bandpass', 950, 'crowdEnvironment', 0.7);
      if (!this.rainNodes) return;
      this.rainNodes.gain.gain.setTargetAtTime(vol, ctx.currentTime, 0.25);
      this.rainNodes.filter.frequency.setTargetAtTime(rainHz, ctx.currentTime, 0.25);
    } catch {
      // ignore
    }
  }

  public stopRainAmbience(): void {
    this.stopLoop(this.rainNodes);
    this.rainNodes = null;
    this.stopAssetLoop('bed/rain_interior');
    this.stopAssetLoop('bed/rain_exterior');
    this.activeRainAssetId = null;
  }

  public getDiagnostics(): {
    contextState: string;
    perspective: AudioCameraPerspective;
    activeVoices: number;
    activeAssetLoops: number;
    activeAssetLoopIds: string[];
    loadedAssets: number;
    expectedAssets: number;
    mix: AudioMixSettings;
  } {
    const ids = listAudioAssetIds();
    return {
      contextState: this.ctx?.state ?? 'uninitialized',
      perspective: this.perspective,
      activeVoices: this.activeVoiceCount,
      activeAssetLoops: this.assetLoops.size,
      activeAssetLoopIds: Array.from(this.assetLoops.keys()),
      loadedAssets: ids.filter((id) => hasDecodedAudioAsset(id)).length,
      expectedAssets: ids.length,
      mix: this.getMixSettings(),
    };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.stopDrivingEngine();
    this.stopRoadLayers();
    this.stopTrafficBed();
    this.stopEnvironmentLayers();
    this.stopRainAmbience();
    this.stopAllAssetLoops();
    for (const cleanup of this.gestureCleanups.splice(0)) cleanup();
    if (this.ctx) {
      try {
        void this.ctx.close().catch(() => {});
      } catch {
        // ignore
      }
    }
    this.ctx = null;
    this.buses.clear();
    this.noiseBuffer = null;
    this.disposed = true;
  }
}
