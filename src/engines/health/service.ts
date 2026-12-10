import type { z } from "zod";
import { classifyFreshness, MAX_AGE_MS, statusFromFailures, type Provider } from "../../lib/freshness.ts";
import type { HealthSnapshot } from "../../lib/health.ts";
import type { Store, StoredHealth } from "../../ingestion/store.ts";
import type { HealthResponse } from "../../lib/api/schemas.ts";

export type HealthReport = Omit<z.infer<typeof HealthResponse>, "requestId">;
const PROVIDERS: Provider[] = ["coingecko", "geckoterminal", "solana-rpc"];

/**
 * Combines persisted ingestion health (survives restarts, shared across instances) with this process's
 * live request tracker. "dataFreshness" is about the last SUCCESSFUL sync, independent of current status.
 */
export async function getHealthReport(deps: { store: Store | null; processHealth: HealthSnapshot[]; now?: () => number }): Promise<HealthReport> {
  const now = (deps.now ?? Date.now)();
  let stored: StoredHealth[] = [];
  let database: HealthReport["database"] = "not_configured";
  if (deps.store) {
    try { stored = await deps.store.listProviderHealth(); database = "connected"; } catch { database = "error"; }
  }
  const byStored = new Map(stored.map((h) => [h.provider, h]));
  const byProc = new Map(deps.processHealth.map((h) => [h.source, h]));

  const providers = PROVIDERS.map((p): HealthReport["providers"][number] => {
    const s = byStored.get(p);
    const proc = byProc.get(p);
    if (s) {
      const lastOk = s.last_success_at ? Date.parse(s.last_success_at) : null;
      return {
        provider: p, status: s.status, dataFreshness: classifyFreshness(lastOk, now, MAX_AGE_MS[p]),
        lastSuccessAt: s.last_success_at, lastAttemptAt: s.last_attempt_at, lastError: s.last_error,
        consecutiveFailures: s.consecutive_failures, avgLatencyMs: s.avg_latency_ms, origin: "database",
      };
    }
    if (proc && (proc.successes || proc.failures)) {
      const failing = proc.lastErrorAt !== null && (proc.lastSuccessAt === null || proc.lastErrorAt > proc.lastSuccessAt);
      return {
        provider: p, status: proc.status, dataFreshness: classifyFreshness(proc.lastSuccessAt, now, MAX_AGE_MS[p]),
        lastSuccessAt: proc.lastSuccessAt ? new Date(proc.lastSuccessAt).toISOString() : null,
        lastAttemptAt: new Date(Math.max(proc.lastSuccessAt ?? 0, proc.lastErrorAt ?? 0)).toISOString(),
        lastError: proc.lastError, consecutiveFailures: failing ? proc.failures : 0, avgLatencyMs: proc.avgLatencyMs, origin: "process",
      };
    }
    return { provider: p, status: statusFromFailures(0, false), dataFreshness: "unavailable", lastSuccessAt: null, lastAttemptAt: null, lastError: null, consecutiveFailures: 0, avgLatencyMs: null, origin: "none" };
  });
  return { generatedAt: new Date(now).toISOString(), database, providers };
}
