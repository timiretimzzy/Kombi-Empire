/**
 * KE-D8 Pure Procedural Web Audio Soundscape for Kombi Empire.
 * Zero external audio files, zero licensing risk, safe in headless/non-WebAudio browsers.
 * Lazily initializes AudioContext on user gesture to respect browser autoplay policies.
 */
export class HarareAudioEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private readonly storageKey = 'kombi_empire_audio_muted';
  private engineOscMain: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  constructor() {
    try {
      if (typeof localStorage !== 'undefined') {
        this.muted = localStorage.getItem(this.storageKey) === '1';
      }
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopDrivingEngine();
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
    if (this.muted) return null;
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
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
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

  /**
   * Smooth procedural WebAudio diesel kombi engine hum modulated by live RPM & throttle (KE-VD2).
   * Zero external audio assets; safe in headless/non-WebAudio browsers.
   */
  public updateDrivingEngine(rpm: number, throttle: number, active: boolean): void {
    if (!active || this.muted || rpm < 120) {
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
      this.engineFilter.frequency.setTargetAtTime(160 + throttle * 240 + (rpm / 4500) * 180, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.014 + throttle * 0.016, now, 0.06);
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
}
