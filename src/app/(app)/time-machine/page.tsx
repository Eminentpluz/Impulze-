import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { usdCompact, usdPrice } from "../../../lib/format.ts";
import { Shell, Provenance, ErrorState, Empty } from "../../../components/ui.tsx";
export const dynamic="force-dynamic";
const terminal=createGeckoTerminal();
export default async function TimeMachine({searchParams}:{searchParams:Promise<{pool?:string;timeframe?:string;limit?:string}>}){
  const params=await searchParams,pool=(params.pool??"").trim();
  const timeframe=params.timeframe==="hour"||params.timeframe==="minute"?params.timeframe:"day";
  const n=Number(params.limit??"100"),limit=Number.isInteger(n)?Math.min(500,Math.max(1,n)):100;
  let candles:Awaited<ReturnType<typeof terminal.poolOhlcv>>|null=null,pools:Awaited<ReturnType<typeof terminal.trendingPools>>|null=null,error="";
  if(pool){try{candles=await terminal.poolOhlcv(pool,{timeframe,limit});}catch(e){error=e instanceof Error?e.message:"OHLCV provider unavailable";}}
  else{try{pools=await terminal.trendingPools();}catch(e){error=e instanceof Error?e.message:"Pool provider unavailable";}}
  return <Shell title="Market Time Machine" sub="Explore historical OHLCV candles for observed Solana liquidity pools. This is a candle-history viewer, not a full transaction replay.">
    <section className="card">
      <h2>{pool?"Historical pool candles":"Choose a pool to inspect"}</h2>
      {pool&&<form method="get" className="row" style={{marginBottom:14}}>
        <input name="pool" type="text" defaultValue={pool} placeholder="Solana pool address" aria-label="Pool address" spellCheck={false}/>
        <select name="timeframe" defaultValue={timeframe} aria-label="Candle timeframe"><option value="day">Daily</option><option value="hour">Hourly</option><option value="minute">Minute</option></select>
        <input name="limit" type="text" defaultValue={String(limit)} placeholder="Candles" aria-label="Candle limit"/>
        <button className="btn" type="submit">Replay history</button>
      </form>}
      {error&&<ErrorState source="GeckoTerminal" error={new Error(error)}/>}
      {!pool&&pools&&pools.data.length===0&&<Empty>No trending pools are currently available.</Empty>}
      {!pool&&pools&&<div className="tbl-wrap"><table><thead><tr><th>Pool</th><th>DEX</th><th className="r">Liquidity</th><th className="r">Volume 24h</th><th>Open history</th></tr></thead><tbody>
        {pools.data.map(p=><tr key={p.address}><td>{p.name}</td><td>{p.dex??"—"}</td><td className="r num">{usdCompact(p.liquidityUsd)}</td><td className="r num">{usdCompact(p.volume24hUsd)}</td><td><a href={"/time-machine?pool="+encodeURIComponent(p.address)}>Replay ↗</a></td></tr>)}
      </tbody></table></div>}
      {pool&&candles&&candles.data.length===0&&<Empty>No OHLCV candles were returned for this pool and timeframe.</Empty>}
      {pool&&candles&&candles.data.length>0&&<>
        <p className="muted">{candles.data.length} candles · {timeframe} interval · USD price · newest first.</p>
        <div className="tbl-wrap"><table><thead><tr><th>Timestamp</th><th className="r">Open</th><th className="r">High</th><th className="r">Low</th><th className="r">Close</th><th className="r">Volume</th><th>Move</th></tr></thead><tbody>
          {candles.data.map((c,i)=>{const move=c.open>0?((c.close/c.open)-1)*100:null;return <tr key={c.timestamp+":"+i}><td>{new Date(c.timestamp*1000).toLocaleString("en-US")}</td><td className="r num">{usdPrice(c.open)}</td><td className="r num">{usdPrice(c.high)}</td><td className="r num">{usdPrice(c.low)}</td><td className="r num">{usdPrice(c.close)}</td><td className="r num">{usdCompact(c.volume)}</td><td className={move===null?"muted":move>0?"pos":move<0?"neg":"muted"}>{move===null?"n/a":(move>0?"+":"")+move.toFixed(2)+"%"}</td></tr>})}
        </tbody></table></div>
        <Provenance meta={candles.meta}/>
      </>}
      <p className="muted">Source: GeckoTerminal OHLCV. Public API coverage and retention vary by pool. Candles do not provide wallet identity, trade-by-trade reconstruction or complete historical coverage.</p>
    </section>
  </Shell>;
}
