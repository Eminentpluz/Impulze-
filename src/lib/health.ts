export type HealthStatus = "unknown" | "operational" | "degraded" | "down";

export interface HealthSnapshot {
  source: string;
  status: HealthStatus;
  successes: number;
  failures: number;
  lastSuccessAt: number | null;
  lastErrorAt: number | null;
  lastError: string | null;
  avgLatencyMs: number | null;
}

const WINDOW = 20;

export class HealthTracker {
  readonly source: string;
  private now: () => number;
  private recent: { ok: boolean; latency: number }[] = [];
  private successes = 0;
  private failures = 0;
  private lastSuccessAt: number | null = null;
  private lastErrorAt: number | null = null;
  private lastError: string | null = null;

  constructor(source: string, now: () => number = Date.now) {
    this.source = source;
    this.now = now;
  }

  record(ok: boolean, latencyMs: number, error?: string): void {
    this.recent.push({ ok, latency: latencyMs });
    if (this.recent.length > WINDOW) this.recent.shift();
    if (ok) {
      this.successes++;
      this.lastSuccessAt = this.now();
    } else {
      this.failures++;
      this.lastErrorAt = this.now();
      this.lastError = error ?? "unknown error";
    }
  }

  snapshot(): HealthSnapshot {
    const n = this.recent.length;
    let status: HealthStatus = "unknown";
    if (n > 0) {
      const last5 = this.recent.slice(-5);
      const failRate = this.recent.filter((r) => !r.ok).length / n;
      if (last5.length >= 3 && last5.every((r) => !r.ok)) status = "down";
      else if (failRate > 0.2) status = "degraded";
      else status = "operational";
    }
    const okLat = this.recent.filter((r) => r.ok).map((r) => r.latency);
    return {
      source: this.source,
      status,
      successes: this.successes,
      failures: this.failures,
      lastSuccessAt: this.lastSuccessAt,
      lastErrorAt: this.lastErrorAt,
      lastError: this.lastError,
      avgLatencyMs: okLat.length ? Math.round(okLat.reduce((a, b) => a + b, 0) / okLat.length) : null,
    };
  }
}

const g = globalThis as unknown as { __impulzeHealth?: Map<string, HealthTracker> };
const registry: Map<string, HealthTracker> = (g.__impulzeHealth ??= new Map());

export function trackerFor(source: string, now?: () => number): HealthTracker {
  let t = registry.get(source);
  if (!t) {
    t = new HealthTracker(source, now);
    registry.set(source, t);
  }
  return t;
}

export function allHealth(): HealthSnapshot[] {
  return [...registry.values()].map((t) => t.snapshot());
}
