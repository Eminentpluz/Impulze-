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

export default async function Overview() {
  const { coins, pools } = await loadMarketOverview({ market: coingecko, pools: terminal });
  return (
    <Shell title="Overview" sub="Live Solana market context from CoinGecko and GeckoTerminal.">
      <div className="card">
        <h2>Solana ecosystem by market cap</h2>
        {!coins.ok ? <ErrorState source="CoinGecko" error={new Error(coins.error)} /> : coins.data.length === 0 ? <Empty>No tokens returned.</Empty> : (
          <>
            <div className="tbl-wrap"><table>
              <thead><tr><th>#</th><th>Token</th><th className="r">Price</th><th className="r">24h</th><th className="r">Volume 24h</th><th className="r">Market cap</th></tr></thead>
              <tbody>{coins.data.map((c) => (
                <tr key={c.id}><td className="num muted">{c.rank ?? "-"}</td><td>{c.name} <span className="muted">{c.symbol}</span></td>
                  <td className="r num">{usdPrice(c.priceUsd)}</td><td className={`r num ${cls(c.change24hPct)}`}>{pct(c.change24hPct)}</td>
                  <td className="r num">{usdCompact(c.volume24hUsd)}</td><td className="r num">{usdCompact(c.marketCapUsd)}</td></tr>))}</tbody>
            </table></div>
            <Provenance meta={coins.meta} />
          </>
        )}
      </div>
      <div className="card">
        <h2>Trending DEX pools</h2>
        {!pools.ok ? <ErrorState source="GeckoTerminal" error={new Error(pools.error)} /> : pools.data.length === 0 ? <Empty>No pools returned.</Empty> : (
          <>
            <div className="tbl-wrap"><table>
              <thead><tr><th>Pool</th><th>DEX</th><th className="r">Liquidity</th><th className="r">Volume 24h</th><th className="r">24h</th></tr></thead>
              <tbody>{pools.data.map((p) => (
                <tr key={p.address}><td>{p.name}</td><td className="muted">{p.dex ?? "-"}</td><td className="r num">{usdCompact(p.liquidityUsd)}</td>
                  <td className="r num">{usdCompact(p.volume24hUsd)}</td><td className={`r num ${cls(p.change24hPct)}`}>{pct(p.change24hPct)}</td></tr>))}</tbody>
            </table></div>
            <Provenance meta={pools.meta} />
          </>
        )}
      </div>
    </Shell>
  );
}
