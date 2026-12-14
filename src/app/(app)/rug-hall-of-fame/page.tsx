import { loadConfig } from "../../../lib/env.ts";
import { createSolanaRpc } from "../../../lib/providers/solana-rpc.ts";
import { runTokenXRay } from "../../../engines/risk/xray.ts";
import { loadXRayIntel } from "../../../engines/risk/xray-intelligence.ts";
import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { Shell, Provenance, ErrorState, Empty } from "../../../components/ui.tsx";

export const dynamic = "force-dynamic";
const cfg = loadConfig();
const rpc = createSolanaRpc({ url: cfg.solanaRpcUrl, isPublicDefault: cfg.solanaRpcIsPublicDefault });
const terminal = createGeckoTerminal();
const tone = { pass: "ok", warn: "mid", fail: "bad", unknown: "" } as const;

export default async function RugHallOfFame({ searchParams }: { searchParams: Promise<{ mint?: string }> }) {
  const mint = ((await searchParams).mint ?? "").trim();
  const outcome = mint ? await runTokenXRay(rpc, mint) : null;
  let intel: Awaited<ReturnType<typeof loadXRayIntel>> | null = null;
  let intelError = "";
  let market: Awaited<ReturnType<typeof terminal.tokenPools>> | null = null;
  let marketError = "";
  if (mint && outcome?.ok) {
    const results = await Promise.allSettled([loadXRayIntel(mint, cfg.solanaRpcUrl), terminal.tokenPools(mint)]);
    if (results[0].status === "fulfilled") intel = results[0].value;
    else intelError = results[0].reason instanceof Error ? results[0].reason.message : "On-chain evidence unavailable";
    if (results[1].status === "fulfilled") market = results[1].value;
    else marketError = results[1].reason instanceof Error ? results[1].reason.message : "Market evidence unavailable";
  }
  const checks = outcome?.ok && intel ? [
    ...outcome.report.checks, ...intel.holderChecks, ...intel.liquidityChecks,
    ...intel.extensionChecks, ...intel.creatorChecks,
  ] : [];
  const flagged = checks.filter(c => c.status === "warn" || c.status === "fail");
  const unknown = checks.filter(c => c.status === "unknown");
  const pools = market?.data ?? [];
  return <Shell title="Rug Hall of Fame" sub="Evidence-led Solana risk case files. Investigate a mint, inspect the signals and verify the underlying sources.">
    <section className="card">
      <h2>Build a token case file</h2>
      <p className="muted">Enter a Solana token mint to assemble current authority, holder concentration, liquidity and token-extension evidence. A warning is a risk signal, not proof of a rug pull or fraud.</p>
      <form method="get" className="row">
        <input name="mint" type="text" defaultValue={mint} placeholder="Paste a Solana token mint address" aria-label="Solana token mint" autoComplete="off" spellCheck={false}/>
        <button className="btn" type="submit">Investigate case</button>
        {mint && <a className="btn ghost" href="/rug-hall-of-fame">Clear</a>}
      </form>
    </section>
    {!mint ? <section className="card">
      <h2>Evidence standards</h2>
      <div className="grid">
        <div><strong>Authority control</strong><p className="muted">Mint and freeze authority status, plus token program.</p></div>
        <div><strong>Holder concentration</strong><p className="muted">Top-account concentration and best-effort owner resolution.</p></div>
        <div><strong>Liquidity evidence</strong><p className="muted">Indexed pool liquidity. LP lock or burn is not inferred.</p></div>
        <div><strong>Creator attribution</strong><p className="muted">Sampled signature evidence only. The oldest sampled fee payer is not automatically the creator.</p></div>
      </div>
      <p className="muted">This is a live case-file investigator, not a fabricated list of confirmed rug pulls. A public historical hall of fame requires independently verified incident records and review before an entry can be labelled confirmed.</p>
    </section> : outcome && !outcome.ok ? <section className="card"><ErrorState source="Solana RPC" error={new Error(outcome.message)}/></section> : outcome?.ok ? <>
      <section className="card">
        <div className="row" style={{justifyContent:"space-between",alignItems:"flex-start"}}>
          <div><h2>Case evidence summary</h2><p className="mono" style={{wordBreak:"break-all"}}>{mint}</p></div>
          <span className="pill mid">Live snapshot</span>
        </div>
        <div className="grid">
          <div><strong className="num">{flagged.length}</strong><p className="muted">Warning / fail signals</p></div>
          <div><strong className="num">{checks.length}</strong><p className="muted">Checks returned</p></div>
          <div><strong className="num">{unknown.length}</strong><p className="muted">Unknown / unavailable</p></div>
          <div><strong className="num">{pools.length}</strong><p className="muted">Indexed pools</p></div>
        </div>
        <p className="muted">These counts describe returned checks only. Missing data is not treated as a pass. This snapshot does not determine intent, prove a rug pull, or provide a safety rating.</p>
      </section>
      {intelError ? <div className="banner err">Additional on-chain evidence unavailable: {intelError}</div> : intel ? <>
        <section className="card"><h2>Risk indicators ({flagged.length})</h2>
          {flagged.length ? <div className="tbl-wrap"><table><thead><tr><th>Signal</th><th>Status</th><th>Evidence</th><th>Source</th></tr></thead><tbody>{flagged.map(c=><tr key={c.id}><td>{c.label}</td><td><span className={`pill ${tone[c.status]}`}>{c.status.toUpperCase()}</span></td><td>{c.evidence}</td><td>{c.source}</td></tr>)}</tbody></table></div> : <Empty>No warning or fail signals were returned in the available checks. This is not a safety clearance.</Empty>}
        </section>
        <section className="card"><h2>Full evidence ledger ({checks.length})</h2>
          <div className="tbl-wrap"><table><thead><tr><th>Check</th><th>Result</th><th>Evidence</th><th>Source</th></tr></thead><tbody>{checks.map(c=><tr key={c.id}><td>{c.label}</td><td><span className={`pill ${tone[c.status]}`}>{c.status.toUpperCase()}</span></td><td>{c.evidence}</td><td>{c.source}</td></tr>)}</tbody></table></div>
        </section>
        {pools.length ? <section className="card"><h2>Indexed liquidity pools ({pools.length})</h2><div className="tbl-wrap"><table><thead><tr><th>Pool</th><th>DEX</th><th className="r">Liquidity</th><th className="r">24h volume</th></tr></thead><tbody>{pools.slice(0,10).map(p=><tr key={p.address}><td>{p.name}</td><td>{p.dex ?? "—"}</td><td className="r num">{p.liquidityUsd === null ? "—" : "$"+p.liquidityUsd.toLocaleString("en-US",{maximumFractionDigits:0})}</td><td className="r num">{p.volume24hUsd === null ? "—" : "$"+p.volume24hUsd.toLocaleString("en-US",{maximumFractionDigits:0})}</td></tr>)}</tbody></table></div>{market && <Provenance meta={market.meta}/>}</section> : marketError ? <div className="banner err">Market evidence unavailable: {marketError}</div> : <section className="card"><Empty>No indexed pools were returned for this mint.</Empty></section>}
        <section className="card"><h2>Coverage limitations</h2><ul>{[...outcome.report.limitations,...intel.limitations].map((item,i)=><li key={i}>{item}</li>)}</ul><Provenance meta={outcome.meta}/></section>
      </> : null}
    </> : null}
  </Shell>;
}
