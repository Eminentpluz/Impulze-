import type { PoolSummary } from "../lib/providers/types.ts";
import { calculatePulse, type PulseResult } from "./pulse-score.ts";
import { dedupeTokenPools } from "./token-discovery.ts";
export type PoolDiscoverySource = "new-pool-feed" | "trending-feed";
export type ScoredPool = PoolSummary & { pulse: PulseResult };
export type AlphaCandidate = ScoredPool & { discoverySource: PoolDiscoverySource };
/** One canonical pool scorer shared by discovery, reports and API exports. */
export function scorePools(pools: PoolSummary[]): ScoredPool[] {
  return pools.map((pool) => ({ ...pool, pulse: calculatePulse({ liquidityUsd: pool.liquidityUsd, volume24hUsd: pool.volume24hUsd, change24hPct: pool.change24hPct }) }))
    .sort((a, b) => ((b.pulse.score ?? -1) - (a.pulse.score ?? -1)) || (b.pulse.coverage - a.pulse.coverage));
}
/** Alpha Hunter prioritises new-pool observations, deduplicates and gates on measurable coverage. */
export function discoverAlphaCandidates(newPools: PoolSummary[], trendingPools: PoolSummary[], minimumCoverage = 75): AlphaCandidate[] {
  const byMint = new Map<string, AlphaCandidate>();
  const combined = [
    ...newPools.map((pool) => ({ pool, discoverySource: "new-pool-feed" as const })),
    ...trendingPools.map((pool) => ({ pool, discoverySource: "trending-feed" as const })),
  ];
  const uniquePools = dedupeTokenPools(combined.map(({ pool }) => pool));
  const selected = new Set(uniquePools.map((pool) => pool.address));
  for (const { pool, discoverySource } of combined) {
    if (!selected.has(pool.address)) continue;
    const pulse = calculatePulse({ liquidityUsd: pool.liquidityUsd, volume24hUsd: pool.volume24hUsd, change24hPct: pool.change24hPct });
    if (pulse.score === null || pulse.coverage < minimumCoverage) continue;
    const key = pool.baseTokenAddress ?? pool.address;
    if (byMint.has(key)) continue;
    byMint.set(key, { ...pool, pulse, discoverySource });
  }
  return [...byMint.values()].sort((a, b) => {
    const scoreDelta = (b.pulse.score ?? -1) - (a.pulse.score ?? -1);
    if (scoreDelta) return scoreDelta;
    if (a.discoverySource !== b.discoverySource) return a.discoverySource === "new-pool-feed" ? -1 : 1;
    return b.pulse.coverage - a.pulse.coverage;
  });
}
