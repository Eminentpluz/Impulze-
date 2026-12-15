import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { usdCompact, pct } from "../../../lib/format.ts";
import { Shell, Provenance, ErrorState, Empty } from "../../../components/ui.tsx";
import type { PoolSummary } from "../../../lib/providers/types.ts";

export const dynamic = "force-dynamic";
const terminal = createGeckoTerminal();

type View = "trending" | "new" | "all";
const validView = (value?: string): View => value === "new" || value === "all" ? value : "trending";
const changeClass = (value: number | null) => value === null || value === 0 ? "muted" : value > 0 ? "pos" : "neg";
const poolUrl = (pool: PoolSummary) => `https://www.geckoterminal.com/solana/pools/${encodeURIComponent(pool.address)}`;
const tokenUrl = (mint: string) => `https://solscan.io/token/${encodeURIComponent(mint)}`;

export default async function CommunityIntelligence({ searchParams }: { searchParams: Promise<{ q?: string; view?: string; sort?: string }> }) {
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 100);
  const view = validView(params.view);
  const sort = params.sort === "volume" || params.sort === "liquidity" || params.sort === "change" ? params.sort : "activity";

  const [trendingResult, newResult] = await Promise.allSettled([
    terminal.trendingPools(),
    terminal.newPools(),
  ]);
  const trending = trendingResult.status === "fulfilled" ? trendingResult.value : null;
  const fresh = newResult.status === "fulfilled" ? newResult.value : null;
  const errors = [
    ...(trendingResult.status === "rejected" ? [trendingResult.reason instanceof Error ? trendingResult.reason.message : "Trending feed unavailable"] : []),
    ...(newResult.status === "rejected" ? [newResult.reason instanceof Error ? newResult.reason.message : "New-pool feed unavailable"] : []),
  ];

  const seen = new Set<string>();
  const combined: (PoolSummary & { feed: string })[] = [];
  for (const [feed, rows] of [["Trending", trending?.data ?? []], ["New pool", fresh?.data ?? []]] as const) {
    for (const row of rows) {
      if (seen.has(row.address)) continue;
      seen.add(row.address);
      combined.push({ ...row, feed });
    }
  }
  const sourceRows = view === "trending" ? combined.filter(row => row.feed === "Trending")
    : view === "new" ? combined.filter(row => row.feed === "New pool") : combined;
  const filtered = sourceRows.filter(row => !query || row.name.toLowerCase().includes(query.toLowerCase()) || (row.dex ?? "").toLowerCase().includes(query.toLowerCase()) || (row.baseTokenAddress ?? "").toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => sort === "liquidity" ? (b.liquidityUsd ?? -1) - (a.liquidityUsd ?? -1)
      : sort === "volume" ? (b.volume24hUsd ?? -1) - (a.volume24hUsd ?? -1)
      : sort === "change" ? (b.change24hPct ?? -Infinity) - (a.change24hPct ?? -Infinity)
      : (b.volume24hUsd ?? -1) - (a.volume24hUsd ?? -1));

  const totalVolume = combined.reduce((sum, row) => sum + (row.volume24hUsd ?? 0), 0);
  const totalLiquidity = combined.reduce((sum, row) => sum + (row.liquidityUsd ?? 0), 0);
  const newCount = combined.filter(row => row.feed === "New pool").length;

  return <Shell title="Community Intelligence" sub="A live view of Solana ecosystem activity, emerging pools and market participation. Signals are derived from observed DEX data, not user-submitted claims.">
    <section className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 12, marginBottom: 16 }}>
      <article className="card"><p className="muted">Pools observed</p><h2 className="num">{combined.length}</h2><p className="muted">Trending + new-pool feeds</p></article>
      <article className="card"><p className="muted">New pools</p><h2 className="num">{newCount}</h2><p className="muted">Current provider response</p></article>
      <article className="card"><p className="muted">Combined 24h volume</p><h2 className="num">{usdCompact(totalVolume)}</h2><p className="muted">Reported pool volume</p></article>
      <article className="card"><p className="muted">Combined liquidity</p><h2 className="num">{usdCompact(totalLiquidity)}</h2><p className="muted">Reported pool reserves</p></article>
    </section>

    <section className="card">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "center" }}>
        <div><h2>Live ecosystem activity</h2><p className="muted">Explore pools surfaced by GeckoTerminal's Solana trending and new-pool feeds.</p></div>
        <a className="btn ghost" href="/status">Data health ↗</a>
      </div>
      <div className="row" style={{ margin: "14px 0", flexWrap: "wrap" }}>
        <a className={`btn ${view === "trending" ? "" : "ghost"}`} href="/community?view=trending">Trending</a>
        <a className={`btn ${view === "new" ? "" : "ghost"}`} href="/community?view=new">New pools</a>
        <a className={`btn ${view === "all" ? "" : "ghost"}`} href="/community?view=all">All activity</a>
      </div>
      <form method="get" action="/community" className="row" style={{ marginBottom: 14, flexWrap: "wrap" }}>
        <input type="hidden" name="view" value={view}/>
        <input name="q" type="search" defaultValue={query} placeholder="Search token, pool, DEX or mint" aria-label="Search community activity"/>
        <select name="sort" defaultValue={sort} aria-label="Sort community activity">
          <option value="activity">Sort: 24h volume</option><option value="liquidity">Sort: Liquidity</option><option value="volume">Sort: Volume</option><option value="change">Sort: 24h change</option>
        </select>
        <button className="btn" type="submit">Apply</button>
        <a className="btn ghost" href={`/community?view=${view}`}>Reset</a>
      </form>
      {errors.length > 0 && <div className="banner">One or more feeds could not be loaded: {errors.join("; ")}. Displayed rows come only from successful provider responses.</div>}
      {errors.length === 2 ? <ErrorState source="GeckoTerminal" error={new Error(errors.join("; "))}/> : filtered.length === 0 ? <Empty>No live pools match this view or search. No community activity is fabricated.</Empty> : (
        <div className="tbl-wrap"><table><thead><tr><th>#</th><th>Pool / token</th><th>Feed</th><th>DEX</th><th className="r">Liquidity</th><th className="r">Volume 24h</th><th className="r">24h change</th><th>Evidence</th></tr></thead>
          <tbody>{filtered.map((row, index) => <tr key={row.address}>
            <td>{index + 1}</td>
            <td><strong>{row.name}</strong><div className="muted" style={{ fontSize: 11 }}>{row.baseTokenAddress ? row.baseTokenAddress.slice(0, 6) + "…" + row.baseTokenAddress.slice(-6) : "Mint unavailable"}</div></td>
            <td>{row.feed}</td><td>{row.dex ?? "—"}</td>
            <td className="r num">{usdCompact(row.liquidityUsd)}</td><td className="r num">{usdCompact(row.volume24hUsd)}</td>
            <td className={`r num ${changeClass(row.change24hPct)}`}>{pct(row.change24hPct)}</td>
            <td><a href={poolUrl(row)} target="_blank" rel="noreferrer">Pool ↗</a>{row.baseTokenAddress && <> · <a href={tokenUrl(row.baseTokenAddress)} target="_blank" rel="noreferrer">Token ↗</a></>}</td>
          </tr>)}</tbody>
        </table></div>
      )}
      {trending && <Provenance meta={trending.meta}/>}
      {fresh && <Provenance meta={fresh.meta}/>}
    </section>

    <section className="card" style={{ marginTop: 16 }}>
      <h2>Signal methodology</h2>
      <p className="muted">Trending and new-pool membership are provider classifications, not proof of organic community support. Volume and liquidity are reported pool metrics and may include bots, market makers, wash trading or concentrated activity. This page does not infer unique people, sentiment, developer reputation or wallet identity from pool data.</p>
      <p className="muted">Source: GeckoTerminal Solana DEX pool feeds. For social conversation search, use Narrative Radar; it requires an eligible X API bearer token.</p>
    </section>
  </Shell>;
}
