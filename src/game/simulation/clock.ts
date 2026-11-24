import type { SimSpeed, TimePeriod } from './types';

export interface ClockState {
  day: number;
  /** Floating-point minutes elapsed in the current day, [0, 1440). */
  minuteOfDay: number;
  paused: boolean;
  speed: SimSpeed;
}

export interface ClockTickResult {
  deltaSimMinutes: number;
  dayRolledOver: boolean;
  period: TimePeriod;
}

/**
 * Real-to-sim time conversion at 1x speed:
 * 6 simulated minutes per real second => 1 full 16-hour operating day (~160s at 1x, ~40s at 4x).
 */
export const SIM_MINUTES_PER_REAL_SECOND_AT_1X = 6;

export class GameClock {
  private day: number;
  private minuteOfDay: number;
  private paused: boolean;
  private speed: SimSpeed;

  constructor(initial?: Partial<ClockState>) {
    this.day = initial?.day ?? 1;
    this.minuteOfDay = initial?.minuteOfDay ?? 7 * 60 + 15; // 07:15 AM Harare morning rush
    this.paused = initial?.paused ?? false;
    this.speed = initial?.speed ?? 1;
  }

  public getState(): ClockState {
    return {
      day: this.day,
      minuteOfDay: this.minuteOfDay,
      paused: this.paused,
      speed: this.speed,
    };
  }

  public setState(state: ClockState): void {
    this.day = Math.max(1, Math.floor(state.day));
    this.minuteOfDay = ((state.minuteOfDay % 1440) + 1440) % 1440;
    this.paused = Boolean(state.paused);
    this.speed = state.speed === 2 || state.speed === 4 ? state.speed : 1;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public togglePause(): boolean {
    this.paused = !this.paused;
    return this.paused;
  }

  public getSpeed(): SimSpeed {
    return this.speed;
  }

  public setSpeed(speed: SimSpeed): void {
    this.speed = speed;
  }

  public getDay(): number {
    return this.day;
  }

  public getMinuteOfDay(): number {
    return this.minuteOfDay;
  }

  public getTimePeriod(): TimePeriod {
    const hour = this.minuteOfDay / 60;
    if (hour >= 5 && hour < 6.5) return 'dawn';
    if (hour >= 6.5 && hour < 9.5) return 'morning_peak';
    if (hour >= 9.5 && hour < 16) return 'midday';
    if (hour >= 16 && hour < 19.5) return 'evening_peak';
    return 'night';
  }

  public getFormattedTime(): string {
    const totalMins = Math.floor(this.minuteOfDay) % 1440;
    const hours = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }

  /**
   * Returns a normalized sunlight brightness factor [0.32..1.0] for atmospheric tinting.
   */
  public getDaylightFactor(): number {
    const hour = this.minuteOfDay / 60;
    if (hour >= 8 && hour <= 16.5) return 1.0;
    if (hour > 5 && hour < 8) {
      return 0.42 + ((hour - 5) / 3) * 0.58;
    }
    if (hour > 16.5 && hour < 20) {
      return 1.0 - ((hour - 16.5) / 3.5) * 0.62;
    }
    return 0.36;
  }

  public advance(dtRealSeconds: number): ClockTickResult {
    if (this.paused || dtRealSeconds <= 0) {
      return {
        deltaSimMinutes: 0,
        dayRolledOver: false,
        period: this.getTimePeriod(),
      };
    }

    const deltaSimMinutes =
      dtRealSeconds * SIM_MINUTES_PER_REAL_SECOND_AT_1X * this.speed;
    let nextMinute = this.minuteOfDay + deltaSimMinutes;
    let dayRolledOver = false;

    while (nextMinute >= 1440) {
      nextMinute -= 1440;
      this.day += 1;
      dayRolledOver = true;
    }

    this.minuteOfDay = nextMinute;

    return {
      deltaSimMinutes,
      dayRolledOver,
      period: this.getTimePeriod(),
    };
  }
}
