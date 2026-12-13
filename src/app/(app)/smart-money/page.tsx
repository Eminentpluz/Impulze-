import { loadConfig } from "../../../lib/env.ts";
import { createHeliusTransfers } from "../../../lib/providers/helius.ts";
import { Shell, Provenance, ErrorState, Empty } from "../../../components/ui.tsx";
export const dynamic = "force-dynamic";
const cfg = loadConfig();
export default async function SmartMoney({ searchParams }: { searchParams: Promise<{ address?: string; mint?: string }> }) {
  const params=await searchParams, address=(params.address??"").trim(), mint=(params.mint??"").trim();
  let result: Awaited<ReturnType<ReturnType<typeof createHeliusTransfers>["getTransfersByAddress"]>>|null=null, error="";
  if(address&&cfg.heliusApiKey){try{result=await createHeliusTransfers(cfg.heliusApiKey).getTransfersByAddress(address,{limit:50,...(mint?{mint}:{})});}catch(e){error=e instanceof Error?e.message:"Helius request failed";}}
  const rows=result?.data.data??[];
  return <Shell title="Smart Money" sub="Inspect indexed wallet transfer evidence. Wallet activity is not proof of profitability or smart-money status.">
    <section className="card"><h2>Wallet transfer explorer</h2>
      <form method="get" className="row">
        <input name="address" type="text" defaultValue={address} placeholder="Paste Solana wallet address" aria-label="Wallet address" spellCheck={false}/>
        <input name="mint" type="text" defaultValue={mint} placeholder="Optional token mint filter" aria-label="Optional token mint" spellCheck={false}/>
        <button className="btn" type="submit">Inspect wallet</button>
      </form>
      {!cfg.heliusApiKey&&<div className="banner" style={{marginTop:14}}>HELIUS_API_KEY is not configured. Add the server-side key in Vercel to enable indexed transfer history. Alchemy/public RPC does not provide Helius's getTransfersByAddress method.</div>}
      {address&&!cfg.heliusApiKey&&<Empty>Transfer history is unavailable until the Helius key is configured.</Empty>}
      {error&&<ErrorState source="Helius" error={new Error(error)}/>}
      {address&&result&&rows.length===0&&<Empty>No transfers returned for this wallet and filter.</Empty>}
      {rows.length>0&&<><p className="muted">{rows.length} indexed transfer records · newest first · Helius mainnet.</p>
        <div className="tbl-wrap"><table><thead><tr><th>Time</th><th>Type</th><th>Direction</th><th>Mint</th><th className="r">Amount</th><th>Transaction</th></tr></thead><tbody>
          {rows.map((row,i)=><tr key={row.signature+":"+i}><td>{row.blockTime?new Date(row.blockTime*1000).toLocaleString("en-US"):"—"}</td><td>{row.type}</td><td>{row.fromUserAccount===address?"OUT":row.toUserAccount===address?"IN":"RELATED"}</td><td><code>{row.mint.slice(0,5)}…{row.mint.slice(-5)}</code></td><td className="r num">{row.uiAmount??row.amount}</td><td><a href={"https://solscan.io/tx/"+encodeURIComponent(row.signature)} target="_blank" rel="noreferrer">Solscan ↗</a></td></tr>)}
        </tbody></table></div>{result&&<Provenance meta={result.meta}/>}</>}
      <p className="muted">Smart-money scoring still requires cost basis, PnL, time-window analysis, wallet attribution and verifiable evidence. Top holders are not automatically smart money.</p>
    </section>
  </Shell>;
}
