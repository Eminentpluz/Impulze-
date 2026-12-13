import {createGeckoTerminal} from "../../../lib/providers/geckoterminal.ts";
import {estimateBuyImpact} from "../../../engines/simulation/what-if.ts";
import {usdCompact} from "../../../lib/format.ts";
import {Shell,Provenance,ErrorState} from "../../../components/ui.tsx";
export const dynamic="force-dynamic";
const terminal=createGeckoTerminal();
const money=(v:number)=>"$"+v.toLocaleString("en-US",{maximumFractionDigits:2});
export default async function WhatIf({searchParams}:{searchParams:Promise<{mint?:string;trade?:string;liquidity_reduction?:string}>}){
  const params=await searchParams,mint=(params.mint??"").trim();
  const tradeRaw=Number(params.trade??"10000"),trade=Number.isFinite(tradeRaw)&&tradeRaw>0?Math.min(tradeRaw,100_000_000):10_000;
  const shockRaw=Number(params.liquidity_reduction??"0"),reduction=Number.isFinite(shockRaw)?Math.min(90,Math.max(0,shockRaw)):0;
  let result:Awaited<ReturnType<typeof terminal.tokenPools>>|null=null,error="";
  if(mint){try{result=await terminal.tokenPools(mint);}catch(e){error=e instanceof Error?e.message:"Provider unavailable";}}
  const pool=result?.data?.[0]??null;
  const baseline=pool?.liquidityUsd&&pool.liquidityUsd>0?estimateBuyImpact(pool.liquidityUsd,trade):null;
  const shocked=baseline?estimateBuyImpact(baseline.liquidityUsd*(1-reduction/100),trade):null;
  return <Shell title="What If Simulator" sub="Stress-test a trade size and liquidity shock against observed Solana pool depth. Estimates are indicative, not executable quotes.">
    <section className="card"><h2>AMM impact scenario</h2>
      <form method="get" className="row">
        <input name="mint" type="text" defaultValue={mint} placeholder="Paste Solana token mint address" aria-label="Token mint" spellCheck={false}/>
        <input name="trade" type="text" defaultValue={String(trade)} placeholder="Trade size in USD" aria-label="Trade size in USD"/>
        <input name="liquidity_reduction" type="text" defaultValue={String(reduction)} placeholder="Liquidity reduction %" aria-label="Liquidity reduction percentage"/>
        <button className="btn" type="submit">Run scenario</button>
      </form>
      {!mint&&<p className="muted">Enter a token mint to load its GeckoTerminal pool liquidity, then model a trade with an optional liquidity reduction.</p>}
      {error&&<ErrorState source="GeckoTerminal" error={new Error(error)}/>}
      {mint&&!error&&!pool&&<p className="muted">No pool with reported liquidity was returned for this mint.</p>}
      {pool&&baseline&&shocked&&<>
        <div className="grid3" style={{marginTop:16}}>
          <div className="card"><span className="muted">Observed pool liquidity</span><h2>{usdCompact(pool.liquidityUsd)}</h2></div>
          <div className="card"><span className="muted">Trade size</span><h2>{money(trade)}</h2></div>
          <div className="card"><span className="muted">Liquidity shock</span><h2>{reduction.toFixed(0)}%</h2></div>
        </div>
        <div className="grid3">
          <div className="card"><span className="muted">Baseline price impact</span><h2>{baseline.estimatedPostTradePriceImpactPct.toFixed(2)}%</h2><p className="muted">At current reported liquidity</p></div>
          <div className="card"><span className="muted">After liquidity shock</span><h2 className="warn">{shocked.estimatedPostTradePriceImpactPct.toFixed(2)}%</h2><p className="muted">{money(shocked.liquidityUsd)} remaining TVL</p></div>
          <div className="card"><span className="muted">Impact increase</span><h2 className="warn">+{(shocked.estimatedPostTradePriceImpactPct-baseline.estimatedPostTradePriceImpactPct).toFixed(2)} pts</h2><p className="muted">Modelled difference</p></div>
        </div>
        <p className="muted">Pool: {pool.name} · DEX: {pool.dex??"not reported"} · Estimated quote reserve: {money(shocked.estimatedQuoteReserveUsd)} after shock.</p>
        <p className="muted">Model: constant-product AMM, approximating quote-side reserves as 50% of reported total TVL. This models a buy-side trade. Excludes fees, routing, concentrated liquidity, actual reserve composition and execution conditions. It is not a sell-off forecast or trading quote.</p>
        {result&&<Provenance meta={result.meta}/>}
      </>}
    </section>
  </Shell>;
}
