import { allHealth } from "../../../lib/health.ts";
import { loadConfig } from "../../../lib/env.ts";
import { ageLabel } from "../../../lib/format.ts";
import { Shell } from "../../../components/ui.tsx";
export const dynamic = "force-dynamic";
const PROVIDERS=["coingecko","geckoterminal","solana-rpc","helius","anthropic","x-api"];
const tone={operational:"ok",degraded:"mid",down:"bad",unknown:""} as const;
export default function Status(){
  const cfg=loadConfig(),seen=new Map(allHealth().map(h=>[h.source,h]));
  return <Shell title="Data Health" sub="Observed provider health since this server started. Health is measured from real requests, not assumed.">
    {cfg.solanaRpcIsPublicDefault&&<div className="banner">Using the public Solana RPC. It is heavily rate limited and not suitable for production; set SOLANA_RPC_URL to a dedicated provider.</div>}
    {!cfg.coingeckoKey&&<div className="banner">No CoinGecko API key configured; the unauthenticated tier has stricter limits.</div>}
    {!cfg.heliusApiKey&&<div className="banner">Helius indexed transfer history is not configured. Smart Money falls back to a limited recent-activity view from standard Solana RPC; add HELIUS_API_KEY for indexed transfer records and pagination.</div>}
    {!cfg.anthropicApiKey&&<div className="banner">Claude AI analysis is not configured. AI Investigation currently shows the deterministic evidence brief only; add ANTHROPIC_API_KEY to enable narrative analysis.</div>}
    <div className="card tbl-wrap"><table><thead><tr><th>Provider</th><th>Status</th><th className="r">OK</th><th className="r">Failed</th><th className="r">Avg latency</th><th>Last success</th><th>Last error</th></tr></thead><tbody>
      {PROVIDERS.map(id=>{const h=seen.get(id),st=h?.status??"unknown";return <tr key={id}><td>{id}</td><td><span className={`pill ${tone[st]}`}>{st==="unknown"?"no requests yet":st}</span></td><td className="r num">{h?.successes??0}</td><td className="r num">{h?.failures??0}</td><td className="r num">{h?.avgLatencyMs??"-"}{h?.avgLatencyMs!=null?" ms":""}</td><td className="muted">{h?.lastSuccessAt?ageLabel(h.lastSuccessAt):"-"}</td><td className="muted" style={{whiteSpace:"normal"}}>{h?.lastError??"-"}</td></tr>;})}
    </tbody></table></div>
  </Shell>;
}
