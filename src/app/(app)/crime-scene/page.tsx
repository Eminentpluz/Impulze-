import {createGeckoTerminal} from "../../../lib/providers/geckoterminal.ts";
import {loadConfig} from "../../../lib/env.ts";
import {createSolanaRpc} from "../../../lib/providers/solana-rpc.ts";
import {runTokenXRay} from "../../../engines/risk/xray.ts";
import {usdCompact,pct} from "../../../lib/format.ts";
import {Shell,Provenance,ErrorState,Empty} from "../../../components/ui.tsx";
export const dynamic="force-dynamic";
const terminal=createGeckoTerminal(),cfg=loadConfig(),rpc=createSolanaRpc({url:cfg.solanaRpcUrl,isPublicDefault:cfg.solanaRpcIsPublicDefault});
export default async function CrimeScene({searchParams}:{searchParams:Promise<{mint?:string}>}){
  const mint=((await searchParams).mint??"").trim();
  let result:Awaited<ReturnType<typeof terminal.trendingPools>>|null=null,error="",xray:Awaited<ReturnType<typeof runTokenXRay>>|null=null;
  try{result=mint?await terminal.tokenPools(mint):await terminal.trendingPools();}catch(e){error=e instanceof Error?e.message:"Provider unavailable";}
  if(mint)xray=await runTokenXRay(rpc,mint);
  const rows=(result?.data??[]).map(p=>({...p,turnover:p.liquidityUsd&&p.volume24hUsd?p.volume24hUsd/p.liquidityUsd:null}))
    .filter(p=>Math.abs(p.change24hPct??0)>=30||(p.turnover??0)>=10)
    .sort((a,b)=>Math.abs(b.change24hPct??0)-Math.abs(a.change24hPct??0));
  return <Shell title="Market Crime Scene" sub="Investigative leads from unusual market conditions. Signals are not proof of misconduct.">
    <section className="card"><h2>Investigate a token or scan trending pools</h2>
      <form method="get" className="row"><input name="mint" type="text" defaultValue={mint} placeholder="Optional Solana token mint" aria-label="Token mint" spellCheck={false}/><button className="btn" type="submit">Investigate</button>{mint&&<a className="btn ghost" href="/crime-scene">Market scan</a>}</form>
      <p className="muted">Leads use provider-reported 24h momentum (absolute change ≥30%) or turnover (≥10×). No wallet coordination, fraud or criminal activity is inferred.</p>
      {error?<ErrorState source="GeckoTerminal" error={new Error(error)}/>:rows.length===0?<Empty>No pools currently meet the configured anomaly thresholds.</Empty>:<div className="tbl-wrap"><table><thead><tr><th>Pool</th><th>DEX</th><th>Observed lead</th><th className="r">Liquidity</th><th className="r">Volume</th><th className="r">24h</th><th>Inspect</th></tr></thead><tbody>
        {rows.map(p=><tr key={p.address}><td>{p.name}</td><td>{p.dex??"—"}</td><td>{Math.abs(p.change24hPct??0)>=30?"High 24h movement":"High turnover"}</td><td className="r num">{usdCompact(p.liquidityUsd)}</td><td className="r num">{usdCompact(p.volume24hUsd)}</td><td className={`r num ${p.change24hPct===null||p.change24hPct===0?"muted":p.change24hPct>0?"pos":"neg"}`}>{pct(p.change24hPct)}</td><td><a href={"/time-machine?pool="+encodeURIComponent(p.address)}>History ↗</a></td></tr>)}
      </tbody></table></div>}
      {result&&<Provenance meta={result.meta}/>}
      {mint&&xray&&<div className="card"><h3>On-chain mint authority evidence</h3>{xray.ok?<><p className="muted">Independent Solana RPC account inspection. This is one evidence source, not a complete rug-check.</p><ul>{xray.report.checks.map(check=><li key={check.id}><strong>{check.label}: {check.status}</strong> · {check.evidence}</li>)}</ul><Provenance meta={xray.meta}/></>:<p className="muted">Authority scan unavailable: {xray.message}</p>}</div>}
    </section>
  </Shell>;
}
