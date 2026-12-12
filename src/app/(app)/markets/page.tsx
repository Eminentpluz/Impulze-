import { loadConfig } from "../../../lib/env.ts";
import { createCoinGecko } from "../../../lib/providers/coingecko.ts";
import { usdCompact, usdPrice, pct } from "../../../lib/format.ts";
import { Shell, Provenance, ErrorState, Empty } from "../../../components/ui.tsx";

export const dynamic = "force-dynamic";

const cfg = loadConfig();
const coingecko = createCoinGecko({ key: cfg.coingeckoKey, plan: cfg.coingeckoPlan });
const PAGE_SIZE = 100;
const cls = (v: number | null) => (v === null ? "muted" : v >= 0 ? "pos" : "neg");

export default async function MarketsPage({ searchParams }: { searchParams: Promise<{ page?: string; q?: string }> }) {
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 100);
  const requestedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(requestedPage) ? Math.max(1, Math.min(10_000, requestedPage)) : 1;
  let result: Awaited<ReturnType<typeof coingecko.listMarkets>> | null = null;
  let error: string | null = null;

  try {
    result = query ? await coingecko.searchMarkets(query) : await coingecko.listMarkets(page, PAGE_SIZE);
  } catch (e) {
    error = e instanceof Error ? e.message : "CoinGecko request failed.";
  }

  const coins = result?.data ?? [];
  const hasNext = !query && coins.length === PAGE_SIZE;
  const href = (next: number) => query ? `/markets?q=${encodeURIComponent(query)}` : `/markets?page=${next}`;

  return (
    <Shell title="CoinGecko Markets" sub="Search CoinGecko's global coin catalogue or browse market-ranked listings. Data is sourced directly from CoinGecko.">
      <section className="card">
        <form method="get" action="/markets" className="row" style={{ marginBottom: 12 }}>
          <input name="q" type="text" defaultValue={query} placeholder="Search any coin by name, symbol or CoinGecko ID…" aria-label="Search all CoinGecko coins" autoComplete="off" />
          <button className="btn" type="submit">Search coins</button>
          {query && <a className="btn ghost" href="/markets">Browse all markets</a>}
        </form>
        <p className="muted" style={{ fontSize: 12, margin: 0 }}>
          {query ? `Search results for “${query}” · CoinGecko search matches` : `Global market rankings · page ${page} · ${PAGE_SIZE} coins per page`}
        </p>
      </section>
      <section className="card">
        <h2>{query ? "Matching coins" : "All CoinGecko markets"}</h2>
        {error ? <ErrorState source="CoinGecko" error={new Error(error)} /> : coins.length === 0 ? <Empty>No coins matched this search. Try the full name, ticker or CoinGecko ID.</Empty> : (
          <>
            <div className="tbl-wrap"><table>
              <thead><tr><th>#</th><th>Coin</th><th className="r">Price</th><th className="r">24h</th><th className="r">Volume 24h</th><th className="r">Market cap</th></tr></thead>
              <tbody>{coins.map((coin) => (
                <tr key={coin.id}>
                  <td className="num muted">{coin.rank ?? "—"}</td>
                  <td><strong>{coin.name}</strong> <span className="muted">{coin.symbol}</span><div className="muted" style={{ fontSize: 10 }}>{coin.id}</div></td>
                  <td className="r num">{usdPrice(coin.priceUsd)}</td>
                  <td className={`r num ${cls(coin.change24hPct)}`}>{pct(coin.change24hPct)}</td>
                  <td className="r num">{usdCompact(coin.volume24hUsd)}</td>
                  <td className="r num">{usdCompact(coin.marketCapUsd)}</td>
                </tr>
              ))}</tbody>
            </table></div>
            {result && <Provenance meta={result.meta} />}
            {!query && <nav className="row" aria-label="Market pages" style={{ justifyContent: "space-between", marginTop: 14 }}>
              <a className="btn ghost" href={href(Math.max(1, page - 1))} aria-disabled={page === 1} style={page === 1 ? { opacity: .4, pointerEvents: "none" } : undefined}>Previous page</a>
              <span className="muted num">Page {page}</span>
              <a className="btn ghost" href={href(page + 1)} aria-disabled={!hasNext} style={!hasNext ? { opacity: .4, pointerEvents: "none" } : undefined}>Next page</a>
            </nav>}
          </>
        )}
      </section>
      <div className="banner"><strong>Coverage note.</strong> Browse through CoinGecko's paginated global market rankings, or use search to find coins beyond the first page. Listings and market fields depend on CoinGecko's API availability, plan limits and supported coverage.</div>
    </Shell>
  );
}