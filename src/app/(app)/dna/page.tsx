import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { fingerprintPool } from "../../../engines/market/token-dna.ts";
import { usdCompact } from "../../../lib/format.ts";
import { dedupeTokenPools, tokenDiscoveryStats } from "../../../radar/token-discovery.ts";
import { Shell,Provenance,ErrorState,Empty } from "../../../components/ui.tsx";
export const dynamic="force-dynamic";
const terminal=createGeckoTerminal();
const changeClass=(v:number|null)=>v===null||v===0?"muted":v>0?"pos":"neg";
const title=(value:string)=>value.replaceAll("-"," ").replace(/\b\w/g,c=>c.toUpperCase());
export default async function TokenDNA({searchParams}:{searchParams:Promise<{mint?:string}>}) {
  const mint=((await searchParams).mint??"").trim();
  let r:Awaited<ReturnType<typeof terminal.trendingPools>>|null=null,error="";
  try { r=mint?await terminal.tokenPools(mint):await terminal.trendingPools(); }
  catch(e) { error=e instanceof Error?e.message:"Provider unavailable"; }
  const observed=r?.data??[];
  const tokenPools=dedupeTokenPools(observed);
  const counts=tokenDiscoveryStats(observed,tokenPools);
  const rows=tokenPools.map(pool=>({...pool,fingerprint:fingerprintPool(pool)}));
  return <Shell title="Token DNA" sub="Build an evidence-backed behavioural fingerprint from observed liquidity, volume and price movement.">
    <section className="card">
      <h2>{mint?"Token pool fingerprints":"Trending token fingerprints"} · {rows.length} tokens</h2>
      {!mint&&<p className="muted">Showing {counts.tokensDiscovered} unique tokens from {counts.poolsObserved} observed pools. {counts.poolsWithoutMint} pools had no resolvable base-token mint and are tracked separately.</p>}
      <form method="get" className="row" style={{marginBottom:12}}>
        <input name="mint" type="text" defaultValue={mint} placeholder="Paste Solana token mint address" aria-label="Solana token mint" spellCheck={false}/>
        <button className="btn" type="submit">Analyse token</button>
        {mint&&<a className="btn ghost" href="/dna">Trending pools</a>}
      </form>
      <p className="muted">Each fingerprint describes a provider-reported pool snapshot. Confidence is metric availability, not confidence in future performance, token safety or wallet behaviour. A token can have multiple pools.</p>
      {error?<ErrorState source="GeckoTerminal" error={new Error(error)}/>:rows.length===0?<Empty>{mint?"No Solana pools were returned for this mint.":"No trending pools returned."}</Empty>:<div className="tbl-wrap"><table>
        <thead><tr><th>Pair</th><th>Activity</th><th>Momentum</th><th>Liquidity depth</th><th className="r">Turnover</th><th className="r">Coverage</th><th>Evidence</th></tr></thead>
        <tbody>{rows.map(p=><tr key={p.address}>
          <td><strong>{p.name}</strong><div className="muted">{p.dex??"DEX unknown"} · {usdCompact(p.liquidityUsd)} liquidity</div></td>
          <td>{title(p.fingerprint.activity)}</td><td className={changeClass(p.change24hPct)}>{title(p.fingerprint.momentum)}</td><td>{title(p.fingerprint.liquidityDepth)}</td>
          <td className="r num">{p.fingerprint.turnover===null?"n/a":p.fingerprint.turnover.toFixed(2)+"×"}</td>
          <td className="r num">{p.fingerprint.dataCoverage}%</td>
          <td><a href={p.baseTokenAddress?"/xray?mint="+encodeURIComponent(p.baseTokenAddress):"/radar"}>Inspect ↗</a><details><summary>Signals</summary><ul>{p.fingerprint.evidence.map(item=><li key={item}>{item}</li>)}</ul>{p.fingerprint.labels.map(label=><span className="pill mid" key={label}>{label}</span>)}</details></td>
        </tr>)}</tbody>
      </table></div>}
      {r&&<Provenance meta={r.meta}/>}
    </section>
  </Shell>;
}
