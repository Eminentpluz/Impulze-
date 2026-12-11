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

/** CoinGecko supplies the canonical Solana mint; GeckoTerminal returns pools for those exact mints. */
export async function loadMarketOverview(
  deps: { market: MarketDataProvider; pools: PoolDataProvider },
  limit = 25,
): Promise<{ coins: Outcome<MarketCoin[]>; pools: Outcome<PoolSummary[]>; discoveredPools: Outcome<PoolSummary[]> | null }> {
  const [coins, pools] = await Promise.all([
    settle(deps.market.listSolanaEcosystem(limit)),
    settle(deps.pools.trendingPools()),
  ]);
  if (!coins.ok) return { coins, pools, discoveredPools: null };
  const mints = [...new Set(coins.data.map((coin) => coin.solanaMint).filter((mint): mint is string => Boolean(mint)))].slice(0, 30);
  if (!mints.length) return { coins, pools, discoveredPools: null };
  const discoveredPools = await settle(deps.pools.tokenPoolsMulti(mints));
  return { coins, pools, discoveredPools };
}
