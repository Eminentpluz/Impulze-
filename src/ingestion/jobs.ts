import type { Meta } from "../lib/http.ts";
import { statusFromFailures, type Provider } from "../lib/freshness.ts";
import type { MarketDataProvider, PoolDataProvider } from "../lib/providers/types.ts";
import type { SolanaRpc } from "../lib/providers/solana-rpc.ts";
import { assertSolanaAddress } from "../lib/validate.ts";
import { marketSnapshotRows, mintObservationRow, poolRows, tokenRows } from "./rows.ts";
import type { Store, StoredHealth } from "./store.ts";

export interface IngestDeps {
  store: Store;
  market: MarketDataProvider;
  pools: PoolDataProvider;
  rpc: SolanaRpc;
  now?: () => number;
  bucketMinutes?: number;
}
export interface JobResult {
  provider: Provider; job: string; status: "success" | "partial" | "failed";
  rowsWritten: number; rowsSkipped: number; runId: string | null; error?: string;
}
interface JobOutput { written: number; skipped: number; dropped: number; meta: Meta }

/** Providers serve cached data flagged `stale` when the live call failed. Persisting that as fresh would be a lie. */
export class StaleSourceError extends Error {
  constructor(source: string) { super(`${source} unavailable: only stale cached data was available; nothing persisted`); this.name = "StaleSourceError"; }
}
const rejectStale = (meta: Meta) => { if (meta.stale) throw new StaleSourceError(meta.source); };

/** Pure: next persisted health record after a job outcome. */
export function nextHealth(prev: StoredHealth | null, provider: Provider, outcome: { ok: boolean; error?: string; latencyMs?: number | null }, nowMs: number): StoredHealth {
  const at = new Date(nowMs).toISOString();
  const failures = outcome.ok ? 0 : (prev?.consecutive_failures ?? 0) + 1;
  const everOk = outcome.ok || prev?.last_success_at != null;
  return {
    provider,
    status: statusFromFailures(failures, everOk),
    last_attempt_at: at,
    last_success_at: outcome.ok ? at : prev?.last_success_at ?? null,
    last_error_at: outcome.ok ? prev?.last_error_at ?? null : at,
    last_error: outcome.ok ? prev?.last_error ?? null : (outcome.error ?? "unknown error").slice(0, 500),
    consecutive_failures: failures,
    avg_latency_ms: outcome.latencyMs ?? prev?.avg_latency_ms ?? null,
  };
}

/** Every job: opens a run record, never throws, always closes the run and updates provider health. */
async function runJob(deps: IngestDeps, provider: Provider, job: string, fn: (runId: string | null) => Promise<JobOutput>): Promise<JobResult> {
  const now = deps.now ?? Date.now;
  let runId: string | null = null;
  try { runId = await deps.store.startRun(provider, job); } catch { /* run bookkeeping must not block ingestion */ }
  let result: JobResult;
  let latency: number | null = null;
  try {
    const out = await fn(runId);
    latency = out.meta.latencyMs || null;
    result = { provider, job, status: out.dropped > 0 ? "partial" : "success", rowsWritten: out.written, rowsSkipped: out.skipped, runId };
  } catch (e) {
    result = { provider, job, status: "failed", rowsWritten: 0, rowsSkipped: 0, runId, error: (e instanceof Error ? e.message : "unknown error").slice(0, 500) };
  }
  try {
    if (runId) await deps.store.finishRun(runId, { status: result.status, rowsWritten: result.rowsWritten, rowsSkipped: result.rowsSkipped, error: result.error });
    const prev = await deps.store.getProviderHealth(provider);
    await deps.store.upsertProviderHealth(nextHealth(prev, provider, { ok: result.status !== "failed", error: result.error, latencyMs: latency }, now()));
  } catch (e) {
    result.error = [result.error, `bookkeeping failed: ${e instanceof Error ? e.message : "unknown"}`].filter(Boolean).join("; ");
  }
  return result;
}

export function syncMarket(deps: IngestDeps, limit = 100): Promise<JobResult> {
  const now = deps.now ?? Date.now, bucketMinutes = deps.bucketMinutes ?? 5;
  return runJob(deps, "coingecko", "market", async (runId) => {
    const res = await deps.market.listSolanaEcosystem(limit);
    rejectStale(res.meta);
    const ids = await deps.store.upsertTokens(tokenRows(res.data));
    const { rows, dropped } = marketSnapshotRows(res.data, ids, { capturedAtMs: res.meta.fetchedAt || now(), bucketMinutes, runId });
    const c = await deps.store.insertMarketSnapshots(rows);
    return { ...c, dropped, meta: res.meta };
  });
}

export function syncPools(deps: IngestDeps): Promise<JobResult> {
  const now = deps.now ?? Date.now, bucketMinutes = deps.bucketMinutes ?? 5;
  return runJob(deps, "geckoterminal", "trending_pools", async (runId) => {
    const res = await deps.pools.trendingPools();
    rejectStale(res.meta);
    const m = poolRows(res.data, { capturedAtMs: res.meta.fetchedAt || now(), bucketMinutes, runId });
    await deps.store.upsertPools(m.pools);
    const c = await deps.store.insertPoolSnapshots(m.snapshots);
    return { ...c, dropped: m.dropped, meta: res.meta };
  });
}

export function syncMint(deps: IngestDeps, mint: string): Promise<JobResult> {
  const now = deps.now ?? Date.now, bucketMinutes = deps.bucketMinutes ?? 5;
  return runJob(deps, "solana-rpc", "mint_observation", async () => {
    const res = await deps.rpc.getMint(assertSolanaAddress(mint));
    rejectStale(res.meta);
    const c = await deps.store.insertMintObservation(mintObservationRow(res.data, res.meta.fetchedAt || now(), bucketMinutes));
    return { ...c, dropped: 0, meta: res.meta };
  });
}

/** Failure recovery: runs left in 'running' by a crashed/timed-out invocation are closed as failed. */
export const recoverStaleRuns = (store: Store, olderThanMs = 10 * 60_000) => store.failStaleRuns(olderThanMs);
