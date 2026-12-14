import {createGeckoTerminal} from "../../../lib/providers/geckoterminal.ts";
import {estimateBuyImpact} from "../../../engines/simulation/what-if.ts";
import {buildScenarioMatrix} from "../../../engines/simulation/scenario-matrix.ts";
import {usdCompact} from "../../../lib/format.ts";
import {Shell,Provenance,ErrorState,Empty} from "../../../components/ui.tsx";
export const dynamic="force-dynamic";
const terminal=createGeckoTerminal();
const money=(v:number)=>"$"+v.toLocaleString("en-US",{maximumFractionDigits:2});
export default async function WhatIf({searchParams}:{searchParams:Promise<{mint?:string;trade?:string;liquidity_reduction?:string}>}){
  const params=await searchParams,mint=(params.mint??"").trim();
  const tradeRaw=Number(params.trade??"10000"),trade=Number.isFinite(tradeRaw)&&tradeRaw>0?Math.min(tradeRaw,100_000_000):10_000;
  const shockRaw=Number(params.liquidity_reduction??"0"),reduction=Number.isFinite(shockRaw)?Math.min(90,Math.max(0,shockRaw)):0;
  let result:Awaited<ReturnType<typeof terminal.tokenPools>>|null=null,error="";
  if(mint){try{result=await terminal.tokenPools(mint);}catch(e){error=e instanceof Error?e.message:"Provider unavailable";}}
  const pool=[...(result?.data??[])].sort((a,b)=>(b.liquidityUsd??0)-(a.liquidityUsd??0))[0]??null;
  const baseline=pool?.liquidityUsd&&pool.liquidityUsd>0?estimateBuyImpact(pool.liquidityUsd,trade):null;
  const shocked=baseline?estimateBuyImpact(baseline.liquidityUsd*(1-reduction/100),trade):null;
  const matrix=pool?.liquidityUsd&&pool.liquidityUsd>0?buildScenarioMatrix(pool.liquidityUsd,trade):[];
  return <Shell title="What If Simulator" sub="Compare trade sizes and liquidity shocks against observed Solana pool depth. Estimates are indicative, not executable quotes.">
    <section className="card"><h2>AMM impact scenario</h2>
      <form method="get" className="row">
        <input name="mint" type="text" defaultValue={mint} placeholder="Paste Solana token mint address" aria-label="Token mint" spellCheck={false}/>
        <input name="trade" type="text" defaultValue={String(trade)} placeholder="Base trade size in USD" aria-label="Base trade size in USD"/>
        <input name="liquidity_reduction" type="text" defaultValue={String(reduction)} placeholder="Liquidity reduction %" aria-label="Liquidity reduction percentage"/>
        <button className="btn" type="submit">Run scenario</button>
      </form>
      {!mint&&<p className="muted">Enter a token mint to load its most liquid indexed GeckoTerminal pool and model a buy-side trade.</p>}
      {error&&<ErrorState source="GeckoTerminal" error={new Error(error)}/>}
      {mint&&!error&&!pool&&<Empty>No pool with reported liquidity was returned for this mint.</Empty>}
      {pool&&baseline&&shocked&&<>
        <div className="grid3" style={{marginTop:16}}>
          <div className="card"><span className="muted">Selected pool liquidity</span><h2>{usdCompact(pool.liquidityUsd)}</h2><p className="muted">{pool.name} · {pool.dex??"DEX not reported"}</p></div>
          <div className="card"><span className="muted">Base trade size</span><h2>{money(trade)}</h2></div>
          <div className="card"><span className="muted">Selected liquidity shock</span><h2>{reduction.toFixed(0)}%</h2></div>
        </div>
        <div className="grid3">
          <div className="card"><span className="muted">Baseline estimated impact</span><h2>{baseline.estimatedPostTradePriceImpactPct.toFixed(2)}%</h2><p className="muted">Current reported liquidity</p></div>
          <div className="card"><span className="muted">After selected shock</span><h2 className="warn">{shocked.estimatedPostTradePriceImpactPct.toFixed(2)}%</h2><p className="muted">{money(shocked.liquidityUsd)} remaining TVL</p></div>
          <div className="card"><span className="muted">Impact increase</span><h2 className="warn">+{(shocked.estimatedPostTradePriceImpactPct-baseline.estimatedPostTradePriceImpactPct).toFixed(2)} pts</h2><p className="muted">Modelled difference</p></div>
        </div>
        <h3>Scenario comparison matrix</h3>
        <p className="muted">Each cell shows estimated buy-side price impact for a trade size relative to your base trade, under a liquidity reduction. The matrix uses the same observed TVL and simplified constant-product assumption.</p>
        <div className="tbl-wrap"><table><thead><tr><th>Liquidity reduction</th><th className="r">0.25× trade</th><th className="r">0.5× trade</th><th className="r">1× trade</th><th className="r">2× trade</th></tr></thead><tbody>
          {[0,25,50,75].map(shock=><tr key={shock}><td>{shock}%</td>{[0.25,0.5,1,2].map(multiple=>{const cell=matrix.find(v=>v.liquidityReductionPct===shock&&v.tradeMultiple===multiple);return <td key={multiple} className="r num">{cell?cell.estimatedPostTradePriceImpactPct.toFixed(2)+"%":"—"}</td>;})}</tr>)}
        </tbody></table></div>
        <p className="muted">Model: constant-product AMM, approximating quote-side reserves as 50% of reported total TVL. Buy-side only. Excludes fees, routing, concentrated liquidity, actual reserve composition and execution conditions. Not a sell-off forecast, portfolio simulation or trading quote.</p>
        {result&&<Provenance meta={result.meta}/>}
      </>}
    </section>
  </Shell>;
}
