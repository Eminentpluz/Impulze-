"use client";
import type { FormEvent } from "react";
import {useEffect,useState} from "react";
import {evaluateForecast,forecastAccuracy} from "../engines/reputation/prediction-ledger.ts";
type Forecast={id:string;mint:string;poolAddress:string;direction:"above"|"below";targetPrice:number;entryPrice:number;entryAt:number;expiresAt:number;note:string;currentPrice:number|null;checkedAt:number|null;outcome:"open"|"hit"|"miss"|"unverified"};
const KEY="impulze.prediction-ledger.v1";
const validAddress=(v:string)=>/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v);
const money=(v:number)=>"$"+v.toLocaleString("en-US",{maximumFractionDigits:8});
export function PredictionLedgerClient(){
  const [rows,setRows]=useState<Forecast[]>([]),[mint,setMint]=useState(""),[direction,setDirection]=useState<"above"|"below">("above"),[target,setTarget]=useState(""),[expires,setExpires]=useState(""),[note,setNote]=useState("");
  const [ready,setReady]=useState(false),[loading,setLoading]=useState(false),[message,setMessage]=useState("");
  useEffect(()=>{try{const raw=localStorage.getItem(KEY);if(raw){const data:unknown=JSON.parse(raw);if(Array.isArray(data))setRows(data.filter((v):v is Forecast=>!!v&&typeof v==="object"&&typeof v.id==="string"&&typeof v.mint==="string"&&typeof v.entryPrice==="number"));}}catch{setMessage("Saved ledger could not be read.");}setReady(true);},[]);
  useEffect(()=>{if(ready)localStorage.setItem(KEY,JSON.stringify(rows));},[rows,ready]);
  async function add(e:FormEvent){
    e.preventDefault();const address=mint.trim(),price=Number(target),deadline=new Date(expires).getTime();
    if(!validAddress(address)){setMessage("Enter a valid Solana token mint.");return;}
    if(!Number.isFinite(price)||price<=0){setMessage("Enter a target price greater than zero.");return;}
    if(!Number.isFinite(deadline)||deadline<=Date.now()){setMessage("Choose an expiry date in the future.");return;}
    setLoading(true);setMessage("");
    try{
      const response=await fetch("/api/v1/pools?mint="+encodeURIComponent(address),{cache:"no-store"});
      const payload=await response.json() as {ok?:boolean;data?:Array<{address:string;priceUsd:number|null;liquidityUsd:number|null}>;error?:string};
      if(!response.ok||!payload.ok||!payload.data?.length)throw new Error(payload.error??"No pool data for this mint.");
      const pool=[...payload.data].sort((a,b)=>(b.liquidityUsd??0)-(a.liquidityUsd??0))[0]!;
      if(typeof pool.priceUsd!=="number"||pool.priceUsd<=0)throw new Error("The selected pool has no valid USD price.");
      setRows(current=>[{id:address+":"+Date.now(),mint:address,poolAddress:pool.address,direction,targetPrice:price,entryPrice:pool.priceUsd!,entryAt:Date.now(),expiresAt:deadline,note:note.trim(),currentPrice:pool.priceUsd,checkedAt:Date.now(),outcome:"open"},...current]);
      setMint("");setTarget("");setExpires("");setNote("");setMessage("Forecast recorded with observed entry price "+money(pool.priceUsd)+".");
    }catch(err){setMessage(err instanceof Error?err.message:"Could not record forecast.");}
    setLoading(false);
  }
  async function refresh(){
    if(!rows.length)return;setLoading(true);setMessage("");const updates=new Map<string,{price:number|null;at:number;outcome:Forecast["outcome"]}>();
    for(const row of rows){
      try{
        const response=await fetch("/api/v1/pools?mint="+encodeURIComponent(row.mint),{cache:"no-store"});
        const payload=await response.json() as {ok?:boolean;data?:Array<{address:string;priceUsd:number|null;liquidityUsd:number|null}>};
        const pool=(payload.data??[]).find(p=>p.address===row.poolAddress),price=pool?.priceUsd??null;
        if(!response.ok||!payload.ok||price===null||!Number.isFinite(price)){updates.set(row.id,{price:null,at:Date.now(),outcome:row.outcome==="open"&&Date.now()>=row.expiresAt?"unverified":row.outcome});continue;}
        let outcome=row.outcome;
        if(outcome==="open"||outcome==="unverified")outcome=evaluateForecast({direction:row.direction,targetPrice:row.targetPrice,currentPrice:price,expiresAt:row.expiresAt,now:Date.now()});
        updates.set(row.id,{price,at:Date.now(),outcome});
      }catch{updates.set(row.id,{price:null,at:Date.now(),outcome:row.outcome});}
    }
    setRows(current=>current.map(row=>{const u=updates.get(row.id);return u?{...row,currentPrice:u.price,checkedAt:u.at,outcome:u.outcome}:row;}));
    setLoading(false);setMessage("Ledger refreshed. Expired forecasts are scored only when a current market price is available.");
  }
  const stats=forecastAccuracy(rows.map(r=>r.outcome)),open=stats.open,hit=stats.hits,miss=stats.misses;
  return <div className="card">
    <h2>Prediction ledger · {rows.length}</h2>
    <p className="muted">Record a price-level forecast against an observed pool entry price. Saved in this browser only; not public, not synced and not investment advice.</p>
    <form className="col" onSubmit={add}>
      <input value={mint} onChange={e=>setMint(e.target.value)} placeholder="Solana token mint address" aria-label="Solana token mint" spellCheck={false}/>
      <div className="row"><select value={direction} onChange={e=>setDirection(e.target.value as "above"|"below")} aria-label="Direction"><option value="above">Price above</option><option value="below">Price below</option></select><input value={target} onChange={e=>setTarget(e.target.value)} placeholder="Target USD price" aria-label="Target USD price"/></div>
      <input type="datetime-local" value={expires} onChange={e=>setExpires(e.target.value)} aria-label="Forecast expiry"/>
      <input value={note} onChange={e=>setNote(e.target.value)} placeholder="Thesis / evidence note (optional)" aria-label="Thesis note"/>
      <button className="btn" type="submit" disabled={loading||!ready}>{loading?"Working…":"Record forecast"}</button>
    </form>
    <div className="grid3" style={{marginTop:14}}><div className="card"><span className="muted">Open</span><h2>{open}</h2></div><div className="card"><span className="muted">Hit / Miss</span><h2>{hit} / {miss}</h2><p className="muted">{stats.accuracyPct===null?"No resolved forecasts":stats.accuracyPct.toFixed(1)+"% hit rate · "+stats.resolved+" resolved"}</p></div><div className="card"><span className="muted">Unverified</span><h2>{stats.unverified}</h2><p className="muted">Excluded from hit rate</p></div></div>
    <button type="button" className="btn ghost" onClick={refresh} disabled={loading||!rows.length}>{loading?"Checking…":"Refresh and score expired forecasts"}</button>
    {message&&<p className="muted" role="status">{message}</p>}
    {rows.length>0&&<div className="tbl-wrap" style={{marginTop:12}}><table><thead><tr><th>Mint</th><th>Forecast</th><th>Pool</th><th className="r">Entry</th><th className="r">Latest</th><th>Expiry</th><th>Outcome</th></tr></thead><tbody>
      {rows.map(row=><tr key={row.id}><td><a href={"/xray?mint="+encodeURIComponent(row.mint)}><code>{row.mint.slice(0,6)}…{row.mint.slice(-5)}</code></a></td><td>{row.direction==="above"?"Above":"Below"} {money(row.targetPrice)}{row.note&&<div className="muted">{row.note}</div>}</td><td><code>{row.poolAddress.slice(0,5)}…{row.poolAddress.slice(-5)}</code></td><td className="r num">{money(row.entryPrice)}</td><td className="r num">{row.currentPrice===null?"—":money(row.currentPrice)}</td><td>{new Date(row.expiresAt).toLocaleString()}</td><td>{row.outcome}</td></tr>)}
    </tbody></table></div>}
  </div>;
}
