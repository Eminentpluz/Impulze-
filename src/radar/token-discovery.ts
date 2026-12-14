import type { PoolSummary } from "../lib/providers/types.ts";

/**
 * GeckoTerminal returns pools, not unique tokens. Keep one representative pool
 * per base-token mint for token-level screens, preferring the pool with the
 * strongest reported liquidity and then 24h volume. Pool-level screens should
 * continue using the uncollapsed provider rows.
 */
export function dedupeTokenPools(pools: PoolSummary[]): PoolSummary[] {
  const byMint = new Map<string, PoolSummary>();
  for (const pool of pools) {
    const mint = pool.baseTokenAddress?.trim();
    const key = mint || `pool:${pool.address}`;
    const previous = byMint.get(key);
    if (!previous || (pool.liquidityUsd ?? -1) > (previous.liquidityUsd ?? -1) ||
      ((pool.liquidityUsd ?? -1) === (previous.liquidityUsd ?? -1) &&
        (pool.volume24hUsd ?? -1) > (previous.volume24hUsd ?? -1))) {
      byMint.set(key, pool);
    }
  }
  return [...byMint.values()].sort((a, b) =>
    (b.liquidityUsd ?? -1) - (a.liquidityUsd ?? -1) ||
    (b.volume24hUsd ?? -1) - (a.volume24hUsd ?? -1)
  );
}

export interface TokenDiscoveryStats {
  poolsObserved: number;
  tokensDiscovered: number;
  poolsWithoutMint: number;
}

export function tokenDiscoveryStats(pools: PoolSummary[], tokens = dedupeTokenPools(pools)): TokenDiscoveryStats {
  return {
    poolsObserved: pools.length,
    tokensDiscovered: tokens.length,
    poolsWithoutMint: pools.filter((pool) => !pool.baseTokenAddress).length,
  };
}
