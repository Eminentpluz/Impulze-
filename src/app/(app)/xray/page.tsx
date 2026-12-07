import type { ReactNode } from "react";
import { loadConfig } from "../../../lib/env.ts";
import { createSolanaRpc } from "../../../lib/providers/solana-rpc.ts";
import { isSolanaAddress } from "../../../lib/validate.ts";
import { Shell, Provenance, ErrorState } from "../../../components/ui.tsx";

export const dynamic = "force-dynamic";

const cfg = loadConfig();
const rpc = createSolanaRpc({ url: cfg.solanaRpcUrl, isPublicDefault: cfg.solanaRpcIsPublicDefault });
const tone = { pass: "ok", warn: "mid", fail: "bad", unknown: "" } as const;

export default async function XRay({ searchParams }: { searchParams: Promise<{ mint?: string }> }) {
  const mint = ((await searchParams).mint ?? "").trim();
  let body: ReactNode = null;
  if (mint) {
    if (!isSolanaAddress(mint)) body = <div className="banner err" role="alert">That is not a valid Solana address (expected 32-44 base58 characters).</div>;
    else {
      try {
        const r = await rpc.getMintReport(mint);
        const d = r.data;
        body = (
          <>
            <div className="card">
              <h2>Mint</h2>
              <p className="mono" style={{ wordBreak: "break-all", margin: 0 }}>{d.mint}</p>
              <p className="muted num" style={{ margin: "8px 0 0" }}>decimals {d.decimals} · raw supply {d.supplyRaw}</p>
            </div>
            <div className="card"><h2>Authority checks ({d.checks.length})</h2>
              <div className="tbl-wrap"><table><thead><tr><th>Check</th><th>Result</th><th>Evidence</th></tr></thead>
                <tbody>{d.checks.map((c) => (<tr key={c.id}><td>{c.label}</td><td><span className={`pill ${tone[c.status]}`}>{c.status}</span></td><td style={{ whiteSpace: "normal" }}>{c.evidence}</td></tr>))}</tbody></table></div>
              <Provenance meta={r.meta} />
            </div>
            <div className="banner"><strong>Limitations.</strong><ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{d.limitations.map((l) => <li key={l}>{l}</li>)}</ul></div>
          </>
        );
      } catch (e) {
        body = <ErrorState source="Solana RPC" error={e} />;
      }
    }
  }
  return (
    <Shell title="Token X-Ray" sub="Early version: on-chain authority checks only. This is not a complete rug-check.">
      <form method="get" className="row" style={{ marginBottom: 16 }}>
        <label htmlFor="mint" className="muted">Token mint</label>
        <input id="mint" name="mint" type="text" defaultValue={mint} placeholder="Paste a Solana token mint address" autoComplete="off" spellCheck={false} />
        <button className="btn" type="submit">Scan</button>
      </form>
      {body}
    </Shell>
  );
}
