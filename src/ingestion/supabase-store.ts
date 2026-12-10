import type { SupabaseClient } from "@supabase/supabase-js";
import type { Provider } from "../lib/freshness.ts";
import type {
  LatestMarketRow, LatestPoolRow, MarketSnapshotRow, MintObservationRow, PoolSnapshotRow, PoolUpsertRow,
  Store, StoredHealth, TokenUpsertRow, WriteCount,
} from "./store.ts";

function check<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as T;
}
const toCount = (attempted: number, returned: number): WriteCount => ({ written: returned, skipped: attempted - returned });

/** Production persistence. Requires a service-role client, so it must only be constructed server-side. */
export class SupabaseStore implements Store {
  private db: SupabaseClient;
  constructor(db: SupabaseClient) { this.db = db; }

  async upsertTokens(rows: TokenUpsertRow[]): Promise<Map<string, string>> {
    if (!rows.length) return new Map();
    const data = check(await this.db.from("tokens").upsert(rows, { onConflict: "coingecko_id" }).select("id, coingecko_id"), "upsert tokens");
    return new Map((data as { id: string; coingecko_id: string }[]).map((r) => [r.coingecko_id, r.id]));
  }

  async insertMarketSnapshots(rows: MarketSnapshotRow[]): Promise<WriteCount> {
    if (!rows.length) return { written: 0, skipped: 0 };
    const data = check(await this.db.from("market_snapshots").upsert(rows, { onConflict: "token_id,source,bucket", ignoreDuplicates: true }).select("id"), "insert market snapshots");
    return toCount(rows.length, (data as unknown[]).length);
  }

  async upsertPools(rows: PoolUpsertRow[]): Promise<void> {
    if (!rows.length) return;
    check(await this.db.from("liquidity_pools").upsert(rows, { onConflict: "address" }), "upsert pools");
  }

  async insertPoolSnapshots(rows: PoolSnapshotRow[]): Promise<WriteCount> {
    if (!rows.length) return { written: 0, skipped: 0 };
    const data = check(await this.db.from("pool_snapshots").upsert(rows, { onConflict: "pool_address,source,bucket", ignoreDuplicates: true }).select("id"), "insert pool snapshots");
    return toCount(rows.length, (data as unknown[]).length);
  }

  async insertMintObservation(row: MintObservationRow): Promise<WriteCount> {
    const data = check(await this.db.from("mint_observations").upsert(row, { onConflict: "mint,source,bucket", ignoreDuplicates: true }).select("id"), "insert mint observation");
    return toCount(1, (data as unknown[]).length);
  }

  async startRun(provider: Provider, job: string): Promise<string> {
    const data = check<{ id: string }>(await this.db.from("ingestion_runs").insert({ provider, job }).select("id").single(), "start run");
    return data.id;
  }

  async finishRun(id: string, r: { status: "success" | "partial" | "failed"; rowsWritten: number; rowsSkipped: number; error?: string }): Promise<void> {
    check(await this.db.from("ingestion_runs").update({
      status: r.status, finished_at: new Date().toISOString(), rows_written: r.rowsWritten, rows_skipped: r.rowsSkipped, error: r.error ?? null,
    }).eq("id", id), "finish run");
  }

  async failStaleRuns(olderThanMs: number): Promise<number> {
    const cutoff = new Date(Date.now() - olderThanMs).toISOString();
    const data = check(await this.db.from("ingestion_runs").update({
      status: "failed", finished_at: new Date().toISOString(), error: "run did not finish (invocation crashed or timed out)",
    }).eq("status", "running").lt("started_at", cutoff).select("id"), "fail stale runs");
    return (data as unknown[]).length;
  }

  async getProviderHealth(provider: Provider): Promise<StoredHealth | null> {
    const data = check(await this.db.from("provider_health").select("*").eq("provider", provider).maybeSingle(), "get provider health");
    return (data as StoredHealth | null) ?? null;
  }

  async upsertProviderHealth(h: StoredHealth): Promise<void> {
    check(await this.db.from("provider_health").upsert(h, { onConflict: "provider" }), "upsert provider health");
  }

  async listProviderHealth(): Promise<StoredHealth[]> {
    return check(await this.db.from("provider_health").select("*"), "list provider health") as StoredHealth[];
  }

  async latestMarket(limit: number): Promise<LatestMarketRow[]> {
    return check(await this.db.from("latest_market_snapshots").select("*").order("captured_at", { ascending: false }).order("market_cap_usd", { ascending: false, nullsFirst: false }).limit(limit), "latest market") as LatestMarketRow[];
  }

  async latestPools(limit: number): Promise<LatestPoolRow[]> {
    return check(await this.db.from("latest_pool_snapshots").select("*").order("captured_at", { ascending: false }).order("volume_24h_usd", { ascending: false, nullsFirst: false }).limit(limit), "latest pools") as LatestPoolRow[];
  }

  async poolsForMint(mint: string, limit: number): Promise<LatestPoolRow[]> {
    return check(await this.db.from("latest_pool_snapshots").select("*").eq("base_token_mint", mint).order("liquidity_usd", { ascending: false, nullsFirst: false }).limit(limit), "pools for mint") as LatestPoolRow[];
  }
}
