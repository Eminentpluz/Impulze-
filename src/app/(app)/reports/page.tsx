import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { calculatePulse } from "../../../radar/pulse-score.ts";
import { usdCompact,pct } from "../../../lib/format.ts";
import { Shell,Provenance,ErrorState,Empty } from "../../../components/ui.tsx";
export const dynamic="force-dynamic";
const terminal=createGeckoTerminal();
export default async function Reports(){
  let result:Awaited<ReturnType<typeof terminal.trendingPools>>|null=null,error="";
  try{result=await terminal.trendingPools();}catch(e){error=e instanceof Error?e.message:"Provider unavailable";}
  const rows=(result?.data??[]).map(pool=>({...pool,pulse:calculatePulse({liquidityUsd:pool.liquidityUsd,volume24hUsd:pool.volume24hUsd,change24hPct:pool.change24hPct})})).sort((a,b)=>(b.pulse.score??-1)-(a.pulse.score??-1)).slice(0,20);
  return <Shell title="Media & Reports" sub="Generate an evidence-linked daily market pulse from observed Solana DEX pools.">
    <section className="card"><div className="row" style={{justifyContent:"space-between"}}><h2>Daily Pulse Report</h2><div className="row"><a className="btn ghost" href="/api/v1/reports/daily">JSON ↗</a><a className="btn" href="/api/v1/reports/daily?format=csv">Export CSV ↗</a></div></div>
      {error?<ErrorState source="GeckoTerminal" error={new Error(error)}/>:rows.length===0?<Empty>No market observations are available for this report.</Empty>:<>
        <p className="muted">Top {rows.length} observed pools ranked by transparent Pulse Score. This report is generated from the current provider response and is not a historical snapshot or investment recommendation.</p>
        <div className="tbl-wrap"><table><thead><tr><th>#</th><th>Pool</th><th>DEX</th><th className="r">Pulse</th><th className="r">Coverage</th><th className="r">Liquidity</th><th className="r">Volume 24h</th><th className="r">24h</th></tr></thead><tbody>
          {rows.map((p,i)=><tr key={p.address}><td>{i+1}</td><td>{p.name}</td><td>{p.dex??"—"}</td><td className="r num">{p.pulse.score??"—"}</td><td className="r num">{p.pulse.coverage}%</td><td className="r num">{usdCompact(p.liquidityUsd)}</td><td className="r num">{usdCompact(p.volume24hUsd)}</td><td className={`r num ${p.change24hPct===null||p.change24hPct===0?"muted":p.change24hPct>0?"pos":"neg"}`}>{pct(p.change24hPct)}</td></tr>)}
        </tbody></table></div>
      </>}
      {result&&<Provenance meta={result.meta}/>}
      <p className="muted">Available now: live daily report and CSV/JSON export. Permanent share links, image cards, AI-written posts, scheduled delivery and social publishing still require storage and integration credentials.</p>
    </section>
  </Shell>;
}
