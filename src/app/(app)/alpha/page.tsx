import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { calculatePulse } from "../../../radar/pulse-score.ts";
import { usdCompact, pct } from "../../../lib/format.ts";
import { Shell, Provenance, ErrorState, Empty } from "../../../components/ui.tsx";

export const dynamic = "force-dynamic";
const terminal = createGeckoTerminal();
const tone = (value: number | null) => value === null || value === 0 ? "muted" : value > 0 ? "pos" : "neg";

export default async function AlphaHunter() {
  let result: Awaited<ReturnType<typeof terminal.trendingPools>> | null = null;
  let error = "";
  try { result = await terminal.trendingPools(); }
  catch (e) { error = e instanceof Error ? e.message : "Provider unavailable"; }
  const candidates = (result?.data ?? []).map(pool => ({
    ...pool,
    pulse: calculatePulse({ liquidityUsd: pool.liquidityUsd, volume24hUsd: pool.volume24hUsd, change24hPct: pool.change24hPct }),
  })).filter(pool => pool.pulse.score !== null && pool.pulse.coverage >= 75)
    .sort((a, b) => (b.pulse.score ?? -1) - (a.pulse.score ?? -1));
  return <Shell title="Alpha Hunter" sub="Surface observable pool candidates using transparent liquidity, turnover and momentum signals. Not investment advice or a prediction engine.">
    <section className="card">
      <h2>Observed candidate ranking · {candidates.length}</h2>
      <p className="muted">Candidates require at least 75% metric coverage. Ranking uses the existing Pulse heuristic; no wallet attribution, historical backtest or expected-return estimate is implied.</p>
      {error ? <ErrorState source="GeckoTerminal" error={new Error(error)} /> : candidates.length === 0 ? <Empty>No pools currently meet the minimum data-coverage threshold.</Empty> : <div className="tbl-wrap"><table>
        <thead><tr><th>#</th><th>Pool</th><th>DEX</th><th className="r">Pulse</th><th className="r">Coverage</th><th className="r">Liquidity</th><th className="r">Volume 24h</th><th className="r">24h</th><th>Inspect</th></tr></thead>
        <tbody>{candidates.map((pool, index) => <tr key={pool.address}>
          <td>{index + 1}</td><td>{pool.name}</td><td>{pool.dex ?? "—"}</td><td className="r num">{pool.pulse.score}/100</td><td className="r num">{pool.pulse.coverage}%</td><td className="r num">{usdCompact(pool.liquidityUsd)}</td><td className="r num">{usdCompact(pool.volume24hUsd)}</td><td className={`r num ${tone(pool.change24hPct)}`}>{pct(pool.change24hPct)}</td><td><a href={pool.baseTokenAddress ? "/xray?mint="+encodeURIComponent(pool.baseTokenAddress) : "/dna"}>Inspect ↗</a></td>
        </tr>)}</tbody>
      </table></div>}
      {result && <Provenance meta={result.meta} />}
    </section>
  </Shell>;
}
