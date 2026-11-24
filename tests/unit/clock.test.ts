import { describe, expect, it } from 'vitest';
import {
  GameClock,
  SIM_MINUTES_PER_REAL_SECOND_AT_1X,
} from '../../src/game/simulation/clock';

describe('GameClock — time progression, pause/resume, and speed controls', () => {
  it('advances simulated minutes accurately at 1x speed', () => {
    const clock = new GameClock({ day: 1, minuteOfDay: 420, paused: false, speed: 1 });
    const res = clock.advance(2); // 2 real seconds
    expect(res.deltaSimMinutes).toBeCloseTo(2 * SIM_MINUTES_PER_REAL_SECOND_AT_1X, 6);
    expect(clock.getMinuteOfDay()).toBeCloseTo(432, 6);
    expect(clock.getFormattedTime()).toBe('07:12');
    expect(res.dayRolledOver).toBe(false);
  });

  it('freezes time completely while paused and resumes cleanly', () => {
    const clock = new GameClock({ day: 1, minuteOfDay: 480, paused: false, speed: 1 });
    clock.setPaused(true);
    expect(clock.isPaused()).toBe(true);

    const pausedTick = clock.advance(10);
    expect(pausedTick.deltaSimMinutes).toBe(0);
    expect(clock.getMinuteOfDay()).toBe(480);

    clock.togglePause();
    expect(clock.isPaused()).toBe(false);

    const resumedTick = clock.advance(1);
    expect(resumedTick.deltaSimMinutes).toBeCloseTo(SIM_MINUTES_PER_REAL_SECOND_AT_1X, 6);
    expect(clock.getMinuteOfDay()).toBeGreaterThan(480);
  });

  it('scales simulated progression linearly at 1x, 2x, and 4x speeds', () => {
    const c1 = new GameClock({ day: 1, minuteOfDay: 360, paused: false, speed: 1 });
    const c2 = new GameClock({ day: 1, minuteOfDay: 360, paused: false, speed: 2 });
    const c4 = new GameClock({ day: 1, minuteOfDay: 360, paused: false, speed: 4 });

    const r1 = c1.advance(5);
    const r2 = c2.advance(5);
    const r4 = c4.advance(5);

    expect(r2.deltaSimMinutes).toBeCloseTo(r1.deltaSimMinutes * 2, 6);
    expect(r4.deltaSimMinutes).toBeCloseTo(r1.deltaSimMinutes * 4, 6);
  });

  it('rolls over midnight cleanly and increments the operating day', () => {
    const clock = new GameClock({ day: 1, minuteOfDay: 1435, paused: false, speed: 1 });
    const res = clock.advance(2); // +12 sim minutes -> 00:07 Day 2
    expect(res.dayRolledOver).toBe(true);
    expect(clock.getDay()).toBe(2);
    expect(clock.getFormattedTime()).toBe('00:07');
  });

  it('classifies morning peak, midday, evening peak, and night periods', () => {
    expect(new GameClock({ minuteOfDay: 7 * 60 + 30 }).getTimePeriod()).toBe('morning_peak');
    expect(new GameClock({ minuteOfDay: 12 * 60 }).getTimePeriod()).toBe('midday');
    expect(new GameClock({ minuteOfDay: 17 * 60 + 30 }).getTimePeriod()).toBe('evening_peak');
    expect(new GameClock({ minuteOfDay: 22 * 60 }).getTimePeriod()).toBe('night');
  });
});
