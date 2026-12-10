/**
 * Fixed-window limiter. IMPORTANT: state is per server instance, so on serverless it is a speed bump,
 * not a global quota. Replace with a shared store (Redis/Upstash) before relying on it for abuse control.
 */
export class RateLimiter {
  private hits = new Map<string, { count: number; resetAt: number }>();
  private now: () => number;
  constructor(now: () => number = Date.now) { this.now = now; }

  check(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterSec: number } {
    const t = this.now();
    if (this.hits.size > 5000) for (const [k, v] of this.hits) if (v.resetAt <= t) this.hits.delete(k);
    const cur = this.hits.get(key);
    if (!cur || cur.resetAt <= t) {
      this.hits.set(key, { count: 1, resetAt: t + windowMs });
      return { ok: true, retryAfterSec: 0 };
    }
    cur.count++;
    return cur.count <= limit ? { ok: true, retryAfterSec: 0 } : { ok: false, retryAfterSec: Math.max(1, Math.ceil((cur.resetAt - t) / 1000)) };
  }
}
