import type { MarketCoin, PoolSummary } from "../lib/providers/types.ts";
import type { MintAccount } from "../lib/providers/types.ts";
import { isSolanaAddress } from "../lib/validate.ts";
import type { MarketSnapshotRow, MintObservationRow, PoolSnapshotRow, PoolUpsertRow, TokenUpsertRow } from "./store.ts";

/** Start of the time bucket containing `ms`. The bucket is the dedup key, so re-runs in a bucket never duplicate. */
export function bucketStart(ms: number, bucketMinutes: number): string {
  const size = bucketMinutes * 60_000;
  return new Date(Math.floor(ms / size) * size).toISOString();
}

export interface RowContext { capturedAtMs: number; bucketMinutes: number; runId: string | null }

export function tokenRows(coins: MarketCoin[]): TokenUpsertRow[] {
  const seen = new Map<string, TokenUpsertRow>();
  for (const c of coins) if (c.id && !seen.has(c.id)) seen.set(c.id, { coingecko_id: c.id, symbol: c.symbol || c.id.toUpperCase(), name: c.name || c.id });
  return [...seen.values()];
}

const finiteNonNeg = (v: number | null) => (v !== null && Number.isFinite(v) && v >= 0 ? v : null);

export function marketSnapshotRows(coins: MarketCoin[], tokenIds: Map<string, string>, ctx: RowContext): { rows: MarketSnapshotRow[]; dropped: number } {
  const bucket = bucketStart(ctx.capturedAtMs, ctx.bucketMinutes);
  const out = new Map<string, MarketSnapshotRow>();
  let dropped = 0;
  for (const c of coins) {
    const token_id = tokenIds.get(c.id);
    if (!token_id || out.has(token_id)) { dropped++; continue; }
    out.set(token_id, {
      token_id, source: "coingecko", bucket, captured_at: new Date(ctx.capturedAtMs).toISOString(), ingestion_run_id: ctx.runId,
      rank: c.rank !== null && Number.isInteger(c.rank) && c.rank > 0 ? c.rank : null,
      price_usd: finiteNonNeg(c.priceUsd), market_cap_usd: finiteNonNeg(c.marketCapUsd), volume_24h_usd: finiteNonNeg(c.volume24hUsd),
      change_24h_pct: c.change24hPct !== null && Number.isFinite(c.change24hPct) ? c.change24hPct : null,
    });
  }
  return { rows: [...out.values()], dropped };
}

export function poolRows(pools: PoolSummary[], ctx: RowContext): { pools: PoolUpsertRow[]; snapshots: PoolSnapshotRow[]; dropped: number } {
  const bucket = bucketStart(ctx.capturedAtMs, ctx.bucketMinutes);
  const captured = new Date(ctx.capturedAtMs).toISOString();
  const up = new Map<string, PoolUpsertRow>();
  const snaps = new Map<string, PoolSnapshotRow>();
  let dropped = 0;
  for (const p of pools) {
    if (!isSolanaAddress(p.address) || snaps.has(p.address)) { dropped++; continue; }
    up.set(p.address, {
      address: p.address, name: p.name || p.address, dex: p.dex,
      base_token_mint: p.baseTokenAddress && isSolanaAddress(p.baseTokenAddress) ? p.baseTokenAddress : null,
      pool_created_at: p.createdAt && !Number.isNaN(Date.parse(p.createdAt)) ? new Date(p.createdAt).toISOString() : null,
      last_seen_at: captured,
    });
    snaps.set(p.address, {
      pool_address: p.address, source: "geckoterminal", bucket, captured_at: captured, ingestion_run_id: ctx.runId,
      price_usd: finiteNonNeg(p.priceUsd), liquidity_usd: finiteNonNeg(p.liquidityUsd), volume_24h_usd: finiteNonNeg(p.volume24hUsd),
      change_24h_pct: p.change24hPct !== null && Number.isFinite(p.change24hPct) ? p.change24hPct : null, fdv_usd: finiteNonNeg(p.fdvUsd),
    });
  }
  return { pools: [...up.values()], snapshots: [...snaps.values()], dropped };
}

export function mintObservationRow(m: MintAccount, observedAtMs: number, bucketMinutes: number): MintObservationRow {
  return {
    mint: m.mint, source: "solana-rpc", bucket: bucketStart(observedAtMs, bucketMinutes), observed_at: new Date(observedAtMs).toISOString(),
    token_program: m.program, decimals: m.decimals, supply_raw: m.supplyRaw, mint_authority: m.mintAuthority, freeze_authority: m.freezeAuthority,
  };
}
