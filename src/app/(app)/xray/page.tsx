import type { ReactNode } from "react";
import { loadConfig } from "../../../lib/env.ts";
import { createSolanaRpc } from "../../../lib/providers/solana-rpc.ts";
import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { WRAPPED_SOL_MINT } from "../../../engines/market/overview.ts";
import { runTokenXRay } from "../../../engines/risk/xray.ts";
import { Shell, Provenance, ErrorState } from "../../../components/ui.tsx";

export const dynamic = "force-dynamic";

const cfg = loadConfig();
const rpc = createSolanaRpc({ url: cfg.solanaRpcUrl, isPublicDefault: cfg.solanaRpcIsPublicDefault });
const poolsProvider = createGeckoTerminal({ key: cfg.coingeckoKey, plan: cfg.coingeckoPlan });
const tone = { pass: "ok", warn: "mid", fail: "bad", unknown: "" } as const;
const money = (v: number | null) => v === null ? "Unavailable" : v >= 1_000_000 ? `$${(v / 1_000_000).toFixed(2)}M` : v >= 1_000 ? `$${(v / 1_000).toFixed(1)}K` : `$${v.toFixed(2)}`;

export default async function XRay({ searchParams }: { searchParams: Promise<{ mint?: string }> }) {
  const mint = ((await searchParams).mint ?? "").trim();
  let body: ReactNode = null;
  if (mint) {
    const out = await runTokenXRay(rpc, mint);
    if (!out.ok) {
      body = out.kind === "invalid-input"
        ? <div className="banner err" role="alert">{out.message}</div>
        : <ErrorState source="Solana RPC" error={new Error(out.message)} />;
    } else {
      const { account: d, checks, limitations } = out.report;
      const [largestResult, poolsResult] = await Promise.allSettled([
        rpc.getLargestTokenAccounts(mint),
        poolsProvider.tokenPools(mint),
      ]);
      const largest = largestResult.status === "fulfilled" ? largestResult.value : null;
      const pools = poolsResult.status === "fulfilled" ? poolsResult.value : null;
      const totalSupply = /^\\d+$/.test(d.supplyRaw) ? BigInt(d.supplyRaw) : 0n;
      const top10Raw = largest?.data.slice(0, 10).reduce((sum, item) => /^\\d+$/.test(item.amountRaw) ? sum + BigInt(item.amountRaw) : sum, 0n) ?? null;
      const top10Pct = top10Raw !== null && totalSupply > 0n ? Number((top10Raw * 10000n) / totalSupply) / 100 : null;
      const totalLiquidity = pools?.data.reduce((sum, pool) => sum + (pool.liquidityUsd ?? 0), 0) ?? null;
      const poolCount = pools?.data.length ?? null;
      const oldestPool = pools?.data.map(p => p.createdAt ? Date.parse(p.createdAt) : NaN).filter(Number.isFinite).sort((a,b)=>a-b)[0] ?? null;
      const riskSignals = [
        { label: "Mint authority", value: d.mintAuthority ? "Active" : "Revoked", status: d.mintAuthority ? "warn" : "pass", evidence: d.mintAuthority ? `Can still mint tokens: ${d.mintAuthority}` : "No mint authority detected." },
        { label: "Freeze authority", value: d.freezeAuthority ? "Active" : "Revoked", status: d.freezeAuthority ? "warn" : "pass", evidence: d.freezeAuthority ? `Can freeze token accounts: ${d.freezeAuthority}` : "No freeze authority detected." },
        { label: "Largest 10 token accounts", value: top10Pct === null ? "Unknown" : `${top10Pct.toFixed(2)}% of supply`, status: top10Pct === null ? "unknown" : top10Pct >= 50 ? "warn" : "pass", evidence: top10Pct === null ? "RPC concentration query unavailable." : "Share held by the 10 largest token accounts, not necessarily 10 unique owners. Excludes unreturned accounts." },
        { label: "Honeypot / sellability", value: "Not verified", status: "unknown", evidence: "No executed buy-then-sell simulation is connected. Authority and pool data cannot prove that a token can be sold." },
        { label: "Wallet bundles / snipers", value: "Not verified", status: "unknown", evidence: "No launch transaction clustering or common-funder analysis is connected. Largest token accounts are not bundle detection." },
        { label: "Token-2022 extensions", value: d.program === "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb" ? "Requires inspection" : "Classic SPL token", status: d.program === "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb" ? "warn" : "pass", evidence: d.program === "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb" ? "Transfer fees, hooks, permanent delegate and other extensions have not yet been decoded." : "Classic SPL Token program." },
      ] as const;
      const warningCount = riskSignals.filter(s => s.status === "warn").length;
      const unknownCount = riskSignals.filter(s => s.status === "unknown").length;
      const overall = warningCount > 0 ? "Risk signals found" : unknownCount > 0 ? "Incomplete assessment" : "No flagged checks";
      body = (
        <>
          {mint === WRAPPED_SOL_MINT ? <div className="banner"><strong>Wrapped SOL (WSOL).</strong> This is the canonical WSOL SPL mint. X-Ray checks this wrapped-token account and its pools, not a native SOL wallet balance.</div> : null}
          <div className="card">
            <h2>Token overview</h2>
            <p className="mono" style={{ wordBreak: "break-all", margin: 0 }}>{d.mint}</p>
            <p className="muted num" style={{ margin: "8px 0 0" }}>Decimals {d.decimals} · Raw supply {d.supplyRaw}</p>
            <div className="grid3" style={{ marginTop: 16 }}>
              <div><p className="muted">Known pools</p><strong>{poolCount ?? "Unavailable"}</strong></div>
              <div><p className="muted">Combined listed liquidity</p><strong>{money(totalLiquidity)}</strong></div>
              <div><p className="muted">Oldest listed pool</p><strong>{oldestPool ? new Date(oldestPool).toLocaleDateString() : "Unavailable"}</strong></div>
            </div>
            {pools && <Provenance meta={pools.meta} />}
            {!pools && <p className="muted">GeckoTerminal pool lookup unavailable.</p>}
          </div>
          <div className="card">
            <h2>Risk assessment · {overall}</h2>
            <p className="muted">This is an evidence checklist, not a guarantee or financial recommendation. Unknown means not checked, never safe.</p>
            <div className="tbl-wrap"><table><thead><tr><th>Signal</th><th>Finding</th><th>Evidence / limitation</th></tr></thead>
              <tbody>{riskSignals.map(s => <tr key={s.label}><td>{s.label}</td><td><span className={`pill ${tone[s.status]}`}>{s.value}</span></td><td style={{ whiteSpace: "normal", minWidth: 220 }}>{s.evidence}</td></tr>)}</tbody></table></div>
            {largest && <Provenance meta={largest.meta} />}
            {!largest && <p className="muted">Largest-account concentration could not be retrieved from this RPC provider.</p>}
          </div>
          <div className="card"><h2>On-chain authority checks ({checks.length})</h2>
            <div className="tbl-wrap"><table><thead><tr><th>Check</th><th>Result</th><th>Evidence</th></tr></thead>
              <tbody>{checks.map((c) => (<tr key={c.id}><td>{c.label}</td><td><span className={`pill ${tone[c.status]}`}>{c.status}</span></td><td style={{ whiteSpace: "normal" }}>{c.evidence}</td></tr>))}</tbody></table></div>
            <Provenance meta={out.meta} />
          </div>
          <div className="banner"><strong>Coverage limits.</strong><ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
            {limitations.map((l) => <li key={l}>{l}</li>)}
            <li>Top-account concentration is not unique-wallet concentration; custodial and pool accounts can distort it.</li>
            <li>Liquidity is the sum of GeckoTerminal pools returned for this mint, not proof that liquidity is locked or withdrawable.</li>
            <li>Honeypot/sellability simulation, bundle/sniper clustering, creator history, wash-trade detection and LP lock/burn verification are not connected yet.</li>
          </ul></div>
        </>
      );
    }
  }
  return (
    <Shell title="Token X-Ray" sub="On-chain authority, largest-account concentration and live Solana pool intelligence.">
      <form method="get" className="row" style={{ marginBottom: 16 }}>
        <label htmlFor="mint" className="muted">Token mint</label>
        <input id="mint" name="mint" type="text" defaultValue={mint} placeholder="Paste a Solana token mint address" autoComplete="off" spellCheck={false} />
        <button className="btn" type="submit">Scan</button>
      </form>
      {body}
    </Shell>
  );
}
