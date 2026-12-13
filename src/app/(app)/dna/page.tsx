import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { usdCompact,pct } from "../../../lib/format.ts";
import { Shell,Provenance,ErrorState,Empty } from "../../../components/ui.tsx";
export const dynamic="force-dynamic";
const terminal=createGeckoTerminal();
const changeClass=(v:number|null)=>v===null||v===0?"muted":v>0?"pos":"neg";

export default async function TokenDNA({searchParams}:{searchParams:Promise<{mint?:string}>}) {
  const mint=((await searchParams).mint??"").trim();
  let r:Awaited<ReturnType<typeof terminal.trendingPools>>|null=null,error="";
  try { r=mint?await terminal.tokenPools(mint):await terminal.trendingPools(); }
  catch(e) { error=e instanceof Error?e.message:"Provider unavailable"; }
  const rows=r?.data??[];
  return <Shell title="Token DNA" sub="Build a transparent market profile from observed liquidity, volume and price behaviour.">
    <section className="card">
      <h2>{mint?"Token pool fingerprint":"Trending pool fingerprints"}</h2>
      <form method="get" className="row" style={{marginBottom:12}}>
        <input name="mint" type="text" defaultValue={mint} placeholder="Paste Solana token mint address" aria-label="Solana token mint" spellCheck={false}/>
        <button className="btn" type="submit">Analyse token</button>
        {mint&&<a className="btn ghost" href="/dna">Trending pools</a>}
      </form>
      <p className="muted">Turnover is reported 24h volume divided by listed pool liquidity. These are pool-level observations, not wallet or contract-risk assessments. A token can have multiple pools; this view lists pools returned by the provider.</p>
      {error?<ErrorState source="GeckoTerminal" error={new Error(error)}/>:rows.length===0?<Empty>{mint?"No Solana pools were returned for this mint.":"No trending pools returned."}</Empty>:<div className="tbl-wrap"><table>
        <thead><tr><th>Pair</th><th>DEX</th><th className="r">Liquidity</th><th className="r">Volume</th><th className="r">Turnover</th><th className="r">24h momentum</th><th>Data</th></tr></thead>
        <tbody>{rows.map(p=><tr key={p.address}><td>{p.name}</td><td>{p.dex??"—"}</td><td className="r num">{usdCompact(p.liquidityUsd)}</td><td className="r num">{usdCompact(p.volume24hUsd)}</td><td className="r num">{p.liquidityUsd&&p.volume24hUsd?(p.volume24hUsd/p.liquidityUsd).toFixed(2)+"×":"n/a"}</td><td className={`r num ${changeClass(p.change24hPct)}`}>{pct(p.change24hPct)}</td><td><a href={p.baseTokenAddress?"/xray?mint="+encodeURIComponent(p.baseTokenAddress):"/radar"}>Inspect</a></td></tr>)}</tbody>
      </table></div>}
      {r&&<Provenance meta={r.meta}/>}
    </section>
  </Shell>;
}
