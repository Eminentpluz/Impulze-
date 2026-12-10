import type { z } from "zod";
import { ageSeconds, classifyFreshness, MAX_AGE_MS } from "../../lib/freshness.ts";
import type { PoolDataProvider } from "../../lib/providers/types.ts";
import type { SolanaRpc } from "../../lib/providers/solana-rpc.ts";
import type { Store } from "../../ingestion/store.ts";
import { mintObservationRow } from "../../ingestion/rows.ts";
import type { TokenIntelResponse } from "../../lib/api/schemas.ts";
import { poolFromLive, poolFromRow, section, unavailable, type Pool, type Section } from "../market/service.ts";
import { runTokenXRay } from "./xray.ts";

export type TokenIntel = Omit<z.infer<typeof TokenIntelResponse>, "requestId">;
export interface TokenIntelDeps { store: Store | null; rpc: SolanaRpc; pools: PoolDataProvider; now?: () => number; bucketMinutes?: number }

/**
 * Token intelligence = on-chain X-Ray (live RPC, never cached beyond the provider TTL) + known pools.
 * The mint observation is persisted best-effort so authority changes can be reconstructed later.
 */
export async function getTokenIntel(deps: TokenIntelDeps, mint: string): Promise<TokenIntel> {
  const now = (deps.now ?? Date.now)();
  const xray = await runTokenXRay(deps.rpc, mint);

  let onchain: TokenIntel["onchain"];
  let limitations: string[] = ["On-chain data comes from a single RPC provider.", "Holder concentration, liquidity lock/burn, honeypot/sellability and creator history are NOT assessed yet."];
  let persisted = false;

  if (!xray.ok) {
    onchain = { freshness: "unavailable", source: "solana-rpc", capturedAt: null, error: xray.message, account: null, checks: [] };
  } else {
    const a = xray.report.account;
    const f = xray.meta.stale ? "stale" : classifyFreshness(xray.meta.fetchedAt, now, MAX_AGE_MS["solana-rpc"]);
    onchain = {
      freshness: f, source: "solana-rpc", capturedAt: new Date(xray.meta.fetchedAt).toISOString(),
      account: { program: a.program, decimals: a.decimals, supplyRaw: a.supplyRaw, mintAuthority: a.mintAuthority, freezeAuthority: a.freezeAuthority },
      checks: xray.report.checks,
    };
    limitations = xray.report.limitations;
    if (deps.store && !xray.meta.stale) {
      try {
        const c = await deps.store.insertMintObservation(mintObservationRow(a, xray.meta.fetchedAt, deps.bucketMinutes ?? 5));
        persisted = c.written > 0 || c.skipped > 0; // skipped = already recorded in this bucket
      } catch { persisted = false; }
    }
  }

  let pools: Section<Pool>;
  try {
    const dbRows = deps.store ? await deps.store.poolsForMint(mint, 10) : [];
    const newest = dbRows.length ? Math.max(...dbRows.map((r) => Date.parse(r.captured_at))) : null;
    if (newest !== null && classifyFreshness(newest, now, MAX_AGE_MS.geckoterminal) === "verified") {
      pools = section(dbRows.map(poolFromRow), "geckoterminal", "database", newest, MAX_AGE_MS.geckoterminal, now);
    } else {
      const live = await deps.pools.tokenPools(mint);
      pools = section(live.data.map(poolFromLive), "geckoterminal", "live", live.meta.fetchedAt, MAX_AGE_MS.geckoterminal, now, live.meta.stale);
    }
  } catch (e) {
    pools = unavailable("geckoterminal", e instanceof Error ? e.message : "pool lookup failed");
  }
  void ageSeconds;
  return { generatedAt: new Date(now).toISOString(), mint, onchain, pools, persisted, limitations };
}
