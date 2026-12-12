import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { usdCompact, pct } from "../../../lib/format.ts";
import { Shell, Provenance, ErrorState } from "../../../components/ui.tsx";

export const dynamic = "force-dynamic";
const terminal = createGeckoTerminal();

export default async function PulseRadar() {
  let result: Awaited<ReturnType<typeof terminal.trendingPools>> | null = null;
  let error = "";
  try {
    result = await terminal.trendingPools();
  } catch (e) {
    error = e instanceof Error ? e.message : "Provider unavailable";
  }

  const rows = (result?.data ?? []).map((pool) => {
    const turnover = pool.liquidityUsd && pool.volume24hUsd
      ? pool.volume24hUsd / pool.liquidityUsd
      : 0;
    const liquidityScore = Math.min(30, ((pool.liquidityUsd ?? 0) / 100000) * 5);
    const turnoverScore = Math.min(20, turnover * 2);
    const momentumScore = Math.min(30, Math.max(0, pool.change24hPct ?? 0) / 10);
    const activityScore = 20;
    const score = Math.max(0, Math.min(100, Math.round(
      liquidityScore + turnoverScore + momentumScore + activityScore
    )));
    return { ...pool, turnover, score };
  }).sort((a, b) => b.score - a.score);

  return (
    <Shell title="Pulse Radar" sub="Discover observed Solana market activity and compare emerging pools.">
      <section className="card">
        <h2>Observed pools · {rows.length}</h2>
        <p className="muted">Heuristic sorting aid using listed liquidity, turnover and 24h momentum. Not a prediction or investment rating.</p>
        {error ? <ErrorState source="GeckoTerminal" error={new Error(error)} /> : (
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>Rank</th><th>Pool</th><th>DEX</th><th className="r">Pulse</th><th className="r">Liquidity</th><th className="r">Volume 24h</th><th className="r">24h</th><th>Investigate</th></tr></thead>
              <tbody>{rows.map((pool, index) => (
                <tr key={pool.address}>
                  <td>{index + 1}</td><td>{pool.name}</td><td>{pool.dex ?? "—"}</td>
                  <td className="r num">{pool.score}/100</td>
                  <td className="r num">{usdCompact(pool.liquidityUsd)}</td>
                  <td className="r num">{usdCompact(pool.volume24hUsd)}</td>
                  <td className="r num">{pct(pool.change24hPct)}</td>
                  <td><a href={pool.baseTokenAddress ? "/xray?mint=" + encodeURIComponent(pool.baseTokenAddress) : "/dna"}>Open X-Ray ↗</a></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        {result && <Provenance meta={result.meta} />}
      </section>
    </Shell>
  );
}
