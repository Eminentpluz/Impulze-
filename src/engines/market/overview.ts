import type { Meta } from "../../lib/http.ts";
import type { MarketCoin, MarketDataProvider, PoolDataProvider, PoolSummary } from "../../lib/providers/types.ts";

export type Outcome<T> = { ok: true; data: T; meta: Meta } | { ok: false; error: string };

async function settle<T>(p: Promise<{ data: T; meta: Meta }>): Promise<Outcome<T>> {
  try {
    const r = await p;
    return { ok: true, data: r.data, meta: r.meta };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Unknown error" };
  }
}

/** One provider failing never blanks the other section. */
export async function loadMarketOverview(
  deps: { market: MarketDataProvider; pools: PoolDataProvider },
  limit = 25,
): Promise<{ coins: Outcome<MarketCoin[]>; pools: Outcome<PoolSummary[]> }> {
  const [coins, pools] = await Promise.all([settle(deps.market.listSolanaEcosystem(limit)), settle(deps.pools.trendingPools())]);
  return { coins, pools };
}
