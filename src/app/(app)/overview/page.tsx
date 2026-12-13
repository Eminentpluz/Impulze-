import { loadConfig } from "../../../lib/env.ts";
import { createCoinGecko } from "../../../lib/providers/coingecko.ts";
import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { usdCompact, usdPrice, pct } from "../../../lib/format.ts";
import { Shell, Provenance, ErrorState, Empty } from "../../../components/ui.tsx";

export const dynamic = "force-dynamic";

const cfg = loadConfig();
const coingecko = createCoinGecko({ key: cfg.coingeckoKey, plan: cfg.coingeckoPlan });
const terminal = createGeckoTerminal();
const PAGE_SIZE = 100;
const cls = (v: number | null) => (v === null || v === 0 ? "muted" : v > 0 ? "pos" : "neg");

export default async function Overview({ searchParams }: { searchParams: Promise<{ page?: string; q?: string }> }) {
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 100);
  const requestedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(requestedPage) ? Math.max(1, Math.min(10_000, requestedPage)) : 1;

  const [coinResult, poolResult] = await Promise.allSettled([
    query ? coingecko.searchMarkets(query) : coingecko.listMarkets(page, PAGE_SIZE),
    terminal.trendingPools(),
  ]);
  const coins = coinResult.status === "fulfilled" ? coinResult.value : null;
  const coinError = coinResult.status === "rejected" ? (coinResult.reason instanceof Error ? coinResult.reason.message : "CoinGecko request failed.") : null;
  const pools = poolResult.status === "fulfilled" ? poolResult.value : null;
  const poolError = poolResult.status === "rejected" ? (poolResult.reason instanceof Error ? poolResult.reason.message : "GeckoTerminal request failed.") : null;
  const hasNext = !query && (coins?.data.length ?? 0) === PAGE_SIZE;
  const pageHref = (next: number) => query ? `/overview?q=${encodeURIComponent(query)}` : `/overview?page=${next}`;

  return (
    <Shell title="Overview" sub="Global crypto markets from CoinGecko, alongside live Solana DEX activity from GeckoTerminal.">
      <div className="card">
        <h2>Global crypto market</h2>
        <form method="get" action="/overview" className="row" style={{ marginBottom: 12 }}>
          <input name="q" type="text" defaultValue={query} placeholder="Search any coin by name, symbol or CoinGecko ID…" aria-label="Search all CoinGecko coins" autoComplete="off" />
          <button className="btn" type="submit">Search coins</button>
          {query && <a className="btn ghost" href="/overview">Browse global markets</a>}
        </form>
        <p className="muted" style={{ fontSize: 12, margin: "0 0 12px" }}>
          {query ? `Search results for “${query}” · CoinGecko catalogue` : `Global market-cap rankings · page ${page} · ${PAGE_SIZE} coins per page`}
        </p>
        {coinError ? <ErrorState source="CoinGecko" error={new Error(coinError)} /> : !coins || coins.data.length === 0 ? <Empty>{query ? "No coins matched. Try the full name, ticker or CoinGecko ID." : "No market data returned."}</Empty> : (
          <>
            <div className="coin-desktop-table"><div className="tbl-wrap"><table>
              <thead><tr><th>#</th><th>Coin</th><th className="r">Price</th><th className="r">24h</th><th className="r">Volume 24h</th><th className="r">Market cap</th></tr></thead>
              <tbody>{coins.data.map((coin) => (
                <tr key={coin.id}>
                  <td className="num muted">{coin.rank ?? "—"}</td>
                  <td><strong>{coin.name}</strong> <span className="muted">{coin.symbol}</span><div className="muted" style={{ fontSize: 10 }}>{coin.id}</div></td>
                  <td className="r num">{usdPrice(coin.priceUsd)}</td>
                  <td className={`r num ${cls(coin.change24hPct)}`}>{pct(coin.change24hPct)}</td>
                  <td className="r num">{usdCompact(coin.volume24hUsd)}</td>
                  <td className="r num">{usdCompact(coin.marketCapUsd)}</td>
                </tr>
              ))}</tbody>
            </table></div></div>
            <div className="coin-mobile-list">
              {coins.data.map((coin) => (
                <article className="coin-mobile-card" key={coin.id}>
                  <div className="coin-mobile-heading">
                    <span className="coin-rank">#{coin.rank ?? "—"}</span>
                    <div className="coin-identity"><strong>{coin.name}</strong><span className="muted">{coin.symbol.toUpperCase()}</span><small>{coin.id}</small></div>
                  </div>
                  <div className="coin-mobile-metrics">
                    <div><span>Price</span><strong className="num">{usdPrice(coin.priceUsd)}</strong></div>
                    <div><span>24h change</span><strong className={`num ${cls(coin.change24hPct)}`}>{pct(coin.change24hPct)}</strong></div>
                    <div><span>24h volume</span><strong className="num">{usdCompact(coin.volume24hUsd)}</strong></div>
                    <div><span>Market cap</span><strong className="num">{usdCompact(coin.marketCapUsd)}</strong></div>
                  </div>
                </article>
              ))}
            </div>
            <Provenance meta={coins.meta} />
            {!query && <nav className="row" aria-label="Global market pages" style={{ justifyContent: "space-between", marginTop: 14 }}>
              <a className="btn ghost" href={pageHref(Math.max(1, page - 1))} aria-disabled={page === 1} style={page === 1 ? { opacity: .4, pointerEvents: "none" } : undefined}>Previous</a>
              <span className="muted num">Page {page}</span>
              <a className="btn ghost" href={pageHref(page + 1)} aria-disabled={!hasNext} style={!hasNext ? { opacity: .4, pointerEvents: "none" } : undefined}>Next</a>
            </nav>}
          </>
        )}
        <p className="muted" style={{ fontSize: 11, marginBottom: 0 }}>Global CoinGecko listings are paginated. Search uses CoinGecko’s coin catalogue; availability depends on provider coverage and API limits.</p>
      </div>
      <div className="card">
        <h2>Trending Solana DEX pools</h2>
        {poolError ? <ErrorState source="GeckoTerminal" error={new Error(poolError)} /> : !pools || pools.data.length === 0 ? <Empty>No pools returned.</Empty> : (
          <>
            <div className="tbl-wrap"><table>
              <thead><tr><th>Pool</th><th>DEX</th><th className="r">Liquidity</th><th className="r">Volume 24h</th><th className="r">24h</th></tr></thead>
              <tbody>{pools.data.map((pool) => (
                <tr key={pool.address}><td>{pool.name}</td><td className="muted">{pool.dex ?? "-"}</td><td className="r num">{usdCompact(pool.liquidityUsd)}</td>
                  <td className="r num">{usdCompact(pool.volume24hUsd)}</td><td className={`r num ${cls(pool.change24hPct)}`}>{pct(pool.change24hPct)}</td></tr>))}</tbody>
            </table></div>
            <Provenance meta={pools.meta} />
          </>
        )}
      </div>
    </Shell>
  );
}
