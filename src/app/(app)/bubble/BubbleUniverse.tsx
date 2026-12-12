"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { MarketInput, Metric } from "../../../bubble/types.ts";
import { METRICS } from "../../../bubble/types.ts";
import { applyFilters, NO_FILTERS, type Filters } from "../../../bubble/filters.ts";
import { buildBubbles, labelMode } from "../../../bubble/metrics.ts";
import { packCircles } from "../../../bubble/pack.ts";
type Props={markets:MarketInput[];fetchedAt:number|null;stale:boolean;error:string|null};
const W=920,H=510;
const money=(n:number|null)=>n===null||!Number.isFinite(n)?"—":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",notation:"compact",maximumFractionDigits:2}).format(n);
const labels:Record<Metric,string>={volume:"24h volume",liquidity:"Liquidity",holdings:"Holdings",transfers:"Transfers",connections:"Wallet connections"};
export default function BubbleUniverse({markets,fetchedAt,stale,error}:Props){
 const router=useRouter();
 const [metric,setMetric]=useState<Metric>("volume"),[filters,setFilters]=useState<Filters>({...NO_FILTERS}),[selected,setSelected]=useState<string|null>(null);
 const dexes=useMemo(()=>Array.from(new Set(markets.map(m=>m.dex).filter((x):x is string=>!!x))).sort(),[markets]);
 const filtered=useMemo(()=>applyFilters(markets,filters),[markets,filters]);
 const built=useMemo(()=>metric==="volume"||metric==="liquidity"?buildBubbles(filtered.rows,metric,{minR:13,maxR:49}):{bubbles:[],excluded:[]},[filtered.rows,metric]);
 const placed=useMemo(()=>packCircles(built.bubbles.map(b=>({id:b.id,r:b.radius})),W,H,4),[built.bubbles]);
 const byId=useMemo(()=>new Map(built.bubbles.map(b=>[b.id,b])),[built.bubbles]);
 const chosen=selected?byId.get(selected)??null:null;
 const unavailable=metric==="holdings"?"Holder concentration needs the token's largest-account response and total supply. That data is not yet connected to this map.":metric==="transfers"?"Transfer history needs an indexed Solana transaction provider. Basic RPC is not a complete historical transfer index.":metric==="connections"?"Wallet connections require indexed transactions. No connections are inferred from shared holdings or similar balances.":null;
 const update=(p:Partial<Filters>)=>setFilters(old=>({...old,...p}));
 return <div className="bu-root">
  <section className="bu-toolbar"><div className="bu-metrics" role="group" aria-label="Bubble metric">{METRICS.map(m=><button key={m} className={metric===m?"bu-metric active":"bu-metric"} onClick={()=>{setMetric(m);setSelected(null)}}>{labels[m]}</button>)}</div>
   <div className="bu-filters"><input aria-label="Search token, symbol or mint" value={filters.query} onChange={e=>update({query:e.target.value})} placeholder="Search token, symbol or mint…"/>
    <select aria-label="DEX filter" value={filters.dex??""} onChange={e=>update({dex:e.target.value||null})}><option value="">All DEXs</option>{dexes.map(d=><option key={d}>{d}</option>)}</select>
    <input aria-label="Minimum liquidity USD" type="number" min="0" placeholder="Min liquidity $" value={filters.minLiquidityUsd??""} onChange={e=>update({minLiquidityUsd:e.target.value===""?null:Math.max(0,Number(e.target.value))})}/>
    <input aria-label="Minimum volume USD" type="number" min="0" placeholder="Min volume $" value={filters.minVolumeUsd??""} onChange={e=>update({minVolumeUsd:e.target.value===""?null:Math.max(0,Number(e.target.value))})}/>
    <select aria-label="Momentum filter" value={filters.momentum} onChange={e=>update({momentum:e.target.value as Filters["momentum"]})}><option value="all">All momentum</option><option value="positive">Positive</option><option value="negative">Negative</option></select>
    <button className="bu-reset" onClick={()=>setFilters({...NO_FILTERS})}>Reset filters</button></div></section>
  <div className="bu-stats"><div><span>Visible pools</span><strong>{built.bubbles.length}</strong></div><div><span>Observed pools</span><strong>{markets.length}</strong></div><div><span>Visible liquidity</span><strong>{money(filtered.rows.reduce((s,m)=>s+(m.liquidityUsd??0),0))}</strong></div><div><span>Visible 24h volume</span><strong>{money(filtered.rows.reduce((s,m)=>s+(m.volume24hUsd??0),0))}</strong></div></div>
  {error&&<div className="banner err" role="alert">{error}</div>}
  {unavailable?<div className="bu-unavailable"><strong>{labels[metric]} · unavailable</strong><p>{unavailable}</p><small>No placeholder bubbles or estimated wallet data are displayed.</small></div>:
   <section className="bu-map-card"><div className="bu-map-head"><div><h2>Bubble Universe</h2><p>Each circle represents an observed Solana DEX pool. Size and violet intensity represent {labels[metric].toLowerCase()}.</p></div><div className="row"><span className="pill ok">Live provider data</span><button className="bu-reset" onClick={()=>router.refresh()}>Refresh data ↻</button></div></div>
    {built.bubbles.length===0?<div className="bu-empty">No pools match these filters or no usable {labels[metric].toLowerCase()} values were returned.</div>:
     <div className="bu-svg-wrap"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Solana pool bubbles sized by ${labels[metric]}`}>
      {placed.map(p=>{const b=byId.get(p.id);if(!b)return null;const mode=labelMode(p.r);return <g key={p.id} className="bu-bubble" role="button" tabIndex={0} aria-label={`${b.input.name}, ${money(b.value)}`} onClick={()=>setSelected(b.id)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setSelected(b.id)}}}>
       <circle cx={p.x} cy={p.y} r={p.r} fill={b.color} fillOpacity={selected===b.id?1:.82} stroke={selected===b.id?"#fff":"#c4b5fd"} strokeOpacity={selected===b.id?1:.35} strokeWidth={selected===b.id?2.5:1}/>
       {mode!=="none"&&<text x={p.x} y={p.y+(mode==="symbol+value"?-3:4)} textAnchor="middle" className="bu-symbol">{b.input.symbol.slice(0,10)}</text>}
       {mode==="symbol+value"&&<text x={p.x} y={p.y+13} textAnchor="middle" className="bu-value">{money(b.value)}</text>}
      </g>})}
     </svg></div>}
    <div className="bu-legend"><span><i className="bu-dot low"/> Lower {labels[metric]}</span><span><i className="bu-dot high"/> Higher {labels[metric]}</span><span className="muted">Select a bubble to inspect its pool.</span></div>
   </section>}
  {chosen&&<section className="bu-detail"><div className="bu-detail-head"><div><span className="bu-kicker">SELECTED POOL</span><h2>{chosen.input.name}</h2><p>{chosen.input.symbol} · {chosen.input.dex??"DEX not reported"}</p></div><button className="bu-reset" onClick={()=>setSelected(null)}>Close</button></div>
   <div className="bu-detail-grid">{[["Price",money(chosen.input.priceUsd)],["Liquidity",money(chosen.input.liquidityUsd)],["24h volume",money(chosen.input.volume24hUsd)],["24h change",chosen.input.change24hPct===null?"—":`${chosen.input.change24hPct>=0?"+":""}${chosen.input.change24hPct.toFixed(2)}%`]].map(([k,v])=><div key={k}><span>{k}</span><strong>{v}</strong></div>)}</div>
   <div className="bu-addresses"><div><span>Mint</span><code>{chosen.input.mint??"Not supplied by provider"}</code></div><div><span>Pool address</span><code>{chosen.input.poolAddress??"Not supplied"}</code></div></div>
   {chosen.input.mint&&<a className="btn" href={`/xray?mint=${encodeURIComponent(chosen.input.mint)}`}>Open Token X-Ray ↗</a>}
  </section>}
  <p className="bu-footnote">Source: GeckoTerminal Solana trending pools · {fetchedAt?new Date(fetchedAt).toLocaleString():"No successful fetch"}{stale?" · STALE CACHED DATA":""}. {filtered.droppedUnknown?filtered.droppedUnknown+" rows excluded because a selected filter's data was unavailable.":"Missing provider values are never converted to zero."}</p>
 </div>
}