import type { ReactNode } from "react";
import { loadConfig } from "../../../lib/env.ts";
import { createSolanaRpc } from "../../../lib/providers/solana-rpc.ts";
import { runTokenXRay } from "../../../engines/risk/xray.ts";
import { loadXRayIntel } from "../../../engines/risk/xray-intelligence.ts";
import { Shell, Provenance, ErrorState } from "../../../components/ui.tsx";
import { WatchlistButton } from "../../../components/WatchlistButton.tsx";

export const dynamic = "force-dynamic";

const cfg = loadConfig();
const rpc = createSolanaRpc({ url: cfg.solanaRpcUrl, isPublicDefault: cfg.solanaRpcIsPublicDefault });
const tone = { pass: "ok", warn: "mid", fail: "bad", unknown: "" } as const;

function Checks({ title, checks }: { title: string; checks: { id: string; label: string; status: "pass" | "warn" | "fail" | "unknown"; evidence: string }[] }) {
  return (
    <section className="card">
      <h2>{title} ({checks.length})</h2>
      <div className="tbl-wrap"><table><thead><tr><th>Check</th><th>Result</th><th>Evidence</th></tr></thead>
        <tbody>{checks.map((c) => <tr key={c.id}><td>{c.label}</td><td><span className={`pill ${tone[c.status]}`}>{c.status.toUpperCase()}</span></td><td style={{ whiteSpace: "normal" }}>{c.evidence}</td></tr>)}</tbody>
      </table></div>
    </section>
  );
}

export default async function XRay({ searchParams }: { searchParams: Promise<{ mint?: string }> }) {
  const mint = ((await searchParams).mint ?? "").trim();
  let body: ReactNode = null;
  if (mint) {
    const [out, intel] = await Promise.all([
      runTokenXRay(rpc, mint),
      loadXRayIntel(mint, cfg.solanaRpcUrl).catch((error: unknown) => ({ error: error instanceof Error ? error.message : "Additional intelligence unavailable." })),
    ]);
    if (!out.ok) {
      body = out.kind === "invalid-input"
        ? <div className="banner err" role="alert">{out.message}</div>
        : <ErrorState source="Solana RPC" error={new Error(out.message)} />;
    } else {
      const { account: d, checks, limitations } = out.report;
      const extra = "error" in intel ? null : intel;
      const allLimitations = extra ? extra.limitations : ["Additional holder, liquidity, extension and creator intelligence could not be loaded.", "A clean authority result is not a safety guarantee."];
      body = (
        <>
          <div className="card">
            <h2>Mint</h2>
            <p className="mono" style={{ wordBreak: "break-all", margin: 0 }}>{d.mint}</p>
            <div style={{ marginTop: 12 }}><WatchlistButton mint={d.mint} label={"Token " + d.mint.slice(0, 6)} /></div>
            <p className="muted num" style={{ margin: "8px 0 0" }}>decimals {d.decimals} · raw supply {d.supplyRaw}</p>
          </div>
          <Checks title="Authority security" checks={checks} />
          {extra ? <>
            <Checks title="Token extensions" checks={extra.extensionChecks} />
            <Checks title="Holder concentration" checks={extra.holderChecks} />
            {extra.holders.length > 0 && <div className="card">
              <h2>Largest observed token accounts</h2>
              <p className="muted">Top 20 token accounts only. Owner resolution is best-effort; pool and program accounts may be included.</p>
              <div className="tbl-wrap"><table><thead><tr><th>Account / owner</th><th>Amount</th><th>Supply share</th></tr></thead><tbody>
                {extra.holders.slice(0,10).map((h,i)=><tr key={h.owner + i}><td className="mono" style={{wordBreak:"break-all"}}>{h.owner}</td><td className="num">{h.amount}</td><td className="num">{h.sharePct.toFixed(2)}%</td></tr>)}
              </tbody></table></div>
            </div>}
            <Checks title="Liquidity risk" checks={extra.liquidityChecks} />
            {extra.pools.length > 0 && <div className="card">
              <h2>Indexed liquidity pools</h2>
              <div className="tbl-wrap"><table><thead><tr><th>Pool</th><th>Liquidity</th><th>24h volume</th></tr></thead><tbody>
                {extra.pools.slice(0,5).map((p,i)=><tr key={p.name+i}><td>{p.name}</td><td className="num">{p.liquidityUsd.toLocaleString("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0})}</td><td className="num">{p.volume24hUsd.toLocaleString("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0})}</td></tr>)}
              </tbody></table></div>
              <p className="muted">Source: GeckoTerminal. Pool liquidity is not proof of locked or burned liquidity.</p>
            </div>}
            <Checks title="Creator intelligence" checks={extra.creatorChecks} />
          </> : <div className="banner err">Additional intelligence unavailable: {"error" in intel ? intel.error : "unknown error"}</div>}
          <div className="banner"><strong>Scope and limitations.</strong><ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{[...limitations, ...allLimitations].map((l) => <li key={l}>{l}</li>)}</ul></div>
          <Provenance meta={out.meta} />
        </>
      );
    }
  }
  return (
    <Shell title="Token X-Ray" sub="Layered Solana risk investigation. Evidence-backed checks, with unavailable data kept explicit.">
      <form method="get" className="row" style={{ marginBottom: 16 }}>
        <label htmlFor="mint" className="muted">Token mint</label>
        <input id="mint" name="mint" type="text" defaultValue={mint} placeholder="Paste a Solana token mint address" autoComplete="off" spellCheck={false} />
        <button className="btn" type="submit">Scan</button>
      </form>
      {body}
    </Shell>
  );
}
