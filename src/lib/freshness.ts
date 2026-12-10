export type Provider = "coingecko" | "geckoterminal" | "solana-rpc";
/** verified = recent data with provenance; stale = older than the freshness window; unavailable = none. */
export type Freshness = "verified" | "stale" | "unavailable";

export const MAX_AGE_MS: Record<Provider, number> = {
  coingecko: 15 * 60_000,
  geckoterminal: 15 * 60_000,
  "solana-rpc": 5 * 60_000,
};

export function classifyFreshness(capturedAtMs: number | null, now: number, maxAgeMs: number): Freshness {
  if (capturedAtMs === null || !Number.isFinite(capturedAtMs)) return "unavailable";
  return now - capturedAtMs <= maxAgeMs ? "verified" : "stale";
}

export const ageSeconds = (capturedAtMs: number | null, now: number): number | null =>
  capturedAtMs === null ? null : Math.max(0, Math.round((now - capturedAtMs) / 1000));

/** Consecutive-failure policy shared by ingestion and the health endpoint. */
export function statusFromFailures(consecutiveFailures: number, everSucceeded: boolean): "unknown" | "operational" | "degraded" | "down" {
  if (consecutiveFailures === 0) return everSucceeded ? "operational" : "unknown";
  return consecutiveFailures >= 3 ? "down" : "degraded";
}
