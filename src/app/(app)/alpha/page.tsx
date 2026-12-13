import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { calculatePulse } from "../../../radar/pulse-score.ts";
import { usdCompact,pct } from "../../../lib/format.ts";
import { Shell,Provenance,ErrorState,Empty } from "../../../components/ui.tsx";
export const dynamic="force-dynamic";
const terminal=createGeckoTerminal();
const tone=(v:number|null)=>v===null||v===0?"muted":v>0?"pos":"neg";
export default async function AlphaHunter(){
  const [newResponse,trendingResponse]=await Promise.allSettled([terminal.newPools(),terminal.trendingPools()]);
  const newResult=newResponse.status==="fulfilled"?newResponse.value:null;
  const trendingResult=trendingResponse.status==="fulfilled"?trendingResponse.value:null;
  const errors=[newResponse,trendingResponse].filter((r):r is PromiseRejectedResult=>r.status==="rejected").map(r=>r.reason instanceof Error?r.reason.message:"Provider unavailable");
  const seen=new Set<string>();
  const sourcePools=[
    ...(newResult?.data??[]).map(pool=>({...pool,isNew:true})),
    ...(trendingResult?.data??[]).map(pool=>({...pool,isNew:false})),
  ].filter(pool=>{if(seen.has(pool.address))return false;seen.add(pool.address);return true;});
  const candidates=sourcePools.map(pool=>({...pool,pulse:calculatePulse({liquidityUsd:pool.liquidityUsd,volume24hUsd:pool.volume24hUsd,change24hPct:pool.change24hPct})}))
    .filter(pool=>pool.pulse.score!==null&&pool.pulse.coverage>=75)
    .sort((a,b)=>(b.pulse.score??-1)-(a.pulse.score??-1));
  return <Shell title="Alpha Hunter" sub="Discover newly observed and trending Solana pools using transparent liquidity, turnover and momentum signals. Not a prediction engine.">
    <section className="card"><h2>Observed candidates · {candidates.length}</h2>
      <p className="muted">New-pool and trending-pool observations are combined and deduplicated. Candidates require at least 75% Pulse metric coverage. Ranking is heuristic and does not imply expected returns or wallet accumulation.</p>
      {errors.length>0&&<div className="banner">One data feed failed: {errors.join("; ")}. Results below include only successful feeds.</div>}
      {candidates.length===0?<Empty>No pools currently meet the minimum data-coverage threshold.</Empty>:<div className="tbl-wrap"><table><thead><tr><th>#</th><th>Pool</th><th>Discovery</th><th>DEX</th><th className="r">Pulse</th><th className="r">Coverage</th><th className="r">Liquidity</th><th className="r">Volume 24h</th><th className="r">24h</th><th>Inspect</th></tr></thead><tbody>
        {candidates.map((pool,i)=><tr key={pool.address}><td>{i+1}</td><td>{pool.name}</td><td>{pool.isNew?"New pool":"Trending"}</td><td>{pool.dex??"—"}</td><td className="r num">{pool.pulse.score}/100</td><td className="r num">{pool.pulse.coverage}%</td><td className="r num">{usdCompact(pool.liquidityUsd)}</td><td className="r num">{usdCompact(pool.volume24hUsd)}</td><td className={`r num ${tone(pool.change24hPct)}`}>{pct(pool.change24hPct)}</td><td><a href={pool.baseTokenAddress?"/xray?mint="+encodeURIComponent(pool.baseTokenAddress):"/dna"}>Inspect ↗</a></td></tr>)}
      </tbody></table></div>}
      {newResult&&<Provenance meta={newResult.meta}/ >}{trendingResult&&<Provenance meta={trendingResult.meta}/>}
    </section>
  </Shell>;
}
