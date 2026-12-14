"use client";
import {useEffect,useRef,useState} from "react";
import {isAlertTriggered,selectObservedChange} from "../engines/alerts/thresholds.ts";
type Rule={id:string;mint:string;direction:"below"|"above";threshold:number;lastNotifiedAt:number};
type Check={id:string;label:string;change:number|null;message:string};
const KEY="impulze.alert-rules.v1";
const validAddress=(v:string)=>/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v);
export function NotificationsClient(){
  const [rules,setRules]=useState<Rule[]>([]),[mint,setMint]=useState(""),[threshold,setThreshold]=useState("-10"),[direction,setDirection]=useState<"below"|"above">("below");
  const [ready,setReady]=useState(false),[loading,setLoading]=useState(false),[autoMonitor,setAutoMonitor]=useState(false),[message,setMessage]=useState(""),[checks,setChecks]=useState<Check[]>([]);
  const checkRef=useRef<()=>Promise<void>>(async()=>{});
  useEffect(()=>{try{const raw=localStorage.getItem(KEY);if(raw){const parsed:unknown=JSON.parse(raw);if(Array.isArray(parsed))setRules(parsed.filter((v):v is Rule=>!!v&&typeof v==="object"&&typeof v.id==="string"&&typeof v.mint==="string"&&typeof v.threshold==="number").map(v=>({...v,direction:v.direction==="above"?"above":"below"})));}}catch{setMessage("Saved alert rules could not be read.");}setReady(true);},[]);
  useEffect(()=>{if(ready)localStorage.setItem(KEY,JSON.stringify(rules));},[rules,ready]);
  function add(){
    const address=mint.trim(),level=Number(threshold);
    if(!validAddress(address)){setMessage("Enter a valid Solana mint address.");return;}
    if(!Number.isFinite(level)||level<=-100||level>100||level===0){setMessage("Threshold must be between -100% and +100%, excluding zero.");return;}
    if(rules.some(r=>r.mint===address&&r.direction===direction)){setMessage("An alert already exists for this mint and direction.");return;}
    setRules(v=>[{id:address+":"+direction,mint:address,direction,threshold:level,lastNotifiedAt:0},...v]);setMint("");setMessage("");
  }
  async function checkAll(){
    if(loading)return;
    if(!rules.length){setMessage("Add an alert rule first.");return;}
    setLoading(true);setMessage("");const out:Check[]=[];
    for(const rule of rules){
      try{
        const response=await fetch("/api/v1/pools?mint="+encodeURIComponent(rule.mint),{cache:"no-store"});
        const payload=await response.json() as {ok?:boolean;data?:Array<{change24hPct:number|null;name:string}>;error?:string};
        if(!response.ok||!payload.ok||!Array.isArray(payload.data))throw new Error(payload.error??"Market data unavailable");
        const changes=payload.data.map(p=>p.change24hPct).filter((v):v is number=>typeof v==="number"&&Number.isFinite(v));
        if(!changes.length){out.push({id:rule.id,label:rule.mint.slice(0,6)+"…",change:null,message:"No 24h change data"});continue;}
        const observed=selectObservedChange(changes,rule.direction);
        if(observed===null){out.push({id:rule.id,label:rule.mint.slice(0,6)+"…",change:null,message:"No finite 24h change data"});continue;}
        const triggered=isAlertTriggered(observed,rule.direction,rule.threshold);
        out.push({id:rule.id,label:payload.data[0]?.name??rule.mint.slice(0,6)+"…",change:observed,message:triggered?"Threshold reached":"No alert"});
        if(triggered&&"Notification"in window&&Notification.permission==="granted"&&Date.now()-rule.lastNotifiedAt>15*60*1000){
          new Notification("Impulze market alert",{body:rule.mint.slice(0,6)+"… 24h change "+(observed>0?"+":"")+observed.toFixed(2)+"% ("+(rule.direction==="below"?"≤":"≥")+" "+(rule.threshold>0?"+":"")+rule.threshold+"%)."});
          setRules(current=>current.map(r=>r.id===rule.id?{...r,lastNotifiedAt:Date.now()}:r));
        }
      }catch(e){out.push({id:rule.id,label:rule.mint.slice(0,6)+"…",change:null,message:e instanceof Error?e.message:"Check failed"});}
    }
    setChecks(out);setLoading(false);setMessage("Market checks completed. If auto-monitor is enabled, it repeats every two minutes while this page remains open and visible.");
  }
  checkRef.current=checkAll;
  useEffect(()=>{if(!autoMonitor||!ready||!rules.length)return;const timer=window.setInterval(()=>{if(!document.hidden)void checkRef.current();},120_000);return()=>window.clearInterval(timer);},[autoMonitor,ready,rules.length]);
  async function enable(){if(!("Notification"in window)){setMessage("Browser notifications are not supported here.");return;}const p=await Notification.requestPermission();setMessage("Browser notification permission: "+p);}
  return <div className="card">
    <h2>Local alert rules · {rules.length}</h2>
    <p className="muted">Create 24h percentage-change alerts above or below a threshold. Rules are stored in this browser. Checks can run manually or every two minutes while this page remains open. This is not a background worker or push service.</p>
    <form className="row" onSubmit={e=>{e.preventDefault();add();}}>
      <input value={mint} onChange={e=>setMint(e.target.value)} placeholder="Solana token mint" aria-label="Solana token mint" spellCheck={false}/>
      <select value={direction} onChange={e=>setDirection(e.target.value as "below"|"above")} aria-label="Alert direction"><option value="below">At or below</option><option value="above">At or above</option></select>
      <input value={threshold} onChange={e=>setThreshold(e.target.value)} placeholder="-10 or 25" aria-label="24 hour percentage threshold"/>
      <button className="btn" type="submit">Add alert</button>
    </form>
    <div className="row" style={{marginTop:12}}><button className="btn ghost" type="button" onClick={enable}>Enable browser notifications</button><button className="btn" type="button" onClick={checkAll} disabled={loading||!ready}>{loading?"Checking…":"Check now"}</button><button className="btn ghost" type="button" onClick={()=>setAutoMonitor(v=>!v)} disabled={!ready||!rules.length}>{autoMonitor?"Stop auto-monitor":"Auto-monitor every 2 min"}</button></div>
    {autoMonitor&&<p className="muted" role="status">Auto-monitor active · checks every two minutes while this tab is open and visible.</p>}{message&&<p className="muted" role="status">{message}</p>}
    {rules.length>0&&<div className="tbl-wrap" style={{marginTop:12}}><table><thead><tr><th>Mint</th><th>Condition</th><th className="r">Threshold</th><th>Action</th></tr></thead><tbody>{rules.map(r=><tr key={r.id}><td><code>{r.mint.slice(0,8)}…{r.mint.slice(-7)}</code></td><td>{r.direction==="below"?"At or below":"At or above"}</td><td className={`r num ${r.direction==="below"?"neg":"pos"}`}>{r.threshold>0?"+":""}{r.threshold.toFixed(1)}%</td><td><button type="button" className="btn ghost" onClick={()=>setRules(v=>v.filter(x=>x.id!==r.id))}>Remove</button></td></tr>)}</tbody></table></div>}
    {checks.length>0&&<div className="tbl-wrap" style={{marginTop:12}}><table><thead><tr><th>Token</th><th className="r">Observed 24h</th><th>Result</th></tr></thead><tbody>{checks.map(c=><tr key={c.id}><td>{c.label}</td><td className={c.change===null?"muted":c.change>0?"pos":"neg"}>{c.change===null?"—":(c.change>0?"+":"")+c.change.toFixed(2)+"%"}</td><td>{c.message}</td></tr>)}</tbody></table></div>}
  </div>;
}
