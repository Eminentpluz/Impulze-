"use client";
import { useEffect,useState } from "react";
type WatchItem={id:string;label:string;mint:string;addedAt:number;priceUsd?:number|null;liquidityUsd?:number|null;volume24hUsd?:number|null;change24hPct?:number|null;fetchedAt?:string|null;error?:string|null};
const KEY="impulze.watchlist.v1";
const validAddress=(value:string)=>/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value);
const money=(v:number|null|undefined)=>typeof v!=="number"||!Number.isFinite(v)?"—":new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:v<1?8:2,notation:"compact"}).format(v);
const signed=(v:number|null|undefined)=>typeof v!=="number"||!Number.isFinite(v)?"—":(v>0?"+":"")+v.toFixed(2)+"%";
export function WatchlistsClient(){
  const [items,setItems]=useState<WatchItem[]>([]);
  const [mint,setMint]=useState("");
  const [label,setLabel]=useState("");
  const [error,setError]=useState("");
  const [ready,setReady]=useState(false),[refreshing,setRefreshing]=useState(false);
  useEffect(()=>{
    try{const raw=window.localStorage.getItem(KEY);if(raw){const parsed:unknown=JSON.parse(raw);if(Array.isArray(parsed))setItems(parsed.filter((v):v is WatchItem=>!!v&&typeof v==="object"&&typeof v.id==="string"&&typeof v.mint==="string"&&typeof v.label==="string"));}}
    catch{setError("Saved browser watchlist could not be read.");}
    setReady(true);
  },[]);
  useEffect(()=>{if(ready)window.localStorage.setItem(KEY,JSON.stringify(items));},[items,ready]);
  function add(){
    const address=mint.trim();
    if(!validAddress(address)){setError("Enter a valid Solana mint address.");return;}
    if(items.some(item=>item.mint===address)){setError("That mint is already on your watchlist.");return;}
    setItems(current=>[{id:address,label:label.trim()||address.slice(0,6)+"…"+address.slice(-5),mint:address,addedAt:Date.now()},...current]);
    setMint("");setLabel("");setError("");
  }
  function remove(id:string){setItems(current=>current.filter(item=>item.id!==id));}
  async function refresh(){
    if(!items.length)return;setRefreshing(true);setError("");
    const updates=await Promise.all(items.map(async item=>{
      try{
        const response=await fetch("/api/v1/pools?mint="+encodeURIComponent(item.mint),{cache:"no-store"});
        const payload=await response.json() as {ok?:boolean;data?:Array<{priceUsd:number|null;liquidityUsd:number|null;volume24hUsd:number|null;change24hPct:number|null}>;error?:string;fetchedAt?:string};
        if(!response.ok||!payload.ok)throw new Error(payload.error??"Market data unavailable");
        const pool=[...(payload.data??[])].sort((a,b)=>(b.liquidityUsd??0)-(a.liquidityUsd??0))[0];
        if(!pool)throw new Error("No indexed pools returned for this mint");
        return {...item,priceUsd:pool.priceUsd,liquidityUsd:pool.liquidityUsd,volume24hUsd:pool.volume24hUsd,change24hPct:pool.change24hPct,fetchedAt:payload.fetchedAt??new Date().toISOString(),error:null};
      }catch(e){return {...item,error:e instanceof Error?e.message:"Refresh failed"};}
    }));
    setItems(updates);setRefreshing(false);
  }
  return <div className="card">
    <h2>Token watchlist · {items.length}</h2>
    <p className="muted">Saved in this browser only. Refresh pulls current pool metrics from GeckoTerminal; it does not run a background monitor or sync across devices.</p>
    <form className="row" onSubmit={event=>{event.preventDefault();add();}}>
      <input type="text" value={label} onChange={event=>setLabel(event.target.value)} placeholder="Token label (optional)" aria-label="Token label"/>
      <input type="text" value={mint} onChange={event=>setMint(event.target.value)} placeholder="Solana token mint address" aria-label="Solana token mint address" spellCheck={false}/>
      <button className="btn" type="submit">Add token</button>
    </form>
    <div className="row" style={{marginTop:10}}><button className="btn ghost" type="button" onClick={refresh} disabled={!ready||refreshing||!items.length}>{refreshing?"Refreshing…":"Refresh market data ↻"}</button></div>
    {error&&<p className="warn" role="alert">{error}</p>}
    {!ready?<p className="muted">Loading saved watchlist…</p>:items.length===0?<p className="muted">Your watchlist is empty. Add a Solana token mint to start tracking it here.</p>:
      <div className="tbl-wrap" style={{marginTop:14}}><table><thead><tr><th>Token</th><th>Mint</th><th className="r">Price</th><th className="r">24h</th><th className="r">Liquidity</th><th className="r">Volume</th><th>Action</th></tr></thead><tbody>
        {items.map(item=><tr key={item.id}><td><strong>{item.label}</strong>{item.error&&<div className="warn">{item.error}</div>}</td><td><code>{item.mint.slice(0,8)}…{item.mint.slice(-7)}</code></td><td className="r num">{money(item.priceUsd)}</td><td className={`r num ${item.change24hPct==null||item.change24hPct===0?"muted":item.change24hPct>0?"pos":"neg"}`}>{signed(item.change24hPct)}</td><td className="r num">{money(item.liquidityUsd)}</td><td className="r num">{money(item.volume24hUsd)}</td><td><a href={"/xray?mint="+encodeURIComponent(item.mint)}>X-Ray ↗</a> <button type="button" className="btn ghost" onClick={()=>remove(item.id)}>Remove</button></td></tr>)}
      </tbody></table></div>}
    {items.some(i=>i.fetchedAt)&&<p className="muted">Last refresh: {items.map(i=>i.fetchedAt).filter(Boolean).sort().at(-1)}</p>}
  </div>;
}
