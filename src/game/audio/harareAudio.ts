/**
 * KE-BETA1 Pure Procedural Web Audio Soundscape for Kombi Empire.
 * Zero external audio files, zero licensing risk, safe in headless/non-WebAudio browsers.
 * Supports independent Master / Engine / SFX volume controls persisted in localStorage,
 * ignition crank, gear shifts, pothole thumps, collision impacts, wrong-way warning,
 * passenger chimes, and soft Harare rain ambience.
 */

export interface AudioMixSettings {
  muted: boolean;
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  engineVolume: number; // 0..1
}

export class HarareAudioEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private masterVolume: number = 0.85;
  private sfxVolume: number = 0.85;
  private engineVolume: number = 0.72;
  private readonly storageKey = 'kombi_empire_audio_muted';
  private readonly mixStorageKey = 'kombi_empire_audio_mix';

  private engineOscMain: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private rainNode: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;

  constructor() {
    try {
      if (typeof localStorage !== 'undefined') {
        this.muted = localStorage.getItem(this.storageKey) === '1';
        const rawMix = localStorage.getItem(this.mixStorageKey);
        if (rawMix) {
          const parsed = JSON.parse(rawMix) as Partial<AudioMixSettings>;
          if (typeof parsed.masterVolume === 'number') {
            this.masterVolume = Math.max(0, Math.min(1, parsed.masterVolume));
          }
          if (typeof parsed.sfxVolume === 'number') {
            this.sfxVolume = Math.max(0, Math.min(1, parsed.sfxVolume));
          }
          if (typeof parsed.engineVolume === 'number') {
            this.engineVolume = Math.max(0, Math.min(1, parsed.engineVolume));
          }
        }
      }
    } catch {
      this.muted = false;
    }
  }

  public getMixSettings(): AudioMixSettings {
    return {
      muted: this.muted,
      masterVolume: this.masterVolume,
      sfxVolume: this.sfxVolume,
      engineVolume: this.engineVolume,
    };
  }

  public updateMixSettings(patch: Partial<AudioMixSettings>): AudioMixSettings {
    if (typeof patch.muted === 'boolean') this.setMuted(patch.muted);
    if (typeof patch.masterVolume === 'number') {
      this.masterVolume = Math.max(0, Math.min(1, patch.masterVolume));
    }
    if (typeof patch.sfxVolume === 'number') {
      this.sfxVolume = Math.max(0, Math.min(1, patch.sfxVolume));
    }
    if (typeof patch.engineVolume === 'number') {
      this.engineVolume = Math.max(0, Math.min(1, patch.engineVolume));
    }
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(
          this.mixStorageKey,
          JSON.stringify({
            masterVolume: this.masterVolume,
            sfxVolume: this.sfxVolume,
            engineVolume: this.engineVolume,
          })
        );
      }
    } catch {
      // ignore storage errors
    }
    if (this.masterVolume <= 0.001 || this.engineVolume <= 0.001) {
      this.stopDrivingEngine();
    }
    return this.getMixSettings();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopDrivingEngine();
      this.stopRainAmbience();
    }
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(this.storageKey, muted ? '1' : '0');
      }
    } catch {
      // ignore storage failure
    }
  }

  public toggleMuted(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.playClick();
    }
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || this.masterVolume <= 0.001) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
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
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    startOffsetSec: number = 0,
    endFreq?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const scaledVol = volume * this.masterVolume * this.sfxVolume;
    if (scaledVol <= 0.0002) return;
    try {
      const now = ctx.currentTime + startOffsetSec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(scaledVol, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Never throw on headless audio restrictions
    }
  }

  public playClick(): void {
    this.playTone(540, 0.045, 'triangle', 0.04, 0, 320);
  }

  public playCoin(): void {
    this.playTone(880, 0.09, 'sine', 0.055, 0);
    this.playTone(1320, 0.14, 'sine', 0.05, 0.06);
  }

  public playDispatchHorn(): void {
    // Authentic short Harare commuter kombi dual-tone horn toot
    this.playTone(370, 0.12, 'sawtooth', 0.026, 0);
    this.playTone(466, 0.12, 'sawtooth', 0.022, 0);
    this.playTone(370, 0.11, 'sawtooth', 0.022, 0.16);
    this.playTone(466, 0.11, 'sawtooth', 0.02, 0.16);
  }

  public playConstruction(): void {
    this.playTone(170, 0.11, 'triangle', 0.07, 0, 72);
    this.playTone(240, 0.09, 'square', 0.03, 0.09, 110);
  }

  public playAlert(): void {
    this.playTone(620, 0.12, 'triangle', 0.055, 0);
    this.playTone(480, 0.16, 'triangle', 0.05, 0.13);
  }

  public playMilestone(): void {
    // Warm Harare marimba-inspired triad arpeggio
    this.playTone(523.25, 0.14, 'triangle', 0.06, 0);
    this.playTone(659.25, 0.14, 'triangle', 0.06, 0.09);
    this.playTone(783.99, 0.22, 'triangle', 0.065, 0.18);
  }

  /** KE-BETA1 diesel kombi starter crank & catch */
  public playEngineStart(): void {
    this.playTone(85, 0.09, 'sawtooth', 0.04, 0, 110);
    this.playTone(95, 0.09, 'sawtooth', 0.045, 0.11, 130);
    this.playTone(115, 0.18, 'triangle', 0.05, 0.22, 68);
  }

  public playGearShift(): void {
    this.playTone(290, 0.038, 'triangle', 0.028, 0, 180);
  }

  public playPotholeThump(): void {
    this.playTone(110, 0.11, 'sine', 0.085, 0, 42);
    this.playTone(78, 0.13, 'triangle', 0.06, 0.03, 36);
  }

  public playCollisionImpact(): void {
    this.playTone(145, 0.18, 'sawtooth', 0.085, 0, 45);
    this.playTone(92, 0.22, 'square', 0.055, 0.02, 34);
  }

  public playWrongWayBeep(): void {
    this.playTone(740, 0.09, 'square', 0.032, 0);
    this.playTone(740, 0.09, 'square', 0.032, 0.14);
  }

  public playPassengerChime(): void {
    this.playTone(660, 0.08, 'sine', 0.045, 0);
    this.playTone(990, 0.12, 'sine', 0.042, 0.07);
  }

  /**
   * Smooth procedural WebAudio diesel kombi engine hum modulated by live RPM & throttle.
   */
  public updateDrivingEngine(rpm: number, throttle: number, active: boolean): void {
    const gainScale = this.masterVolume * this.engineVolume;
    if (!active || this.muted || rpm < 120 || gainScale <= 0.002) {
      this.stopDrivingEngine();
      return;
    }
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      if (!this.engineOscMain || !this.engineGain || !this.engineFilter || !this.engineOscSub) {
        const mainOsc = ctx.createOscillator();
        const subOsc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        mainOsc.type = 'sawtooth';
        subOsc.type = 'triangle';
        filter.type = 'lowpass';
        filter.frequency.value = 180;
        filter.Q.value = 1.4;
        gain.gain.value = 0.0001;
        mainOsc.connect(filter);
        subOsc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        mainOsc.start();
        subOsc.start();
        this.engineOscMain = mainOsc;
        this.engineOscSub = subOsc;
        this.engineFilter = filter;
        this.engineGain = gain;
      }
      const now = ctx.currentTime;
      const baseHz = Math.max(34, Math.min(185, 36 + (rpm - 750) * 0.036));
      this.engineOscMain.frequency.setTargetAtTime(baseHz, now, 0.05);
      this.engineOscSub.frequency.setTargetAtTime(baseHz * 0.5, now, 0.05);
      this.engineFilter.frequency.setTargetAtTime(
        160 + throttle * 240 + (rpm / 4500) * 180,
        now,
        0.06
      );
      this.engineGain.gain.setTargetAtTime((0.014 + throttle * 0.016) * gainScale, now, 0.06);
    } catch {
      // Ignore WebAudio headless failures
    }
  }

  public stopDrivingEngine(): void {
    try {
      if (this.engineOscMain) {
        this.engineOscMain.stop();
        this.engineOscMain.disconnect();
      }
      if (this.engineOscSub) {
        this.engineOscSub.stop();
        this.engineOscSub.disconnect();
      }
      if (this.engineFilter) this.engineFilter.disconnect();
      if (this.engineGain) this.engineGain.disconnect();
    } catch {
      // ignore
    } finally {
      this.engineOscMain = null;
      this.engineOscSub = null;
      this.engineFilter = null;
      this.engineGain = null;
    }
  }

  /** Soft procedural rain patter during Harare rainy season */
  public updateRainAmbience(isRaining: boolean): void {
    const vol = this.masterVolume * this.sfxVolume * 0.018;
    if (!isRaining || this.muted || vol <= 0.0005) {
      this.stopRainAmbience();
      return;
    }
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    if (this.rainNode && this.rainGain) {
      this.rainGain.gain.setTargetAtTime(vol, ctx.currentTime, 0.25);
      return;
    }
    try {
      const bufSize = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufSize; i += 1) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.06 * white) / 1.06;
        lastOut = data[i];
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 950;
      filter.Q.value = 0.7;
      const gain = ctx.createGain();
      gain.gain.value = vol;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      this.rainNode = src;
      this.rainGain = gain;
    } catch {
      // ignore
    }
  }

  public stopRainAmbience(): void {
    try {
      if (this.rainNode) {
        this.rainNode.stop();
        this.rainNode.disconnect();
      }
      if (this.rainGain) this.rainGain.disconnect();
    } catch {
      // ignore
    } finally {
      this.rainNode = null;
      this.rainGain = null;
    }
  }
}
