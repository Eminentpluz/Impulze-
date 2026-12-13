import {loadConfig} from "../../../lib/env.ts";
import {Shell} from "../../../components/ui.tsx";
export const dynamic="force-dynamic";
type Item={name:string;status:string;detail:string;kind:"ok"|"warn"|"off"};
export default function Integrations(){
  const c=loadConfig();
  const items:Item[]=[
    {name:"CoinGecko",status:c.coingeckoKey?"API key configured":"Keyless tier",detail:c.coingeckoKey?"Server-side Pro/Demo key is present.":"Global markets and search can run on the unauthenticated tier with tighter limits.",kind:c.coingeckoKey?"ok":"warn"},
    {name:"GeckoTerminal",status:"Public API available",detail:"Trending pools, new pools, token pools and OHLCV are wired. Public rate limits apply.",kind:"ok"},
    {name:"Solana mainnet RPC",status:c.solanaRpcIsPublicDefault?"Public fallback":"Dedicated RPC configured",detail:c.solanaRpcIsPublicDefault?"Public mainnet RPC is rate limited. Set SOLANA_RPC_URL to Alchemy or another dedicated endpoint.":"A dedicated SOLANA_RPC_URL is configured; live request health is shown separately.",kind:c.solanaRpcIsPublicDefault?"warn":"ok"},
    {name:"Helius indexed transfers",status:c.heliusApiKey?"API key configured":"RPC fallback only",detail:c.heliusApiKey?"Transfer history uses Helius getTransfersByAddress when available (paid Developer+ plan; 10 credits per request).":"Smart Money falls back to up to 10 recent standard-RPC transactions; full indexed transfer history is unavailable.",kind:c.heliusApiKey?"ok":"warn"},
    {name:"Claude AI analysis",status:c.anthropicApiKey?"API key configured":"Not configured",detail:c.anthropicApiKey?"AI Investigation can request an evidence-grounded Claude summary.":"AI Investigation shows deterministic evidence only. Add ANTHROPIC_API_KEY to enable Claude analysis.",kind:c.anthropicApiKey?"ok":"warn"},
    {name:"Supabase",status:c.supabaseUrl&&c.supabaseAnonKey&&c.supabaseServiceRoleKey?"Credentials present":"Credentials incomplete",detail:"URL: "+(c.supabaseUrl?"present":"missing")+" · anon key: "+(c.supabaseAnonKey?"present":"missing")+" · service role: "+(c.supabaseServiceRoleKey?"present":"missing")+". Authentication, server persistence and RLS have not been verified against the live project.",kind:c.supabaseUrl&&c.supabaseAnonKey&&c.supabaseServiceRoleKey?"warn":"off"},
    {name:"Wallet attribution",status:c.walletAttributionApiKey?"Key present; adapter pending":"Not connected",detail:"A provider adapter and verified label provenance are still required. Impulze does not infer smart-money labels from behaviour alone.",kind:"off"},
    {name:"X API",status:c.xApiBearerToken?"Bearer token configured":"Token missing",detail:c.xApiBearerToken?"Recent public X search is wired. Historical mention spikes, sentiment and on-chain correlation remain pending.":"Add X_API_BEARER_TOKEN to enable recent public X search.",kind:c.xApiBearerToken?"ok":"warn"},
    {name:"Telegram",status:c.telegramBotToken?"Token present; adapter pending":"Not connected",detail:"Bot delivery and scheduled reports are not wired yet.",kind:"off"},
    {name:"Discord",status:c.discordBotToken?"Token present; adapter pending":"Not connected",detail:"Bot delivery and scheduled reports are not wired yet.",kind:"off"},
  ];
  return <Shell title="Integrations" sub="Configuration readiness, not a live uptime check. Secret values are never displayed.">
    <section className="card"><h2>Provider and service connections</h2><div className="tbl-wrap"><table><thead><tr><th>Service</th><th>Status</th><th>What this means</th></tr></thead><tbody>
      {items.map(item=><tr key={item.name}><td><strong>{item.name}</strong></td><td><span className={`pill ${item.kind==="ok"?"ok":item.kind==="warn"?"mid":""}`}>{item.status}</span></td><td style={{whiteSpace:"normal"}}>{item.detail}</td></tr>)}
    </tbody></table></div><p className="muted">Check <a href="/status">Data Health</a> for observed request health. A configured key does not prove the provider is reachable or that its plan includes the required API.</p></section>
  </Shell>;
}
