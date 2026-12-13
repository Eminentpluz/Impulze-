"use client";
import { useEffect,useState } from "react";
type WatchItem={id:string;label:string;mint:string;addedAt:number};
const KEY="impulze.watchlist.v1";
const validAddress=(value:string)=>/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value);
export function WatchlistsClient(){
  const [items,setItems]=useState<WatchItem[]>([]);
  const [mint,setMint]=useState("");
  const [label,setLabel]=useState("");
  const [error,setError]=useState("");
  const [ready,setReady]=useState(false);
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
  return <div className="card">
    <h2>Token watchlist · {items.length}</h2>
    <p className="muted">Saved in this browser only. No account, cloud sync or wallet connection is used.</p>
    <form className="row" onSubmit={event=>{event.preventDefault();add();}}>
      <input type="text" value={label} onChange={event=>setLabel(event.target.value)} placeholder="Token label (optional)" aria-label="Token label"/>
      <input type="text" value={mint} onChange={event=>setMint(event.target.value)} placeholder="Solana token mint address" aria-label="Solana token mint address" spellCheck={false}/>
      <button className="btn" type="submit">Add token</button>
    </form>
    {error&&<p className="warn" role="alert">{error}</p>}
    {!ready?<p className="muted">Loading saved watchlist…</p>:items.length===0?<p className="muted">Your watchlist is empty. Add a Solana token mint to start tracking it here.</p>:
      <div className="tbl-wrap" style={{marginTop:14}}><table><thead><tr><th>Token</th><th>Mint</th><th>Added</th><th>Action</th></tr></thead><tbody>
        {items.map(item=><tr key={item.id}><td><strong>{item.label}</strong></td><td><code>{item.mint.slice(0,8)}…{item.mint.slice(-7)}</code></td><td>{new Date(item.addedAt).toLocaleDateString()}</td><td><a href={"/xray?mint="+encodeURIComponent(item.mint)}>X-Ray ↗</a> <button type="button" className="btn ghost" onClick={()=>remove(item.id)}>Remove</button></td></tr>)}
      </tbody></table></div>}
  </div>;
}
