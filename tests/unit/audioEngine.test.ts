import { describe, expect, it } from 'vitest';
import { HarareAudioEngine } from '../../src/game/audio/harareAudio';

describe('KE-D8 Procedural HarareAudioEngine Unit Tests', () => {
  it('safely handles headless/Node environments without throwing and toggles mute state cleanly', () => {
    const audio = new HarareAudioEngine();
    expect(audio.isMuted()).toBe(false);

    // Calling every sound cue in headless Node (no AudioContext) must never throw
    expect(() => {
      audio.playClick();
      audio.playCoin();
      audio.playDispatchHorn();
      audio.playConstruction();
      audio.playAlert();
      audio.playMilestone();
    }).not.toThrow();

    expect(audio.toggleMuted()).toBe(true);
    expect(audio.isMuted()).toBe(true);
    expect(audio.toggleMuted()).toBe(false);
  });
});
