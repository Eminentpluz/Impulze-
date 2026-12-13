import { loadConfig } from "../../../lib/env.ts";
import { createHeliusTransfers } from "../../../lib/providers/helius.ts";
import { createSolanaRpc } from "../../../lib/providers/solana-rpc.ts";
import { Shell, Provenance, ErrorState, Empty } from "../../../components/ui.tsx";
export const dynamic = "force-dynamic";
const cfg=loadConfig();
const rpc=createSolanaRpc({url:cfg.solanaRpcUrl,isPublicDefault:cfg.solanaRpcIsPublicDefault});
export default async function SmartMoney({searchParams}:{searchParams:Promise<{address?:string;mint?:string;cursor?:string}>}){
  const params=await searchParams,address=(params.address??"").trim(),mint=(params.mint??"").trim(),cursor=(params.cursor??"").trim();
  let heliusResult:Awaited<ReturnType<ReturnType<typeof createHeliusTransfers>["getTransfersByAddress"]>>|null=null;
  let rpcResult:Awaited<ReturnType<typeof rpc.getWalletActivity>>|null=null,error="";
  if(address){
    if(cfg.heliusApiKey){try{heliusResult=await createHeliusTransfers(cfg.heliusApiKey).getTransfersByAddress(address,{limit:100,...(mint?{mint}:{}),...(cursor?{paginationToken:cursor}:{})});}catch(e){error=e instanceof Error?e.message:"Helius request failed";}}
    if(!heliusResult){try{rpcResult=await rpc.getWalletActivity(address,10);}catch(e){if(!error)error=e instanceof Error?e.message:"Solana RPC request failed";}}
  }
  const transfers=heliusResult?.data.data??[],activity=rpcResult?.data??[];
  return <Shell title="Smart Money" sub="Inspect wallet movement evidence. Wallet activity alone is not proof of profitability or smart-money status.">
    <section className="card"><h2>Wallet activity explorer</h2>
      <form method="get" className="row">
        <input name="address" type="text" defaultValue={address} placeholder="Paste Solana wallet address" aria-label="Wallet address" spellCheck={false}/>
        <input name="mint" type="text" defaultValue={mint} placeholder="Optional token mint filter (Helius)" aria-label="Optional token mint" spellCheck={false}/>
        <button className="btn" type="submit">Inspect wallet</button>
      </form>
      {address&&!cfg.heliusApiKey&&<p className="muted">Using standard Solana RPC fallback: up to 10 recent signatures and parsed token-balance changes. Configure HELIUS_API_KEY for richer indexed transfer rows and pagination.</p>}
      {error&&<ErrorState source={cfg.heliusApiKey?"Helius / Solana RPC":"Solana RPC"} error={new Error(error)}/>}
      {!address&&<Empty>Enter a wallet address to inspect recent on-chain activity.</Empty>}
      {address&&heliusResult&&<><h3>Indexed transfers · {transfers.length}</h3><div className="tbl-wrap"><table><thead><tr><th>Time</th><th>Type</th><th>Direction</th><th>Mint</th><th className="r">Amount</th><th>Transaction</th></tr></thead><tbody>
        {transfers.map((row,i)=><tr key={row.signature+":"+i}><td>{row.blockTime?new Date(row.blockTime*1000).toLocaleString("en-US"):"—"}</td><td>{row.type}</td><td>{row.fromUserAccount===address?"OUT":row.toUserAccount===address?"IN":"RELATED"}</td><td><code>{row.mint.slice(0,5)}…{row.mint.slice(-5)}</code></td><td className="r num">{row.uiAmount??row.amount}</td><td><a href={"https://solscan.io/tx/"+encodeURIComponent(row.signature)} target="_blank" rel="noreferrer">Solscan ↗</a></td></tr>)}
      </tbody></table></div><Provenance meta={heliusResult.meta}/>{heliusResult.data.paginationToken&&<a className="btn ghost" href={"/smart-money?address="+encodeURIComponent(address)+(mint?"&mint="+encodeURIComponent(mint):"")+"&cursor="+encodeURIComponent(heliusResult.data.paginationToken)}>Load next 100 transfers ↗</a>}</>}
      {address&&rpcResult&&<><h3>Recent transaction balance changes · {activity.length}</h3>{activity.length===0?<Empty>No recent token balance changes were found in the returned signatures.</Empty>:<div className="tbl-wrap"><table><thead><tr><th>Time</th><th>Signature</th><th>Token balance changes</th><th className="r">SOL delta</th><th>Status</th></tr></thead><tbody>
        {activity.map(row=><tr key={row.signature}><td>{row.blockTime?new Date(row.blockTime*1000).toLocaleString("en-US"):"—"}</td><td><a href={"https://solscan.io/tx/"+encodeURIComponent(row.signature)} target="_blank" rel="noreferrer">{row.signature.slice(0,8)}… ↗</a></td><td>{row.tokenChanges.length?row.tokenChanges.map(change=><div key={change.mint}><code>{change.mint.slice(0,5)}…{change.mint.slice(-5)}</code> <strong className={change.delta.startsWith("-")?"neg":"pos"}>{change.delta}</strong></div>):"No owner-attributed token balance delta"}</td><td className="r num">{row.nativeLamportsDelta??"—"}</td><td>{row.status}</td></tr>)}
      </tbody></table></div>}<Provenance meta={rpcResult.meta}/></>}
      <p className="muted">RPC fallback is a recent transaction snapshot, not a complete indexed history. Token balance changes do not identify every counterparty. Smart-money scoring still requires historical cost basis, PnL, wallet attribution and time-window analysis. Top holders are not automatically smart money.</p>
    </section>
  </Shell>;
}
