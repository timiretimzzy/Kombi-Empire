export interface RateLimitRule {
  windowMs: number;
  maxAttempts: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();

  check(key: string, rule: RateLimitRule, nowMs: number = Date.now()): RateLimitResult {
    const cutoff = nowMs - rule.windowMs;
    const list = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);
    if (list.length >= rule.maxAttempts) {
      const oldest = list[0] ?? nowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + rule.windowMs - nowMs) / 1000));
      this.hits.set(key, list);
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }
    list.push(nowMs);
    this.hits.set(key, list);
    return {
      allowed: true,
      remaining: Math.max(0, rule.maxAttempts - list.length),
      retryAfterSeconds: 0,
    };
  }

  reset(key?: string): void {
    if (key) {
      this.hits.delete(key);
    } else {
      this.hits.clear();
    }
  }
}
