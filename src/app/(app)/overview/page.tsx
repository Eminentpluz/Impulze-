import { loadConfig } from "../../../lib/env.ts";
import { createCoinGecko } from "../../../lib/providers/coingecko.ts";
import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { usdCompact, usdPrice, pct } from "../../../lib/format.ts";
import { loadMarketOverview } from "../../../engines/market/overview.ts";
import { Shell, Provenance, ErrorState, Empty } from "../../../components/ui.tsx";

export const dynamic = "force-dynamic";

const cfg = loadConfig();
const coingecko = createCoinGecko({ key: cfg.coingeckoKey, plan: cfg.coingeckoPlan });
const terminal = createGeckoTerminal();
const cls = (v: number | null) => (v === null ? "muted" : v >= 0 ? "pos" : "neg");

// Match only pools actually returned by GeckoTerminal's trending-pools feed.
// The resulting link always uses the mint address reported by that pool.
function pairsForSymbol(symbol: string, pools: { name: string; liquidityUsd: number | null; baseTokenAddress: string | null; quoteTokenAddress: string | null }[]) {
  const normalized = symbol.trim().toUpperCase();
  return pools
    .map((pool) => {
      const sides = pool.name.split("/").map((part) => part.trim().toUpperCase());
      const index = sides.indexOf(normalized);
      const mint = index === 0 ? pool.baseTokenAddress : index === 1 ? pool.quoteTokenAddress : null;
      return { name: pool.name.split("/").map((part) => part.trim()).join("/"), mint, liquidityUsd: pool.liquidityUsd };
    })
    .filter((pool) => pool.mint)
    .sort((a, b) => (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0))
    .slice(0, 2);
}

export default async function Overview() {
  const { coins, pools } = await loadMarketOverview({ market: coingecko, pools: terminal });
  const observedPools = pools.ok ? pools.data : [];
  return (
    <Shell title="Overview" sub="Live Solana market context from CoinGecko and GeckoTerminal. Select an observed pair to investigate its token risk.">
      <div className="card">
        <h2>Top Solana Markets</h2>
        {!coins.ok ? <ErrorState source="CoinGecko" error={new Error(coins.error)} /> : coins.data.length === 0 ? <Empty>No tokens returned.</Empty> : (
          <>
            <div className="tbl-wrap"><table>
              <thead><tr><th>#</th><th>Token</th><th>Trending pair · open X-Ray</th><th className="r">Price</th><th className="r">24h</th><th className="r">Volume 24h</th><th className="r">Market cap</th></tr></thead>
              <tbody>{coins.data.map((c) => {
                const pairs = pairsForSymbol(c.symbol, observedPools);
                return (
                  <tr key={c.id}><td className="num muted">{c.rank ?? "-"}</td><td>{c.name} <span className="muted">{c.symbol}</span></td>
                    <td className="num">{pairs.length ? pairs.map((p) => <a key={p.mint} className="pair-link" href={`/xray?mint=${encodeURIComponent(p.mint!)}`}>{p.name} ↗</a>) : <span className="muted">Not in trending sample</span>}</td>
                    <td className="r num">{usdPrice(c.priceUsd)}</td><td className={`r num ${cls(c.change24hPct)}`}>{pct(c.change24hPct)}</td>
                    <td className="r num">{usdCompact(c.volume24hUsd)}</td><td className="r num">{usdCompact(c.marketCapUsd)}</td></tr>
                );
              })}</tbody>
            </table></div>
            <p className="muted">Pair links are based on ticker matches in GeckoTerminal's current trending-pool sample, not a complete list of every Solana market. A missing pair here does not mean the token has no live market. Always verify the mint shown in X-Ray.</p>
            <Provenance meta={coins.meta} />
          </>
        )}
      </div>
      <div className="card">
        <h2>Trending DEX pools</h2>
        {!pools.ok ? <ErrorState source="GeckoTerminal" error={new Error(pools.error)} /> : pools.data.length === 0 ? <Empty>No pools returned.</Empty> : (
          <>
            <div className="tbl-wrap"><table>
              <thead><tr><th>Pair · open X-Ray</th><th>DEX</th><th className="r">Liquidity</th><th className="r">Volume 24h</th><th className="r">24h</th></tr></thead>
              <tbody>{pools.data.map((p) => (
                <tr key={p.address}><td>{p.baseTokenAddress ? <a className="pair-link" href={`/xray?mint=${encodeURIComponent(p.baseTokenAddress)}`}>{p.name} ↗</a> : p.name}</td><td className="muted">{p.dex ?? "-"}</td><td className="r num">{usdCompact(p.liquidityUsd)}</td>
                  <td className="r num">{usdCompact(p.volume24hUsd)}</td><td className={`r num ${cls(p.change24hPct)}`}>{pct(p.change24hPct)}</td></tr>))}</tbody>
            </table></div>
            <Provenance meta={pools.meta} />
          </>
        )}
      </div>
    </Shell>
  );
}
