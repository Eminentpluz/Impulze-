"use client";
import {useEffect,useState} from "react";
type Rule={id:string;mint:string;threshold:number;lastNotifiedAt:number};
type Check={id:string;label:string;change:number|null;message:string};
const KEY="impulze.alert-rules.v1";
const validAddress=(v:string)=>/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v);
export function NotificationsClient(){
  const [rules,setRules]=useState<Rule[]>([]),[mint,setMint]=useState(""),[threshold,setThreshold]=useState("-10");
  const [ready,setReady]=useState(false),[loading,setLoading]=useState(false),[message,setMessage]=useState(""),[checks,setChecks]=useState<Check[]>([]);
  useEffect(()=>{try{const raw=localStorage.getItem(KEY);if(raw){const parsed:unknown=JSON.parse(raw);if(Array.isArray(parsed))setRules(parsed.filter((v):v is Rule=>!!v&&typeof v==="object"&&typeof v.id==="string"&&typeof v.mint==="string"&&typeof v.threshold==="number"));}}catch{setMessage("Saved alert rules could not be read.");}setReady(true);},[]);
  useEffect(()=>{if(ready)localStorage.setItem(KEY,JSON.stringify(rules));},[rules,ready]);
  function add(){
    const address=mint.trim(),level=Number(threshold);
    if(!validAddress(address)){setMessage("Enter a valid Solana mint address.");return;}
    if(!Number.isFinite(level)||level>=0||level< -99){setMessage("Threshold must be between -1 and -99 percent.");return;}
    if(rules.some(r=>r.mint===address)){setMessage("An alert already exists for this mint.");return;}
    setRules(v=>[{id:address,mint:address,threshold:level,lastNotifiedAt:0},...v]);setMint("");setMessage("");
  }
  async function checkAll(){
    if(!rules.length){setMessage("Add an alert rule first.");return;}
    setLoading(true);setMessage("");const out:Check[]=[];
    for(const rule of rules){
      try{
        const response=await fetch("/api/v1/pools?mint="+encodeURIComponent(rule.mint),{cache:"no-store"});
        const payload=await response.json() as {ok?:boolean;data?:Array<{change24hPct:number|null;name:string}>;error?:string};
        if(!response.ok||!payload.ok||!Array.isArray(payload.data))throw new Error(payload.error??"Market data unavailable");
        const changes=payload.data.map(p=>p.change24hPct).filter((v):v is number=>typeof v==="number"&&Number.isFinite(v));
        if(!changes.length){out.push({id:rule.id,label:rule.mint.slice(0,6)+"…",change:null,message:"No 24h change data"});continue;}
        const worst=Math.min(...changes),triggered=worst<=rule.threshold;
        out.push({id:rule.id,label:payload.data[0]?.name??rule.mint.slice(0,6)+"…",change:worst,message:triggered?"Threshold reached":"No alert"});
        if(triggered&&"Notification"in window&&Notification.permission==="granted"&&Date.now()-rule.lastNotifiedAt>15*60*1000){
          new Notification("Impulze market alert",{body:rule.mint.slice(0,6)+"… moved "+worst.toFixed(2)+"% (threshold "+rule.threshold+"%)."});
          setRules(current=>current.map(r=>r.id===rule.id?{...r,lastNotifiedAt:Date.now()}:r));
        }
      }catch(e){out.push({id:rule.id,label:rule.mint.slice(0,6)+"…",change:null,message:e instanceof Error?e.message:"Check failed"});}
    }
    setChecks(out);setLoading(false);setMessage("Manual check completed. Alerts only run while this page is open and when you press Check now.");
  }
  async function enable(){if(!("Notification"in window)){setMessage("Browser notifications are not supported here.");return;}const p=await Notification.requestPermission();setMessage("Browser notification permission: "+p);}
  return <div className="card">
    <h2>Local alert rules · {rules.length}</h2>
    <p className="muted">Create a 24h downside threshold for a token mint. Rules are stored in this browser. Checks are manual; there is no background worker or push service.</p>
    <form className="row" onSubmit={e=>{e.preventDefault();add();}}>
      <input value={mint} onChange={e=>setMint(e.target.value)} placeholder="Solana token mint" aria-label="Solana token mint" spellCheck={false}/>
      <input value={threshold} onChange={e=>setThreshold(e.target.value)} placeholder="-10" aria-label="24 hour percentage threshold"/>
      <button className="btn" type="submit">Add alert</button>
    </form>
    <div className="row" style={{marginTop:12}}><button className="btn ghost" type="button" onClick={enable}>Enable browser notifications</button><button className="btn" type="button" onClick={checkAll} disabled={loading||!ready}>{loading?"Checking…":"Check now"}</button></div>
    {message&&<p className="muted" role="status">{message}</p>}
    {rules.length>0&&<div className="tbl-wrap" style={{marginTop:12}}><table><thead><tr><th>Mint</th><th className="r">Alert when 24h ≤</th><th>Action</th></tr></thead><tbody>{rules.map(r=><tr key={r.id}><td><code>{r.mint.slice(0,8)}…{r.mint.slice(-7)}</code></td><td className="r num neg">{r.threshold.toFixed(1)}%</td><td><button type="button" className="btn ghost" onClick={()=>setRules(v=>v.filter(x=>x.id!==r.id))}>Remove</button></td></tr>)}</tbody></table></div>}
    {checks.length>0&&<div className="tbl-wrap" style={{marginTop:12}}><table><thead><tr><th>Token</th><th className="r">Worst observed 24h</th><th>Result</th></tr></thead><tbody>{checks.map(c=><tr key={c.id}><td>{c.label}</td><td className={c.change===null?"muted":c.change>0?"pos":"neg"}>{c.change===null?"—":c.change.toFixed(2)+"%"}</td><td>{c.message}</td></tr>)}</tbody></table></div>}
  </div>;
}
