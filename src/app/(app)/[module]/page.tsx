import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { loadConfig } from "../../../lib/env.ts";
import { createCoinGecko } from "../../../lib/providers/coingecko.ts";
import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { getMarketOverview } from "../../../engines/market/service.ts";
import { SupabaseStore } from "../../../ingestion/supabase-store.ts";
import { Shell } from "../../../components/ui.tsx";

export const dynamic = "force-dynamic";

const MODULES: Record<string, { title: string; description: string; mode: string }> = {
  "pulse-radar": { title: "Pulse Radar", description: "Discover observed Solana market activity and compare emerging pools.", mode: "radar" },
  "bubble-universe": { title: "Bubble Universe", description: "Explore market activity as a visual map. Bubble size represents reported 24h volume.", mode: "bubbles" },
  "token-dna": { title: "Token DNA", description: "Build a transparent market profile from observed liquidity, volume and price behaviour.", mode: "dna" },
  "smart-money": { title: "Smart Money", description: "Wallet intelligence workspace. Wallet attribution requires indexed transaction history.", mode: "wallets" },
  "market-crime-scene": { title: "Market Crime Scene", description: "Investigative workspace for unusual market conditions. Signals are leads, not proof of misconduct.", mode: "crime" },
  "ai-investigation": { title: "AI Investigation", description: "Evidence-first investigation brief generated from observed market data. No unsupported AI claims.", mode: "investigation" },
  "market-time-machine": { title: "Market Time Machine", description: "Review the history currently retained by Impulze. Historical replay requires accumulated snapshots.", mode: "history" },
  "what-if-simulator": { title: "What If Simulator", description: "Explore illustrative liquidity scenarios using current reported pool liquidity.", mode: "simulator" },
  "alpha-hunter": { title: "Alpha Hunter", description: "Surface pools with notable activity and momentum using a transparent heuristic.", mode: "radar" },
  "rug-hall-of-fame": { title: "Rug Hall of Fame", description: "Evidence-led case archive. No unverified tokens are labelled rugs.", mode: "archive" },
  "prediction-ledger": { title: "Prediction Ledger", description: "A transparent signal ledger. Historical accuracy is unavailable until signals are timestamped and tracked.", mode: "ledger" },
  "developer-api": { title: "Developer API", description: "API integration workspace and current data contract overview.", mode: "api" },
  "media-reports": { title: "Media & Reports", description: "Create a concise market brief from live observations and share its evidence.", mode: "reports" },
  "community-intelligence": { title: "Community Intelligence", description: "Community research workspace. Submissions require moderation and contributor identity.", mode: "community" },
  integrations: { title: "Integrations", description: "Connected market data sources and integration coverage.", mode: "integrations" },
  watchlists: { title: "Watchlists", description: "Track tokens by mint address. Personal sync requires account authentication.", mode: "watchlists" },
  notifications: { title: "Notifications", description: "Configure market alerts. Delivery requires an authenticated notification channel.", mode: "notifications" },
  settings: { title: "Settings", description: "Application configuration and data coverage.", mode: "settings" },
};

const money = (v: number | null | undefined) => v == null || !Number.isFinite(v) ? "—" : v >= 1e9 ? "$" + (v / 1e9).toFixed(2) + "B" : v >= 1e6 ? "$" + (v / 1e6).toFixed(2) + "M" : v >= 1e3 ? "$" + (v / 1e3).toFixed(1) + "K" : "$" + v.toFixed(2);
const pct = (v: number | null | undefined) => v == null ? "—" : (v > 0 ? "+" : "") + v.toFixed(2) + "%";
const scorePool = (p: { liquidityUsd: number | null; volume24hUsd: number | null; change24hPct: number | null }) => {
  const liq = Math.max(0, p.liquidityUsd ?? 0);
  const vol = Math.max(0, p.volume24hUsd ?? 0);
  const momentum = Math.max(0, Math.min(1, ((p.change24hPct ?? 0) + 20) / 40));
  const liquidity = Math.max(0, Math.min(1, Math.log10(liq + 1) / 7));
  const turnover = Math.max(0, Math.min(1, vol / Math.max(liq, 1)));
  const activity = Math.max(0, Math.min(1, Math.log10(vol + 1) / 8));
  return Math.round((liquidity * 30 + turnover * 20 + momentum * 30 + activity * 20));
};

