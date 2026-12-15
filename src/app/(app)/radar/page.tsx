import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { usdCompact, pct } from "../../../lib/format.ts";
import { Shell, Provenance, ErrorState, Empty } from "../../../components/ui.tsx";
import { WatchlistButton } from "../../../components/WatchlistButton.tsx";
import { discoverAlphaCandidates, scorePools, type ScoredPool, type AlphaCandidate } from "../../../radar/pool-intelligence.ts";
export const dynamic = "force-dynamic";
const terminal = createGeckoTerminal();
const changeClass = (v: number | null) => v === null || v === 0 ? "muted" : v > 0 ? "pos" : "neg";
type SortKey = "pulse" | "liquidity" | "volume" | "change";
type View = "trending" | "new" | "discovery" | "anomalies";

export default async function PulseRadar({searchParams}:{searchParams:Promise<{q?:string;sort?:string;minLiquidity?:string;minVolume?:string;momentum?:string;view?:string}>}) {
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 100);
  const view: View = params.view === "new" || params.view === "discovery" || params.view === "anomalies" ? params.view : "trending";
  const sort: SortKey = params.sort === "liquidity" || params.sort === "volume" || params.sort === "change" ? params.sort : "pulse";
  const parseMin = (value?:string) => { if (!value) return null; const n = Number(value); return Number.isFinite(n) && n >= 0 ? Math.min(n, 1_000_000_000_000) : null; };
  const minLiquidity = parseMin(params.minLiquidity), minVolume = parseMin(params.minVolume);
  const momentum = params.momentum === "positive" || params.momentum === "negative" ? params.momentum : "all";

  let trending: Awaited<ReturnType<typeof terminal.trendingPools>> | null = null;
  let fresh: Awaited<ReturnType<typeof terminal.newPools>> | null = null;
  const errors: string[] = [];
  if (view === "trending" || view === "anomalies") {
    try { trending = await terminal.trendingPools(); } catch (e) { errors.push(e instanceof Error ? e.message : "Trending feed unavailable"); }
  } else {
    const [trendingResponse, newResponse] = await Promise.allSettled([
      view === "discovery" ? terminal.trendingPools() : Promise.resolve(null),
      terminal.newPools(),
    ]);
    if (trendingResponse.status === "fulfilled") trending = trendingResponse.value;
    else errors.push(trendingResponse.reason instanceof Error ? trendingResponse.reason.message : "Trending feed unavailable");
    if (newResponse.status === "fulfilled") fresh = newResponse.value;
    else errors.push(newResponse.reason instanceof Error ? newResponse.reason.message : "New-pool feed unavailable");
  }

  const observed: (ScoredPool | AlphaCandidate)[] = view === "trending" || view === "anomalies"
    ? scorePools(trending?.data ?? [])
    : discoverAlphaCandidates(fresh?.data ?? [], view === "discovery" ? (trending?.data ?? []) : [], 75);
  const filtered = observed.filter(pool => {
    if (view === "anomalies") { const turnover = pool.liquidityUsd && pool.volume24hUsd ? pool.volume24hUsd / pool.liquidityUsd : null; if (!(Math.abs(pool.change24hPct ?? 0) >= 30 || (turnover ?? 0) >= 10)) return false; }
    const matchesQuery = !q || pool.name.toLowerCase().includes(q.toLowerCase()) || (pool.dex ?? "").toLowerCase().includes(q.toLowerCase()) || (pool.baseTokenAddress ?? "").toLowerCase().includes(q.toLowerCase());
    const matchesLiquidity = minLiquidity === null || (pool.liquidityUsd !== null && pool.liquidityUsd >= minLiquidity);
    const matchesVolume = minVolume === null || (pool.volume24hUsd !== null && pool.volume24hUsd >= minVolume);
    const matchesMomentum = momentum === "all" || (pool.change24hPct !== null && (momentum === "positive" ? pool.change24hPct > 0 : pool.change24hPct < 0));
    return matchesQuery && matchesLiquidity && matchesVolume && matchesMomentum;
  }).sort((a,b) => sort === "liquidity" ? (b.liquidityUsd ?? -1) - (a.liquidityUsd ?? -1) : sort === "volume" ? (b.volume24hUsd ?? -1) - (a.volume24hUsd ?? -1) : sort === "change" ? (b.change24hPct ?? -Infinity) - (a.change24hPct ?? -Infinity) : ((b.pulse.score ?? -1) - (a.pulse.score ?? -1)));

  const heading = view === "anomalies" ? "Market anomaly leads" : view === "trending" ? "Trending market scanner" : view === "new" ? "New pool discoveries" : "Qualified discoveries";
  return (
    <Shell title="Pulse Radar" sub="One market discovery workspace for trending pools, new launches and transparent Pulse signals.">
      <section className="card">
        <h2>{heading} · {filtered.length} / {observed.length} pools</h2>
        <p className="muted">Anomaly leads use the prior thresholds of absolute 24h movement ≥30% or volume-to-liquidity turnover ≥10×. Pulse is a transparent 0–100 heuristic from reported liquidity (30%), volume-to-liquidity turnover (20%) and positive 24h momentum (30%). New-pool discovery requires at least 75% metric coverage. Missing inputs are excluded and remaining weights are renormalised. It is not a prediction or investment rating.</p>
        <form method="get" action="/radar" className="row" style={{marginBottom:14}}>
          <select name="view" defaultValue={view} aria-label="Discovery source">
            <option value="trending">Trending pools</option><option value="new">New pools</option><option value="discovery">New + trending discoveries</option><option value="anomalies">Market anomaly leads</option>
          </select>
          <input name="q" type="search" defaultValue={q} placeholder="Search pool, DEX or mint" aria-label="Search observed pools"/>
          <input name="minLiquidity" type="number" min="0" defaultValue={minLiquidity ?? ""} placeholder="Min liquidity USD" aria-label="Minimum liquidity USD"/>
          <input name="minVolume" type="number" min="0" defaultValue={minVolume ?? ""} placeholder="Min 24h volume USD" aria-label="Minimum 24 hour volume USD"/>
          <select name="momentum" defaultValue={momentum} aria-label="Momentum filter"><option value="all">All momentum</option><option value="positive">Positive change</option><option value="negative">Negative change</option></select>
          <select name="sort" defaultValue={sort} aria-label="Sort scanner results"><option value="pulse">Sort: Pulse</option><option value="liquidity">Sort: Liquidity</option><option value="volume">Sort: Volume</option><option value="change">Sort: 24h change</option></select>
          <button className="btn" type="submit">Apply filters</button>
          <a className="btn ghost" href="/radar">Reset</a>
        </form>
        {errors.length > 0 && <p className="banner">A data feed failed: {errors.join("; ")}. Results include successful feeds only.</p>}
        {errors.length > 0 && filtered.length === 0 ? <ErrorState source="GeckoTerminal" error={new Error(errors.join("; "))}/> : filtered.length === 0 ? <Empty>No observed pools match these scanner filters. New-pool discovery excludes candidates with less than 75% metric coverage.</Empty> : (
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>Rank</th><th>Pool</th>{(view === "new" || view === "discovery") && <th>Discovery</th>}<th>DEX</th><th className="r">Pulse</th><th className="r">Coverage</th><th className="r">Liquidity</th><th className="r">Volume 24h</th><th className="r">24h</th><th>Investigate</th></tr></thead>
              <tbody>{filtered.map((pool,index) => (
                <tr key={pool.address}>
                  <td>{index + 1}</td><td><strong>{pool.name}</strong><div style={{ marginTop: 6 }}><WatchlistButton mint={pool.baseTokenAddress} label={pool.name} /></div></td>{(view === "new" || view === "discovery") && <td>{"discoverySource" in pool && pool.discoverySource === "new-pool-feed" ? "New pool" : "Trending feed"}</td>}<td>{pool.dex ?? "—"}</td>
                  <td className="r num">{pool.pulse.score === null ? "—" : pool.pulse.score + "/100"}</td>
                  <td className="r num">{pool.pulse.coverage}%</td><td className="r num">{usdCompact(pool.liquidityUsd)}</td><td className="r num">{usdCompact(pool.volume24hUsd)}</td>
                  <td className={`r num ${changeClass(pool.change24hPct)}`}>{pct(pool.change24hPct)}</td>
                  <td><a href={pool.baseTokenAddress ? "/xray?mint=" + encodeURIComponent(pool.baseTokenAddress) : "/dna"}>Open X-Ray ↗</a></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        {trending && <Provenance meta={trending.meta}/>}
        {fresh && <Provenance meta={fresh.meta}/>}
      </section>
    </Shell>
  );
}
