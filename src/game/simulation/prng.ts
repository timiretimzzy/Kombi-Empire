/**
 * Deterministic seeded pseudo-random number generator (Mulberry32) for pure simulation logic.
 * Zero Math.random() calls; full state is JSON-serializable for exact save/reload determinism.
 */
export interface SeededRngState {
  seed: number;
  state: number;
}

export const DEFAULT_SIMULATION_SEED = 20260319;

export class SeededRng {
  private readonly seed: number;
  private state: number;

  constructor(seedOrState: number | SeededRngState = DEFAULT_SIMULATION_SEED) {
    if (typeof seedOrState === 'number') {
      const norm = (seedOrState >>> 0) || DEFAULT_SIMULATION_SEED;
      this.seed = norm;
      this.state = norm;
    } else {
      this.seed = (seedOrState.seed >>> 0) || DEFAULT_SIMULATION_SEED;
      this.state = (seedOrState.state >>> 0) || this.seed;
    }
  }

  /**
   * Returns a deterministic float in [0, 1).
   */
  public nextFloat(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * Returns a deterministic integer in [minInclusive, maxInclusive].
   */
  public nextInt(minInclusive: number, maxInclusive: number): number {
    const lo = Math.ceil(Math.min(minInclusive, maxInclusive));
    const hi = Math.floor(Math.max(minInclusive, maxInclusive));
    if (hi <= lo) return lo;
    return lo + Math.floor(this.nextFloat() * (hi - lo + 1));
  }

  /**
   * Picks an item deterministically using non-negative weights.
   */
  public pickWeighted<T>(items: readonly { value: T; weight: number }[]): T {
    let total = 0;
    for (const item of items) {
      total += Math.max(0, item.weight);
    }
    if (total <= 0) {
      return items[0].value;
    }
    let roll = this.nextFloat() * total;
    for (const item of items) {
      const w = Math.max(0, item.weight);
      roll -= w;
      if (roll <= 0) return item.value;
    }
    return items[items.length - 1].value;
  }

  public getState(): SeededRngState {
    return { seed: this.seed, state: this.state };
  }

  public setState(state: SeededRngState): void {
    this.state = (state.state >>> 0) || this.seed;
  }

  public clone(): SeededRng {
    return new SeededRng(this.getState());
  }
}
