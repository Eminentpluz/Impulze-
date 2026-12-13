import { createGeckoTerminal } from "../../../lib/providers/geckoterminal.ts";
import { estimateBuyImpact } from "../../../engines/simulation/what-if.ts";
import { usdCompact } from "../../../lib/format.ts";
import { Shell, Provenance, ErrorState } from "../../../components/ui.tsx";

export const dynamic = "force-dynamic";
const terminal = createGeckoTerminal();
const money = (value: number) => "$" + value.toLocaleString("en-US", { maximumFractionDigits: 2 });

export default async function WhatIf({ searchParams }: { searchParams: Promise<{ mint?: string; trade?: string }> }) {
  const params = await searchParams;
  const mint = (params.mint ?? "").trim();
  const parsedTrade = Number(params.trade ?? "10000");
  const trade = Number.isFinite(parsedTrade) && parsedTrade > 0 ? Math.min(parsedTrade, 100_000_000) : 10_000;
  let result: Awaited<ReturnType<typeof terminal.tokenPools>> | null = null;
  let error = "";
  if (mint) {
    try { result = await terminal.tokenPools(mint); }
    catch (e) { error = e instanceof Error ? e.message : "Provider unavailable"; }
  }
  const pool = result?.data?.[0] ?? null;
  let scenario: ReturnType<typeof estimateBuyImpact> | null = null;
  let scenarioError = "";
  if (pool?.liquidityUsd && pool.liquidityUsd > 0) {
    try { scenario = estimateBuyImpact(pool.liquidityUsd, trade); }
    catch (e) { scenarioError = e instanceof Error ? e.message : "Scenario unavailable"; }
  }
  return <Shell title="What If Simulator" sub="Stress-test a trade size against observed Solana pool liquidity. Estimates are indicative, not executable quotes.">
    <section className="card">
      <h2>AMM buy-side impact scenario</h2>
      <form method="get" className="row">
        <input name="mint" type="text" defaultValue={mint} placeholder="Paste Solana token mint address" aria-label="Token mint" spellCheck={false} />
        <input name="trade" type="text" defaultValue={String(trade)} placeholder="Trade size in USD" aria-label="Trade size in USD" />
        <button className="btn" type="submit">Run scenario</button>
      </form>
      {!mint && <p className="muted">Enter a token mint to load its GeckoTerminal pool liquidity and model a buy-side trade.</p>}
      {error && <ErrorState source="GeckoTerminal" error={new Error(error)} />}
      {mint && !error && !pool && <p className="muted">No pool with reported liquidity was returned for this mint.</p>}
      {scenario && pool && <>
        <div className="grid3" style={{ marginTop: 16 }}>
          <div className="card"><span className="muted">Observed pool liquidity</span><h2>{usdCompact(pool.liquidityUsd)}</h2></div>
          <div className="card"><span className="muted">Scenario trade size</span><h2>{money(scenario.tradeUsd)}</h2></div>
          <div className="card"><span className="muted">Estimated spot-price impact</span><h2 className="warn">{scenario.estimatedPostTradePriceImpactPct.toFixed(2)}%</h2></div>
        </div>
        <p className="muted">Pool: {pool.name} · DEX: {pool.dex ?? "not reported"} · Estimated quote reserve: {money(scenario.estimatedQuoteReserveUsd)}.</p>
        <p className="muted">Model: constant-product AMM, approximating quote-side reserves as 50% of reported total TVL. Excludes fees, routing, concentrated liquidity, pool composition and execution conditions. This is not a sell-off forecast or trading quote.</p>
        <Provenance meta={result!.meta} />
      </>}
      {scenarioError && <p className="warn">{scenarioError}</p>}
    </section>
  </Shell>;
}
