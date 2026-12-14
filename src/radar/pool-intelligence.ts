import type { PoolSummary } from "../lib/providers/types.ts";
import { calculatePulse, type PulseResult } from "./pulse-score.ts";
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
  const byAddress = new Map<string, AlphaCandidate>();
  for (const [pools, discoverySource] of [[newPools, "new-pool-feed"], [trendingPools, "trending-feed"]] as const) {
    for (const pool of pools) {
      const pulse = calculatePulse({ liquidityUsd: pool.liquidityUsd, volume24hUsd: pool.volume24hUsd, change24hPct: pool.change24hPct });
      if (pulse.score === null || pulse.coverage < minimumCoverage) continue;
      const candidate = { ...pool, pulse, discoverySource };
      const previous = byAddress.get(pool.address);
      if (!previous || discoverySource === "new-pool-feed") byAddress.set(pool.address, candidate);
    }
  }
  return [...byAddress.values()].sort((a, b) => {
    const scoreDelta = (b.pulse.score ?? -1) - (a.pulse.score ?? -1);
    if (scoreDelta) return scoreDelta;
    if (a.discoverySource !== b.discoverySource) return a.discoverySource === "new-pool-feed" ? -1 : 1;
    return b.pulse.coverage - a.pulse.coverage;
  });
}