export default async function IntelligenceModule({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  const config = MODULES[module];
  if (!config) return <Shell title="Module not found" sub="Choose a module from the navigation."><p className="muted">This route is not registered as an Impulze module.</p><Link className="pair-link" href="/overview">Return to Overview</Link></Shell>;
  const env = loadConfig();
  let market: Awaited<ReturnType<typeof getMarketOverview>> | null = null;
  const store = env.supabaseUrl && env.supabaseServiceRoleKey
    ? new SupabaseStore(createClient(env.supabaseUrl, env.supabaseServiceRoleKey, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } }))
    : null;
  let loadError: string | null = null;
  try {
    market = await getMarketOverview({
      store,
      market: createCoinGecko({ key: env.coingeckoKey, plan: env.coingeckoPlan }),
      pools: createGeckoTerminal({ key: env.coingeckoKey, plan: env.coingeckoPlan }),
    }, 50);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Market providers unavailable";
  }
  const pools = market?.pools.items ?? [];
  const ranked = pools.map((pool) => ({ ...pool, pulse: scorePool(pool) })).sort((a, b) => b.pulse - a.pulse);
  const verified = market?.pools.freshness === "verified" && market?.pools.origin === "live";
  const marketFreshness = market?.pools.freshness ?? "unavailable";

  return (
    <Shell title={config.title} sub={config.description}>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 14 }}>
        <span className="pill">{verified ? "Live provider data" : marketFreshness === "stale" ? "Stale data" : "Data unavailable"}</span>
        <span className="muted">Generated {market?.generatedAt ? new Date(market.generatedAt).toLocaleString() : "—"}</span>
      </div>
      {loadError && <div className="banner err">{loadError}</div>}
      {config.mode === "radar" && <>
        <div className="grid3">
          <div className="card"><p className="muted">Observed pools</p><strong>{pools.length}</strong></div>
          <div className="card"><p className="muted">Combined listed liquidity</p><strong>{money(pools.reduce((n,p)=>n+(p.liquidityUsd??0),0))}</strong></div>
          <div className="card"><p className="muted">24h reported volume</p><strong>{money(pools.reduce((n,p)=>n+(p.volume24hUsd??0),0))}</strong></div>
        </div>
        <div className="card">
          <h2>Pulse ranking · observed pools</h2>
          <p className="muted">Heuristic score (0–100): liquidity 30%, turnover 20%, 24h momentum 30%, reported activity 20%. This is a sorting aid, not a prediction or investment rating.</p>
          {ranked.length ? <div className="tbl-wrap"><table><thead><tr><th>Rank</th><th>Pool</th><th>DEX</th><th className="r">Pulse</th><th className="r">Liquidity</th><th className="r">Volume 24h</th><th className="r">24h</th><th>Investigate</th></tr></thead><tbody>{ranked.map((p,i)=><tr key={p.address}><td className="num">{i+1}</td><td>{p.name}</td><td className="muted">{p.dex??"—"}</td><td className="r num">{p.pulse}/100</td><td className="r num">{money(p.liquidityUsd)}</td><td className="r num">{money(p.volume24hUsd)}</td><td className={p.change24hPct!=null&&p.change24hPct>=0?"r pos":"r neg"}>{pct(p.change24hPct)}</td><td>{p.baseTokenMint?<Link className="pair-link" href={"/xray?mint="+encodeURIComponent(p.baseTokenMint)}>Open X-Ray ↗</Link>:"Mint unavailable"}</td></tr>)}</tbody></table></div> : <p className="muted">No provider pool observations returned. Check Data Health.</p>}
          <p className="muted">Source: GeckoTerminal · pool records are provider observations, not verified token safety.</p>
        </div>
      </>}
      {config.mode === "bubbles" && <div className="card"><h2>Market activity map</h2><div className="bubble-grid">{ranked.slice(0,24).map((p)=><Link key={p.address} href={p.baseTokenMint?"/xray?mint="+encodeURIComponent(p.baseTokenMint):"#"} className="bubble" style={{"--bubble": Math.max(72,Math.min(148,72+Math.log10((p.volume24hUsd??0)+1)*9))+"px"} as React.CSSProperties}><strong>{p.name.split(" / ")[0]}</strong><small>{money(p.volume24hUsd)}</small></Link>)}</div><p className="muted">Bubble size is scaled by reported 24h volume. This view does not map holder relationships.</p></div>}
      {config.mode === "dna" && <div className="card"><h2>Observed token behaviour</h2><div className="tbl-wrap"><table><thead><tr><th>Pair</th><th>Liquidity</th><th>Volume</th><th>Turnover</th><th>24h momentum</th><th>Data</th></tr></thead><tbody>{ranked.map(p=><tr key={p.address}><td>{p.name}</td><td className="num">{money(p.liquidityUsd)}</td><td className="num">{money(p.volume24hUsd)}</td><td className="num">{p.liquidityUsd?((p.volume24hUsd??0)/p.liquidityUsd).toFixed(2)+"×":"—"}</td><td>{pct(p.change24hPct)}</td><td>{p.baseTokenMint?<Link className="pair-link" href={"/xray?mint="+encodeURIComponent(p.baseTokenMint)}>Inspect</Link>:"Mint unavailable"}</td></tr>)}</tbody></table></div></div>}
      {config.mode === "simulator" && <div className="card"><h2>Liquidity stress scenarios</h2><p className="muted">Illustrative arithmetic only. Select a pool below and compare hypothetical liquidity reductions. This does not model order-book depth, slippage or actual price impact.</p>{ranked.slice(0,12).map(p=><div key={p.address} className="scenario"><div><strong>{p.name}</strong><div className="muted">Current listed liquidity: {money(p.liquidityUsd)}</div></div><div className="scenario-values">{[10,25,50,75].map(drop=><span key={drop}>{drop}% reduction<br/><b>{money((p.liquidityUsd??0)*(1-drop/100))}</b></span>)}</div></div>)}</div>}
      {config.mode === "investigation" || config.mode === "reports" || config.mode === "crime" ? <div className="card"><h2>Evidence brief</h2><p>Impulze currently observes {pools.length} provider-reported Solana pools in this response. The highest ranked observed pool is {ranked[0]?.name ?? "not available"} with a heuristic Pulse score of {ranked[0]?.pulse ?? "—"}.</p><p className="muted">Evidence source: GeckoTerminal pool observations. Generated at {market?.generatedAt ?? "—"}. Confidence is limited by provider coverage and freshness. No wallet attribution, coordinated trading, fraud, or criminal activity is inferred from these market metrics.</p><Link className="btn" href="/overview">Review source market data</Link></div> : null}
      {config.mode === "integrations" && <div className="card"><h2>Provider integrations</h2><ul><li>CoinGecko: {market?.coins.freshness ?? "unavailable"} market data</li><li>GeckoTerminal: {market?.pools.freshness ?? "unavailable"} Solana pool data</li><li>Solana mainnet RPC: used by Token X-Ray for mint account checks</li><li>Supabase: ingestion persistence configured server-side; historical freshness must be checked in Data Health.</li></ul></div>}
      {["wallets","history","archive","ledger","api","community","watchlists","notifications","settings"].includes(config.mode) && <div className="card"><h2>Current capability and data boundary</h2>
        {config.mode==="wallets" ? <p>Wallet-level smart-money labels are not enabled. A reliable implementation needs indexed transaction history, wallet attribution rules and evidence links. Impulze will not invent profitable wallets or call top token holders smart money.</p> : null}
        {config.mode==="history" ? <p>Historical replay is limited to snapshots actually retained in the Impulze database. The current page does not fabricate backfilled candles or past wallet activity. Continue collecting snapshots to build a replayable timeline.</p> : null}
        {config.mode==="archive" ? <p>No token is added to a rug archive without independently verifiable evidence and a documented case. X-Ray's authority and concentration checks are not proof of a rug pull.</p> : null}
        {config.mode==="ledger" ? <p>Prediction accuracy requires immutable, timestamped signals and later outcome evaluation. No historical hit rate is displayed until those records exist.</p> : null}
        {config.mode==="api" ? <p>The repository currently exposes the protected ingestion endpoint only. A public developer API, user API keys, usage metering and webhooks are not yet provisioned. Do not distribute the ingestion endpoint or its secret.</p> : null}
        {config.mode==="community" ? <p>Community submissions are not yet persisted or moderated. This workspace intentionally does not accept unverified accusations about tokens or wallets.</p> : null}
        {config.mode==="watchlists" ? <p>Token investigations can be opened directly by mint address. Cross-device personal watchlists require user authentication and are not yet enabled in this deployment.</p> : null}
        {config.mode==="notifications" ? <p>Alert delivery is not configured. No notification is claimed as delivered until an authenticated delivery provider is connected.</p> : null}
        {config.mode==="settings" ? <p>Provider credentials and database secrets are managed in server-side deployment environment variables. They are never displayed in this browser interface.</p> : null}
        <p className="muted">This module is an honest capability surface, not a claim that unavailable infrastructure is complete.</p>
      </div>}
      {config.mode !== "wallets" && config.mode !== "history" && config.mode !== "archive" && config.mode !== "ledger" && config.mode !== "api" && config.mode !== "community" && config.mode !== "watchlists" && config.mode !== "notifications" && config.mode !== "settings" && !pools.length && <div className="banner">No live pool observations are available right now. Visit Data Health to inspect provider status.</div>}
      <div className="row"><Link className="pair-link" href="/overview">Overview</Link><Link className="pair-link" href="/status">Data Health</Link><Link className="pair-link" href="/xray">Token X-Ray</Link></div>
    </Shell>
  );
}
