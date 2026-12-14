import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { discoverAlphaCandidates } from "../../../radar/pool-intelligence.ts";
import { usdCompact,pct } from "../../../lib/format.ts";
import { Shell,Provenance,Empty } from "../../../components/ui.tsx";
export const dynamic="force-dynamic";
const terminal=createGeckoTerminal();
const tone=(v:number|null)=>v===null||v===0?"muted":v>0?"pos":"neg";
export default async function AlphaHunter(){
  const [newResponse,trendingResponse]=await Promise.allSettled([terminal.newPools(),terminal.trendingPools()]);
  const newResult=newResponse.status==="fulfilled"?newResponse.value:null;
  const trendingResult=trendingResponse.status==="fulfilled"?trendingResponse.value:null;
  const errors=[newResponse,trendingResponse].filter((r):r is PromiseRejectedResult=>r.status==="rejected").map(r=>r.reason instanceof Error?r.reason.message:"Provider unavailable");
  const candidates=discoverAlphaCandidates(newResult?.data??[],trendingResult?.data??[]);
  return <Shell title="Alpha Hunter" sub="Find newly observed Solana pools with measurable early market activity. Discovery is separated from Pulse Radar rankings and is not a prediction engine.">
    <section className="card"><h2>Qualified discoveries · {candidates.length}</h2>
      <p className="muted">New-pool feed observations are prioritised and deduplicated against trending pools. Candidates require at least 75% Pulse metric coverage. Scores are heuristic and do not imply expected returns or wallet accumulation.</p>
      {errors.length>0&&<div className="banner">A data feed failed: {errors.join("; ")}. Results include successful feeds only.</div>}
      {candidates.length===0?<Empty>No pools currently meet the minimum data-coverage threshold.</Empty>:<div className="tbl-wrap"><table><thead><tr><th>#</th><th>Pool</th><th>Discovery</th><th>DEX</th><th className="r">Pulse</th><th className="r">Coverage</th><th className="r">Liquidity</th><th className="r">Volume 24h</th><th className="r">24h</th><th>Inspect</th></tr></thead><tbody>
        {candidates.map((pool,i)=><tr key={pool.address}><td>{i+1}</td><td>{pool.name}</td><td>{pool.discoverySource==="new-pool-feed"?"New pool":"Trending fallback"}</td><td>{pool.dex??"—"}</td><td className="r num">{pool.pulse.score}/100</td><td className="r num">{pool.pulse.coverage}%</td><td className="r num">{usdCompact(pool.liquidityUsd)}</td><td className="r num">{usdCompact(pool.volume24hUsd)}</td><td className={`r num ${tone(pool.change24hPct)}`}>{pct(pool.change24hPct)}</td><td><a href={pool.baseTokenAddress?"/xray?mint="+encodeURIComponent(pool.baseTokenAddress):"/dna"}>Inspect ↗</a></td></tr>)}
      </tbody></table></div>}
      {newResult&&<Provenance meta={newResult.meta}/>}{trendingResult&&<Provenance meta={trendingResult.meta}/>}
    </section>
  </Shell>;
}
