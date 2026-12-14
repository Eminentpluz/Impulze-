import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import type { MarketInput } from "../../../bubble/types.ts";
import { isSolanaAddress } from "../../../lib/validate.ts";
import { Shell, Provenance } from "../../../components/ui.tsx";
import { dedupeTokenPools } from "../../../radar/token-discovery.ts";
import BubbleUniverse from "./BubbleUniverse.tsx";

export const dynamic = "force-dynamic";
const terminal = createGeckoTerminal();

function toMarket(p: Awaited<ReturnType<typeof terminal.trendingPools>>["data"][number], fetchedAt: number): MarketInput {
  return {
    mint: p.baseTokenAddress,
    symbol: p.name.split("/")[0]?.trim().slice(0, 12) || "POOL",
    name: p.name,
    dex: p.dex,
    poolAddress: p.address,
    priceUsd: p.priceUsd,
    liquidityUsd: p.liquidityUsd,
    volume24hUsd: p.volume24hUsd,
    change24hPct: p.change24hPct,
    capturedAt: new Date(fetchedAt).toISOString(),
    source: "geckoterminal",
  };
}

export default async function BubblePage({ searchParams }: { searchParams: Promise<{ ca?: string }> }) {
  const ca = ((await searchParams).ca ?? "").trim();
  let markets: MarketInput[] = [];
  let fetchedAt: number | null = null;
  let stale = false;
  let error: string | null = null;
  let searchedMint: string | null = null;

  try {
    if (ca) {
      if (!isSolanaAddress(ca)) {
        error = "That does not look like a valid Solana mint address. Paste the full base58 token mint.";
      } else {
        searchedMint = ca;
        const result = await terminal.tokenPools(ca);
        fetchedAt = result.meta.fetchedAt;
        stale = result.meta.stale;
        markets = dedupeTokenPools(result.data).map((pool) => toMarket(pool, result.meta.fetchedAt));
        if (markets.length === 0) error = "No GeckoTerminal pools were found for this mint. The address may be valid but have no indexed pool data yet.";
      }
    } else {
      const result = await terminal.trendingPools();
      fetchedAt = result.meta.fetchedAt;
      stale = result.meta.stale;
      markets = result.data.map((pool) => toMarket(pool, result.meta.fetchedAt));
    }
  } catch (e) {
    error = e instanceof Error ? e.message : "GeckoTerminal request failed.";
  }

  return (
    <Shell title="Bubble Universe" sub="Explore observed Solana liquidity and trading activity. Intelligence beyond the charts.">
      <BubbleUniverse markets={markets} fetchedAt={fetchedAt} stale={stale} error={error} initialQuery={ca} searchedMint={searchedMint} />
      {fetchedAt !== null && <Provenance meta={{ source: "geckoterminal", fetchedAt, cached: false, stale, latencyMs: 0 }} />}
    </Shell>
  );
}