import type { Provider } from "../lib/freshness.ts";

/** Row shapes mirror the SQL migrations exactly (verified by test/rows.test.ts against real Postgres). */
export interface TokenUpsertRow { coingecko_id: string; symbol: string; name: string }
export interface MarketSnapshotRow {
  token_id: string; source: "coingecko"; bucket: string; captured_at: string; ingestion_run_id: string | null;
  rank: number | null; price_usd: number | null; market_cap_usd: number | null; volume_24h_usd: number | null; change_24h_pct: number | null;
}
export interface PoolUpsertRow { address: string; name: string; dex: string | null; base_token_mint: string | null; pool_created_at: string | null; last_seen_at: string }
export interface PoolSnapshotRow {
  pool_address: string; source: "geckoterminal"; bucket: string; captured_at: string; ingestion_run_id: string | null;
  price_usd: number | null; liquidity_usd: number | null; volume_24h_usd: number | null; change_24h_pct: number | null; fdv_usd: number | null;
}
export interface MintObservationRow {
  mint: string; source: "solana-rpc"; bucket: string; observed_at: string; token_program: string; decimals: number;
  supply_raw: string; mint_authority: string | null; freeze_authority: string | null;
}
export type RunStatus = "running" | "success" | "partial" | "failed";
export interface StoredHealth {
  provider: Provider; status: "unknown" | "operational" | "degraded" | "down";
  last_attempt_at: string | null; last_success_at: string | null; last_error_at: string | null; last_error: string | null;
  consecutive_failures: number; avg_latency_ms: number | null;
}
export interface LatestMarketRow {
  coingecko_id: string; symbol: string; name: string; source: string; captured_at: string; rank: number | null;
  price_usd: number | null; market_cap_usd: number | null; volume_24h_usd: number | null; change_24h_pct: number | null;
}
export interface LatestPoolRow {
  address: string; name: string; dex: string | null; base_token_mint: string | null; source: string; captured_at: string;
  price_usd: number | null; liquidity_usd: number | null; volume_24h_usd: number | null; change_24h_pct: number | null; fdv_usd: number | null;
}
export interface WriteCount { written: number; skipped: number }

/** Persistence boundary. The only production implementation is SupabaseStore (service role, server only). */
export interface Store {
  upsertTokens(rows: TokenUpsertRow[]): Promise<Map<string, string>>; // coingecko_id -> token id
  insertMarketSnapshots(rows: MarketSnapshotRow[]): Promise<WriteCount>;
  upsertPools(rows: PoolUpsertRow[]): Promise<void>;
  insertPoolSnapshots(rows: PoolSnapshotRow[]): Promise<WriteCount>;
  insertMintObservation(row: MintObservationRow): Promise<WriteCount>;
  startRun(provider: Provider, job: string): Promise<string>;
  finishRun(id: string, r: { status: Exclude<RunStatus, "running">; rowsWritten: number; rowsSkipped: number; error?: string }): Promise<void>;
  /** mark runs stuck in 'running' (crashed/timed-out invocations) as failed */
  failStaleRuns(olderThanMs: number): Promise<number>;
  getProviderHealth(provider: Provider): Promise<StoredHealth | null>;
  upsertProviderHealth(h: StoredHealth): Promise<void>;
  listProviderHealth(): Promise<StoredHealth[]>;
  latestMarket(limit: number): Promise<LatestMarketRow[]>;
  latestPools(limit: number): Promise<LatestPoolRow[]>;
  poolsForMint(mint: string, limit: number): Promise<LatestPoolRow[]>;
}
