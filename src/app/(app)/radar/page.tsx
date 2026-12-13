import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { usdCompact, pct } from "../../../lib/format.ts";
import { Shell, Provenance, ErrorState } from "../../../components/ui.tsx";
import { calculatePulse } from "../../../radar/pulse-score.ts";

export const dynamic = "force-dynamic";
const terminal = createGeckoTerminal();
const changeClass = (v: number | null) => v === null || v === 0 ? "muted" : v > 0 ? "pos" : "neg";

export default async function PulseRadar() {
  let result: Awaited<ReturnType<typeof terminal.trendingPools>> | null = null;
  let error = "";
  try {
    result = await terminal.trendingPools();
  } catch (e) {
    error = e instanceof Error ? e.message : "Provider unavailable";
  }

  const rows = (result?.data ?? []).map((pool) => ({
    ...pool,
    pulse: calculatePulse({
      liquidityUsd: pool.liquidityUsd,
      volume24hUsd: pool.volume24hUsd,
      change24hPct: pool.change24hPct,
    }),
  })).sort((a, b) => (b.pulse.score ?? -1) - (a.pulse.score ?? -1));

  return (
    <Shell title="Pulse Radar" sub="Discover observed Solana market activity and compare emerging pools.">
      <section className="card">
        <h2>Observed pools · {rows.length}</h2>
        <p className="muted">Pulse is a transparent 0–100 heuristic from reported liquidity (30%), volume-to-liquidity turnover (20%) and positive 24h momentum (30%). Missing inputs are excluded and remaining weights are renormalised. It is not a prediction or investment rating.</p>
        {error ? <ErrorState source="GeckoTerminal" error={new Error(error)} /> : (
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>Rank</th><th>Pool</th><th>DEX</th><th className="r">Pulse</th><th className="r">Coverage</th><th className="r">Liquidity</th><th className="r">Volume 24h</th><th className="r">24h</th><th>Investigate</th></tr></thead>
              <tbody>{rows.map((pool, index) => (
                <tr key={pool.address}>
                  <td>{index + 1}</td><td>{pool.name}</td><td>{pool.dex ?? "—"}</td>
                  <td className="r num">{pool.pulse.score === null ? "—" : `${pool.pulse.score}/100`}</td>
                  <td className="r num">{pool.pulse.coverage}%</td>
                  <td className="r num">{usdCompact(pool.liquidityUsd)}</td>
                  <td className="r num">{usdCompact(pool.volume24hUsd)}</td>
                  <td className={`r num ${changeClass(pool.change24hPct)}`}>{pct(pool.change24hPct)}</td>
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
