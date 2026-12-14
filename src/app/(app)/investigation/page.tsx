import {createGeckoTerminal} from "../../../lib/providers/geckoterminal.ts";
import {loadConfig} from "../../../lib/env.ts";
import {createAnthropic} from "../../../lib/providers/anthropic.ts";
import {createSolanaRpc} from "../../../lib/providers/solana-rpc.ts";
import {runTokenXRay} from "../../../engines/risk/xray.ts";
import {usdCompact,pct} from "../../../lib/format.ts";
import {Shell,Provenance,ErrorState,Empty} from "../../../components/ui.tsx";
export const dynamic="force-dynamic";
const terminal=createGeckoTerminal(),cfg=loadConfig(),rpc=createSolanaRpc({url:cfg.solanaRpcUrl,isPublicDefault:cfg.solanaRpcIsPublicDefault});
export default async function Investigation({searchParams}:{searchParams:Promise<{mint?:string;question?:string}>}){
  const params=await searchParams,mint=(params.mint??"").trim(),question=(params.question??"").trim().slice(0,2000);
  let result:Awaited<ReturnType<typeof terminal.trendingPools>>|null=null,error="";
  try{result=mint?await terminal.tokenPools(mint):await terminal.trendingPools();}catch(e){error=e instanceof Error?e.message:"Provider unavailable";}
  const rows=result?.data??[],leader=[...rows].sort((a,b)=>(b.volume24hUsd??0)-(a.volume24hUsd??0))[0];
  const xray=mint?await runTokenXRay(rpc,mint):null;
  let aiSummary="",aiError="";
  if(cfg.anthropicApiKey&&leader){
    try{
      const evidence={mint:mint||null,observedPoolCount:rows.length,pools:rows.slice(0,10).map(p=>({name:p.name,dex:p.dex,liquidityUsd:p.liquidityUsd,volume24hUsd:p.volume24hUsd,change24hPct:p.change24hPct,priceUsd:p.priceUsd})),authorityChecks:xray?.ok?xray.report.checks.map(c=>({label:c.label,status:c.status,evidence:c.evidence})):null};
      const ai=await createAnthropic(cfg.anthropicApiKey,cfg.anthropicModel).summarizeEvidence(evidence,question);
      aiSummary=ai.data;
    }catch(e){aiError=e instanceof Error?e.message:"AI provider unavailable";}
  }
  return <Shell title="AI Investigation" sub="Evidence-first investigation from live market and on-chain observations.">
    <section className="card"><h2>Investigation brief</h2>
      <form method="get" className="col"><input name="mint" type="text" defaultValue={mint} placeholder="Optional Solana token mint" aria-label="Token mint" spellCheck={false}/><textarea name="question" defaultValue={question} maxLength={2000} rows={3} placeholder="Ask a research question about the observed market or token evidence…" aria-label="Natural-language research question"/><div className="row"><button className="btn" type="submit">Investigate evidence</button>{(mint||question)&&<a className="btn ghost" href="/investigation">Market brief</a>}{mint&&<a className="btn ghost" href={"/api/v1/reports/investigation?mint="+encodeURIComponent(mint)}>Export evidence report JSON ↗</a>}</div></form>
      {error?<ErrorState source="GeckoTerminal" error={new Error(error)}/>:!leader?<Empty>No provider observations available for this investigation.</Empty>:<>
        <p>Impulze currently observes <strong>{rows.length}</strong> GeckoTerminal Solana pools in this response. The highest reported 24h volume belongs to <strong>{leader.name}</strong> at <strong>{usdCompact(leader.volume24hUsd)}</strong>, with listed liquidity of <strong>{usdCompact(leader.liquidityUsd)}</strong> and reported 24h price change of <strong>{pct(leader.change24hPct)}</strong>.</p>
        <div className="tbl-wrap"><table><thead><tr><th>Observed pool</th><th>DEX</th><th className="r">Liquidity</th><th className="r">Volume</th><th className="r">24h</th></tr></thead><tbody>{rows.slice(0,10).map(p=><tr key={p.address}><td>{p.name}</td><td>{p.dex??"—"}</td><td className="r num">{usdCompact(p.liquidityUsd)}</td><td className="r num">{usdCompact(p.volume24hUsd)}</td><td className={`r num ${p.change24hPct===null||p.change24hPct===0?"muted":p.change24hPct>0?"pos":"neg"}`}>{pct(p.change24hPct)}</td></tr>)}</tbody></table></div>
      </>}
      {result&&<Provenance meta={result.meta}/>}
      {mint&&xray&&<div className="card"><h3>On-chain authority evidence</h3>{xray.ok?<><ul>{xray.report.checks.map(check=><li key={check.id}><strong>{check.label}: {check.status}</strong> · {check.evidence}</li>)}</ul><Provenance meta={xray.meta}/><p className="muted">Authority checks do not test sellability, liquidity locks, holder distribution, creator history or coordinated wallets.</p></>:<p className="muted">Authority scan unavailable: {xray.message}</p>}</div>}
      <div className="card"><h3>AI analysis</h3>{aiSummary?<p style={{whiteSpace:"pre-wrap"}}>{aiSummary}</p>:aiError?<p className="warn">Claude analysis failed: {aiError}. The deterministic evidence brief above remains available.</p>:<p className="muted">AI narrative generation is not configured on this deployment. Add server-side ANTHROPIC_API_KEY to enable Claude analysis. The evidence brief above remains deterministic.</p>}</div>
      <p className="muted">Evidence sources: GeckoTerminal and Solana RPC. AI output is limited to supplied evidence and your research question, and may still be wrong; verify important findings independently. No fraud or criminal conduct is inferred from market movement alone.</p>
    </section>
  </Shell>;
}
