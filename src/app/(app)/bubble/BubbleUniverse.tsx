"use client";
import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { useRouter } from "next/navigation";
import type { MarketInput, Metric } from "../../../bubble/types.ts";
import { METRICS } from "../../../bubble/types.ts";
import { applyFilters, NO_FILTERS, type Filters } from "../../../bubble/filters.ts";
import { buildBubbles, labelMode } from "../../../bubble/metrics.ts";
import { packCircles } from "../../../bubble/pack.ts";
import { usdPrice } from "../../../lib/format.ts";
import { walletBubbleSizes } from "../../../bubble/wallet-bubble-sizing.ts";
type Props={markets:MarketInput[];fetchedAt:number|null;stale:boolean;error:string|null;initialQuery?:string;searchedMint?:string|null};
const W=920,H=510;
const changeClass=(v:number|null)=>v===null||v===0?"muted":v>0?"pos":"neg";
const money=(n:number|null)=>n===null||!Number.isFinite(n)?"—":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",notation:"compact",maximumFractionDigits:2}).format(n);
const labels:Record<Metric,string>={volume:"24h volume",liquidity:"Liquidity",holdings:"Holdings",transfers:"Transfers",connections:"Wallet connections"};
const PALETTE=["#9B7BFF","#35C9F4","#39D6A0","#FFB84D","#FF718D","#5F9BFF","#D77BFA","#B7D957"];
function paletteIndex(id:string){let hash=2166136261;for(let i=0;i<id.length;i++){hash^=id.charCodeAt(i);hash=Math.imul(hash,16777619);}return (hash>>>0)%PALETTE.length;}
export default function BubbleUniverse({markets,fetchedAt,stale,error,initialQuery="",searchedMint=null}:Props){
 const router=useRouter();
 useEffect(()=>{const interval=window.setInterval(()=>router.refresh(),60_000);return ()=>window.clearInterval(interval);},[router]);
 const [metric,setMetric]=useState<Metric>("liquidity"),[filters,setFilters]=useState<Filters>({...NO_FILTERS,query:initialQuery}),[selected,setSelected]=useState<string|null>(null);
 const [holderData,setHolderData]=useState<{holders:{tokenAccount:string;owner:string;amountRaw:string;uiAmount:number|null}[];supplyRaw:string|null;decimals:number|null;note:string;source?:string}|null>(null);
 const [holderLoading,setHolderLoading]=useState(false),[holderError,setHolderError]=useState<string|null>(null);
 const [clusterOpen,setClusterOpen]=useState(false);
 const loadWalletCluster=async()=>{
  if(!chosen?.input.mint)return;
  setClusterOpen(true);setHolderLoading(true);setHolderError(null);setHolderData(null);
  try{
   const response=await fetch(`/api/bubble/holders?mint=${encodeURIComponent(chosen.input.mint)}`,{cache:"no-store"});
   const payload=await response.json();
   if(!response.ok)throw new Error(typeof payload.error==="string"?payload.error:"Wallet holder data unavailable.");
   setHolderData(payload);
  }catch(e){setHolderError(e instanceof Error?e.message:"Wallet holder data unavailable.");}
  finally{setHolderLoading(false);}
 };
 const dexes=useMemo(()=>Array.from(new Set(markets.map(m=>m.dex).filter((x):x is string=>!!x))).sort(),[markets]);
 const filtered=useMemo(()=>applyFilters(markets,filters),[markets,filters]);
 const built=useMemo(()=>metric==="volume"||metric==="liquidity"?buildBubbles(filtered.rows,metric,{minR:6,maxR:36}):{bubbles:[],excluded:[]},[filtered.rows,metric]);
 const placed=useMemo(()=>packCircles(built.bubbles.map(b=>({id:b.id,r:b.radius})),W,H,4),[built.bubbles]);
 const byId=useMemo(()=>new Map(built.bubbles.map(b=>[b.id,b])),[built.bubbles]);
 const chosen=selected?byId.get(selected)??null:null;
 const walletSizes=useMemo(()=>walletBubbleSizes(holderData?.holders.map(h=>h.uiAmount)??[]),[holderData]);
 const unavailable=metric==="holdings"?"Holder concentration needs the token's largest-account response and total supply. That data is not yet connected to this map.":metric==="transfers"?"Transfer history needs an indexed Solana transaction provider. Basic RPC is not a complete historical transfer index.":metric==="connections"?"Wallet connections require indexed transactions. No connections are inferred from shared holdings or similar balances.":null;
 const update=(p:Partial<Filters>)=>setFilters(old=>({...old,...p}));
 return <div className="bu-root">
  <section className="bu-toolbar"><div className="bu-metrics" role="group" aria-label="Bubble metric">{METRICS.map(m=><button key={m} className={metric===m?"bu-metric active":"bu-metric"} onClick={()=>{setMetric(m);setSelected(null)}}>{labels[m]}</button>)}</div>
   <form method="get" action="/bubble" className="bu-filters"><input name="ca" aria-label="Search token, symbol or mint" value={filters.query} onChange={e=>update({query:e.target.value})} placeholder="Paste Solana token mint address…" autoComplete="off" spellCheck={false}/><button className="bu-reset" type="submit">Find token</button>
    <select aria-label="DEX filter" value={filters.dex??""} onChange={e=>update({dex:e.target.value||null})}><option value="">All DEXs</option>{dexes.map(d=><option key={d}>{d}</option>)}</select>
    <input aria-label="Minimum liquidity USD" type="number" min="0" placeholder="Min liquidity $" value={filters.minLiquidityUsd??""} onChange={e=>update({minLiquidityUsd:e.target.value===""?null:Math.max(0,Number(e.target.value))})}/>
    <input aria-label="Minimum volume USD" type="number" min="0" placeholder="Min volume $" value={filters.minVolumeUsd??""} onChange={e=>update({minVolumeUsd:e.target.value===""?null:Math.max(0,Number(e.target.value))})}/>
    <select aria-label="Momentum filter" value={filters.momentum} onChange={e=>update({momentum:e.target.value as Filters["momentum"]})}><option value="all">All momentum</option><option value="positive">Positive</option><option value="negative">Negative</option></select>
    <button className="bu-reset" type="button" onClick={()=>{setFilters({...NO_FILTERS});window.location.href="/bubble"}}>Reset filters</button></form></section>
  <div className="bu-stats"><div><span>Matched pools</span><strong>{error&&markets.length===0?"—":filtered.rows.length}</strong></div><div><span>Observed pools</span><strong>{error&&markets.length===0?"—":markets.length}</strong></div><div><span>Matched liquidity</span><strong>{error&&markets.length===0?"—":money(filtered.rows.reduce((s,m)=>s+(m.liquidityUsd??0),0))}</strong></div><div><span>Matched 24h volume</span><strong>{error&&markets.length===0?"—":money(filtered.rows.reduce((s,m)=>s+(m.volume24hUsd??0),0))}</strong></div></div>
  {searchedMint&&<div className="banner">Showing GeckoTerminal pools indexed for mint <code style={{overflowWrap:"anywhere"}}>{searchedMint}</code>.</div>}{error&&<div className="banner err" role="alert">{error}</div>}
  {unavailable?<div className="bu-unavailable"><strong>{labels[metric]} · unavailable</strong><p>{unavailable}</p><small>No placeholder bubbles or estimated wallet data are displayed.</small></div>:
   <section className="bu-map-card"><div className="bu-map-head"><div><h2>Bubble Universe</h2><p>Glossy 3D pool spheres use stable colour identities; sphere size represents {labels[metric].toLowerCase()}.</p></div><div className="row">{!error&&<span className="pill ok">Live provider data</span>}<button className="bu-reset" onClick={()=>router.refresh()}>Refresh data ↻</button></div></div>
    {built.bubbles.length===0?<div className="bu-empty">No pools match these filters or no usable {labels[metric].toLowerCase()} values were returned.</div>:
     <div className="bu-svg-wrap"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`3D Solana pool spheres sized by ${labels[metric]}`}>
      <defs>
       {PALETTE.map((color,i)=><radialGradient key={i} id={`bu-sphere-${i}`} cx="29%" cy="21%" r="82%">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1"/>
        <stop offset="6%" stopColor="#FFFFFF" stopOpacity=".92"/>
        <stop offset="13%" stopColor={color} stopOpacity="1"/>
        <stop offset="24%" stopColor="#FFFFFF" stopOpacity=".48"/>
        <stop offset="31%" stopColor={color} stopOpacity="1"/>
        <stop offset="48%" stopColor={color} stopOpacity=".96"/>
        <stop offset="66%" stopColor="#171321" stopOpacity=".72"/>
        <stop offset="78%" stopColor={color} stopOpacity=".9"/>
        <stop offset="91%" stopColor="#090812" stopOpacity=".98"/>
        <stop offset="100%" stopColor="#030208" stopOpacity="1"/>
       </radialGradient>)}
       <linearGradient id="bu-metal-sheen" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity=".42"/>
        <stop offset="24%" stopColor="#FFFFFF" stopOpacity=".08"/>
        <stop offset="48%" stopColor="#FFFFFF" stopOpacity="0"/>
        <stop offset="72%" stopColor="#000000" stopOpacity=".12"/>
        <stop offset="100%" stopColor="#FFFFFF" stopOpacity=".18"/>
       </linearGradient>
       <filter id="bu-shadow" x="-60%" y="-60%" width="220%" height="240%"><feGaussianBlur in="SourceAlpha" stdDeviation="5" result="blur"/><feOffset dy="7" result="offset"/><feColorMatrix in="offset" type="matrix" values="0 0 0 0 0.01 0 0 0 0 0.005 0 0 0 0 0.04 0 0 0 .8 0" result="shadow"/><feMerge><feMergeNode in="shadow"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
       <radialGradient id="bu-gloss" cx="28%" cy="18%" r="70%"><stop offset="0%" stopColor="#fff" stopOpacity=".62"/><stop offset="48%" stopColor="#fff" stopOpacity=".12"/><stop offset="100%" stopColor="#fff" stopOpacity="0"/></radialGradient>
      </defs>
      {placed.map(p=>{const b=byId.get(p.id);if(!b)return null;const mode=labelMode(p.r);const palette=paletteIndex(b.id);const active=selected===b.id;return <g key={p.id} className={active?"bu-bubble selected":"bu-bubble"} role="button" tabIndex={0} aria-pressed={active} aria-label={`${b.input.name}, ${money(b.value)}`} onClick={()=>setSelected(b.id)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setSelected(b.id)}}}>
       <ellipse cx={p.x+2} cy={p.y+p.r*.82} rx={p.r*.82} ry={p.r*.23} fill="#020108" opacity=".58" filter="url(#bu-shadow)"/>
       <circle cx={p.x} cy={p.y} r={p.r} fill={`url(#bu-sphere-${palette})`} stroke={active?"#fff":PALETTE[palette]} strokeOpacity={active?1:.72} strokeWidth={active?2.8:1.1} filter="url(#bu-shadow)"/>
       <ellipse cx={p.x-p.r*.13} cy={p.y-p.r*.28} rx={p.r*.61} ry={p.r*.48} fill="url(#bu-gloss)" opacity=".82" pointerEvents="none"/>
       <circle cx={p.x} cy={p.y} r={p.r*.985} fill="url(#bu-metal-sheen)" opacity=".72" pointerEvents="none"/>
       <path d={`M ${p.x-p.r*.56} ${p.y-p.r*.38} Q ${p.x-p.r*.3} ${p.y-p.r*.77} ${p.x+p.r*.08} ${p.y-p.r*.76}`} fill="none" stroke="#fff" strokeOpacity=".58" strokeWidth={Math.max(1,p.r*.035)} strokeLinecap="round" pointerEvents="none"/>
       {mode!=="none"&&<text x={p.x} y={p.y+(mode==="symbol+value"?-3:4)} textAnchor="middle" className="bu-symbol">{b.input.symbol.slice(0,10)}</text>}
       {mode==="symbol+value"&&<text x={p.x} y={p.y+13} textAnchor="middle" className="bu-value">{money(b.value)}</text>}
      </g>})}
     </svg></div>}
    <div className="bu-legend"><span><i className="bu-dot low"/> Lower {labels[metric]}</span><span><i className="bu-dot high"/> Higher {labels[metric]}</span><span className="muted">Pool colours are stable across refreshes. Auto-refreshes every 60 seconds. Select a sphere to inspect its pool.</span></div>
   </section>}
  {chosen&&<section className="bu-detail"><div className="bu-detail-head"><div><span className="bu-kicker">SELECTED POOL</span><h2>{chosen.input.name}</h2><p>{chosen.input.symbol} · {chosen.input.dex??"DEX not reported"}</p></div><button className="bu-reset" onClick={()=>setSelected(null)}>Close</button></div>
   <div className="bu-detail-grid">{[["Price",chosen.input.priceUsd===null?"—":usdPrice(chosen.input.priceUsd)],["Liquidity",money(chosen.input.liquidityUsd)],["24h volume",money(chosen.input.volume24hUsd)],["24h change",chosen.input.change24hPct===null?"—":`${chosen.input.change24hPct>=0?"+":""}${chosen.input.change24hPct.toFixed(2)}%`]].map(([k,v])=><div key={k}><span>{k}</span><strong className={k==="24h change"?changeClass(chosen.input.change24hPct):undefined}>{v}</strong></div>)}</div>
   <div className="bu-addresses"><div><span>Mint</span><code>{chosen.input.mint??"Not supplied by provider"}</code></div><div><span>Pool address</span><code>{chosen.input.poolAddress??"Not supplied"}</code></div></div>
   {chosen.input.mint&&<div className="row"><button className="btn" onClick={loadWalletCluster}>Explore wallet cluster ↗</button><a className="btn ghost" href={`/xray?mint=${encodeURIComponent(chosen.input.mint)}`}>Open Token X-Ray ↗</a></div>}
   {clusterOpen&&<section className="bu-wallet-cluster">
    <div className="bu-detail-head"><div><span className="bu-kicker">ON-CHAIN HOLDER CLUSTER</span><h2>Top holder wallets</h2><p>Each sphere represents an owner resolved from a top token account.</p></div><button className="bu-reset" onClick={()=>setClusterOpen(false)}>Close cluster</button></div>
    {holderLoading?<p className="muted">Loading holder accounts from Solana mainnet…</p>:holderError?<div className="banner err">{holderError}</div>:holderData&&<>
     <div className="bu-wallet-bubbles">{holderData.holders.map((h,i)=><a key={h.tokenAccount} className="bu-wallet-bubble" style={{"--wallet-color":PALETTE[i%PALETTE.length],"--wallet-size":`${(walletSizes[i]??42)}px`} as CSSProperties} title={h.owner} href={`https://solscan.io/account/${h.owner}`} target="_blank" rel="noreferrer">
      <span>{h.uiAmount===null?"—":h.uiAmount.toLocaleString(undefined,{maximumFractionDigits:3})}</span><small className="bu-wallet-usd">{h.uiAmount===null||chosen.input.priceUsd===null?"USD —":money(h.uiAmount*chosen.input.priceUsd)}</small><small>Wallet {i+1}</small>
     </a>)}</div>
     <div className="bu-wallet-table"><div className="bu-wallet-row bu-wallet-header"><span>#</span><span>Owner wallet</span><span>Token amount</span><span>Value (USD)</span></div>
      {holderData.holders.map((h,i)=><div className="bu-wallet-row" key={h.tokenAccount}><span>{i+1}</span><code>{h.owner}</code><strong>{h.uiAmount===null?"—":h.uiAmount.toLocaleString(undefined,{maximumFractionDigits:6})}</strong><strong className="bu-wallet-value">{h.uiAmount===null||chosen.input.priceUsd===null?"—":money(h.uiAmount*chosen.input.priceUsd)}</strong></div>)}
     </div>
     <p className="bu-footnote">{holderData.note} · Source: {holderData.source??"Solana mainnet RPC"}</p>
    </>}
   </section>}
  </section>}
  <p className="bu-footnote">Source: GeckoTerminal Solana {searchedMint?"token pool lookup":"trending pools"} · {fetchedAt?new Date(fetchedAt).toLocaleString():"No successful fetch"}{stale?" · STALE CACHED DATA":""}. {filtered.droppedUnknown?filtered.droppedUnknown+" rows excluded because a selected filter's data was unavailable.":"Missing provider values are never converted to zero."}</p>
 </div>
}