import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { usdCompact, pct } from "../../../lib/format.ts";
import { Shell, Provenance, ErrorState } from "../../../components/ui.tsx";
export const dynamic="force-dynamic";
const terminal=createGeckoTerminal();
export default async function PulseRadar(){
 let result: any=null,error="";
 try{result=await terminal.trendingPools();}catch(e){error=e instanceof Error?e.message:"Provider unavailable";}
 const rows=(result?.data??[]).map((p:any)=>{const turnover=p.liquidityUsd&&p.volume24hUsd?p.volume24hUsd/p.liquidityUsd:0;const score=Math.max(0,Math.min(100,Math.round(Math.min(30,(p.liquidityUsd??0)/100000*5)+Math.min(20,turnover*2)+Math.min(30,Math.max(0,(p.change24hPct??0))/10)+20))));return {...p,turnover,score};}).sort((a:any,b:any)=>b.score-a.score);
 return <Shell title="Pulse Radar" sub="Discover observed Solana market activity and compare emerging pools."><section className="card"><h2>Observed pools · {rows.length}</h2><p className="muted">Heuristic sorting aid using listed liquidity, turnover and 24h momentum. Not a prediction or investment rating.</p>{error?<ErrorState source="GeckoTerminal" error={new Error(error)}/>:<div className="tbl-wrap"><table><thead><tr><th>Rank</th><th>Pool</th><th>DEX</th><th className="r">Pulse</th><th className="r">Liquidity</th><th className="r">Volume 24h</th><th className="r">24h</th><th>Investigate</th></tr></thead><tbody>{rows.map((p:any,i:number)=><tr key={p.address}><td>{i+1}</td><td>{p.name}</td><td>{p.dex??"—"}</td><td className="r num">{p.score}/100</td><td className="r num">{usdCompact(p.liquidityUsd)}</td><td className="r num">{usdCompact(p.volume24hUsd)}</td><td className="r num">{pct(p.change24hPct)}</td><td><a href={p.baseTokenAddress?"/xray?mint="+encodeURIComponent(p.baseTokenAddress):"/dna"}>Open X-Ray ↗</a></td></tr>)}</tbody></table></div>}{result&&<Provenance meta={result.meta}/>}</section></Shell>;
}