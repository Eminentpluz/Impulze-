import type { z } from "zod";
import { ageSeconds, classifyFreshness, MAX_AGE_MS } from "../../lib/freshness.ts";
import type { MarketCoin, MarketDataProvider, PoolDataProvider, PoolSummary } from "../../lib/providers/types.ts";
import type { LatestMarketRow, LatestPoolRow, Store } from "../../ingestion/store.ts";
import type { CoinSchema, MarketOverviewResponse, PoolSchema } from "../../lib/api/schemas.ts";
import { loadMarketOverview } from "./overview.ts";

export type Coin = z.infer<typeof CoinSchema>;
export type Pool = z.infer<typeof PoolSchema>;
export type Section<T> = {
  freshness: "verified" | "stale" | "unavailable";
  origin: "database" | "live" | null;
  source: string; capturedAt: string | null; ageSeconds: number | null; items: T[]; error?: string;
};
export type MarketOverview = Omit<z.infer<typeof MarketOverviewResponse>, "requestId">;

export interface MarketServiceDeps {
  store: Store | null;
  market: MarketDataProvider;
  pools: PoolDataProvider;
  now?: () => number;
}

/** Rows older than this relative to the newest row belong to a previous ingestion and are not "current". */
const CURRENT_WINDOW_MS = 30 * 60_000;

const coinFromRow = (r: LatestMarketRow): Coin => ({ coingeckoId: r.coingecko_id, symbol: r.symbol, name: r.name, rank: r.rank, priceUsd: num(r.price_usd), marketCapUsd: num(r.market_cap_usd), volume24hUsd: num(r.volume_24h_usd), change24hPct: num(r.change_24h_pct) });
const coinFromLive = (c: MarketCoin): Coin => ({ coingeckoId: c.id, symbol: c.symbol, name: c.name, rank: c.rank, priceUsd: c.priceUsd, marketCapUsd: c.marketCapUsd, volume24hUsd: c.volume24hUsd, change24hPct: c.change24hPct });
export const poolFromRow = (r: LatestPoolRow): Pool => ({ address: r.address, name: r.name, dex: r.dex, baseTokenMint: r.base_token_mint, priceUsd: num(r.price_usd), liquidityUsd: num(r.liquidity_usd), volume24hUsd: num(r.volume_24h_usd), change24hPct: num(r.change_24h_pct), fdvUsd: num(r.fdv_usd) });
export const poolFromLive = (p: PoolSummary): Pool => ({ address: p.address, name: p.name, dex: p.dex, baseTokenMint: p.baseTokenAddress, priceUsd: p.priceUsd, liquidityUsd: p.liquidityUsd, volume24hUsd: p.volume24hUsd, change24hPct: p.change24hPct, fdvUsd: p.fdvUsd });
// Postgres numeric columns arrive as strings or numbers through PostgREST.
const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number.isFinite(Number(v)) ? Number(v) : null);

export const unavailable = <T>(source: string, error: string): Section<T> => ({ freshness: "unavailable", origin: null, source, capturedAt: null, ageSeconds: null, items: [], error });

export function section<T>(items: T[], source: string, origin: "database" | "live", capturedAtMs: number, maxAgeMs: number, now: number, forceStale = false): Section<T> {
  const f = forceStale ? "stale" : classifyFreshness(capturedAtMs, now, maxAgeMs);
  return { freshness: f, origin, source, capturedAt: new Date(capturedAtMs).toISOString(), ageSeconds: ageSeconds(capturedAtMs, now), items };
}

function currentRows<R extends { captured_at: string }>(rows: R[]): { rows: R[]; newest: number } | null {
  const times = rows.map((r) => Date.parse(r.captured_at)).filter(Number.isFinite);
  if (!times.length) return null;
  const newest = Math.max(...times);
  return { rows: rows.filter((r) => newest - Date.parse(r.captured_at) <= CURRENT_WINDOW_MS), newest };
}

/**
 * Policy: prefer the database (cheap, attributable). If DB data is missing or stale, try the live provider
 * (verified, fresher). If the live provider also fails, serve stale DB data clearly labelled, else "unavailable".
 * No branch ever invents data.
 */
export async function getMarketOverview(deps: MarketServiceDeps, limit = 25): Promise<MarketOverview> {
  const now = (deps.now ?? Date.now)();
  const db = deps.store;
  let dbCoins: Section<Coin> | null = null;
  let dbPools: Section<Pool> | null = null;
  let dbError: string | undefined;

  if (db) {
    try {
      const m = currentRows(await db.latestMarket(Math.max(limit * 4, 200)));
      if (m && m.rows.length) {
        const items = m.rows.map(coinFromRow).sort((a, b) => (b.marketCapUsd ?? -1) - (a.marketCapUsd ?? -1)).slice(0, limit);
        dbCoins = section(items, "coingecko", "database", m.newest, MAX_AGE_MS.coingecko, now);
      }
      const p = currentRows(await db.latestPools(200));
      if (p && p.rows.length) {
        const items = p.rows.map(poolFromRow).sort((a, b) => (b.volume24hUsd ?? -1) - (a.volume24hUsd ?? -1)).slice(0, limit);
        dbPools = section(items, "geckoterminal", "database", p.newest, MAX_AGE_MS.geckoterminal, now);
      }
    } catch (e) {
      dbError = e instanceof Error ? e.message : "database error";
    }
  }

  const needLive = !dbCoins || dbCoins.freshness !== "verified" || !dbPools || dbPools.freshness !== "verified";
  const live = needLive ? await loadMarketOverview({ market: deps.market, pools: deps.pools }, limit) : null;

  const pick = <T, L>(dbSec: Section<T> | null, liveOut: { ok: true; data: L[]; meta: { fetchedAt: number; stale: boolean } } | { ok: false; error: string } | null, map: (l: L) => T, source: string, maxAge: number): Section<T> => {
    if (dbSec && dbSec.freshness === "verified") return dbSec;
    if (liveOut && liveOut.ok) return section(liveOut.data.map(map), source, "live", liveOut.meta.fetchedAt, maxAge, now, liveOut.meta.stale);
    if (dbSec) return { ...dbSec, error: liveOut && !liveOut.ok ? `live refresh failed: ${liveOut.error}` : undefined };
    return unavailable(source, liveOut && !liveOut.ok ? liveOut.error : dbError ?? "no data has been ingested yet");
  };

  return {
    generatedAt: new Date(now).toISOString(),
    coins: pick(dbCoins, live?.coins ?? null, coinFromLive, "coingecko", MAX_AGE_MS.coingecko),
    pools: pick(dbPools, live?.pools ?? null, poolFromLive, "geckoterminal", MAX_AGE_MS.geckoterminal),
  };
}
