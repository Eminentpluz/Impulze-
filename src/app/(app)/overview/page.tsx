import { loadConfig } from "../../../lib/env.ts";
import { createCoinGecko } from "../../../lib/providers/coingecko.ts";
import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { usdCompact, usdPrice, pct } from "../../../lib/format.ts";
import { loadMarketOverview, WRAPPED_SOL_MINT } from "../../../engines/market/overview.ts";
import { Shell, Provenance, ErrorState, Empty } from "../../../components/ui.tsx";

export const dynamic = "force-dynamic";

const cfg = loadConfig();
const coingecko = createCoinGecko({ key: cfg.coingeckoKey, plan: cfg.coingeckoPlan });
const terminal = createGeckoTerminal({ key: cfg.coingeckoKey, plan: cfg.coingeckoPlan });
const cls = (v: number | null) => (v === null ? "muted" : v >= 0 ? "pos" : "neg");

function pairsForMint(mint: string, pools: {
  address: string;
  name: string;
  dex: string | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  baseTokenAddress: string | null;
  quoteTokenAddress: string | null;
}[]) {
  return pools
    .filter((pool) => pool.baseTokenAddress === mint || pool.quoteTokenAddress === mint)
    .sort((a, b) => (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0))
    .slice(0, 2);
}

export default async function Overview() {
  const { coins, pools, discoveredPools } = await loadMarketOverview({ market: coingecko, pools: terminal });
  const observedPools = pools.ok ? pools.data : [];
  const verifiedPools = discoveredPools?.ok ? discoveredPools.data : [];
  return (
    <Shell title="Overview" sub="Live Solana market context from CoinGecko and GeckoTerminal. Select a mint-verified pair to investigate its token risk.">
      <div className="card">
        <h2>Top Solana Markets</h2>
        {!coins.ok ? <ErrorState source="CoinGecko" error={new Error(coins.error)} /> : coins.data.length === 0 ? <Empty>No tokens returned.</Empty> : (
          <>
            <div className="tbl-wrap"><table>
              <thead><tr><th>#</th><th>Token</th><th>Verified trading pair · open X-Ray</th><th className="r">Price</th><th className="r">24h</th><th className="r">Volume 24h</th><th className="r">Market cap</th></tr></thead>
              <tbody>{coins.data.map((c) => {
                const pairs = c.solanaMint ? pairsForMint(c.solanaMint, verifiedPools) : [];
                let pairCell;
                if (!c.solanaMint) pairCell = <span className="muted">No Solana contract mapping</span>;
                else if (!discoveredPools?.ok) pairCell = <span className="muted">Pool discovery unavailable</span>;
                else if (!pairs.length) pairCell = <span className="muted">No pool returned for this mint</span>;
                else pairCell = pairs.map((p) => (
                  <a key={p.address} className="pair-link" href={`/xray?mint=${encodeURIComponent(c.solanaMint!)}`}>
                    {p.name} ↗ <span className="muted">{p.dex ?? "DEX"} · {usdCompact(p.liquidityUsd)} liq</span>
                  </a>
                ));
                return (
                  <tr key={c.id}><td className="num muted">{c.rank ?? "-"}</td><td>{c.name} <span className="muted">{c.symbol}</span>{c.solanaMint === WRAPPED_SOL_MINT ? <div className="muted">Pool mapping: WSOL</div> : null}</td>
                    <td className="num">{pairCell}</td>
                    <td className="r num">{usdPrice(c.priceUsd)}</td><td className={`r num ${cls(c.change24hPct)}`}>{pct(c.change24hPct)}</td>
                    <td className="r num">{usdCompact(c.volume24hUsd)}</td><td className="r num">{usdCompact(c.marketCapUsd)}</td></tr>
                );
              })}</tbody>
            </table></div>
            <p className="muted">Pairs are matched against exact Solana mint addresses. Native SOL is discovered through the canonical WSOL mint; opening its X-Ray inspects wrapped SOL, not a native SOL balance. Tokens with no returned pool may still trade outside provider coverage.</p>
            <Provenance meta={coins.meta} />
            {discoveredPools?.ok ? <Provenance meta={discoveredPools.meta} /> : discoveredPools ? <p className="muted">Pool discovery error: {discoveredPools.error}</p> : null}
          </>
        )}
      </div>
      <div className="card">
        <h2>Trending DEX pools</h2>
        {!pools.ok ? <ErrorState source="GeckoTerminal" error={new Error(pools.error)} /> : pools.data.length === 0 ? <Empty>No pools returned.</Empty> : (
          <>
            <div className="tbl-wrap"><table>
              <thead><tr><th>Pair · open X-Ray</th><th>DEX</th><th className="r">Liquidity</th><th className="r">Volume 24h</th><th className="r">24h</th></tr></thead>
              <tbody>{observedPools.map((p) => (
                <tr key={p.address}><td>{p.baseTokenAddress ? <a className="pair-link" href={`/xray?mint=${encodeURIComponent(p.baseTokenAddress)}`}>{p.name} ↗</a> : p.name}</td><td className="muted">{p.dex ?? "-"}</td><td className="r num">{usdCompact(p.liquidityUsd)}</td>
                  <td className="r num">{usdCompact(p.volume24hUsd)}</td><td className={`r num ${cls(p.change24hPct)}`}>{pct(p.change24hPct)}</td></tr>))}
              </tbody>
            </table></div>
            <Provenance meta={pools.meta} />
          </>
        )}
      </div>
    </Shell>
  );
}
