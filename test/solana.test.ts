import { test } from "node:test";
import assert from "node:assert/strict";
import { createHttpClient } from "../src/lib/http.ts";
import { createSolanaRpc, parseMintAccount } from "../src/lib/providers/solana-rpc.ts";
import { evaluateMint, runTokenXRay } from "../src/engines/risk/xray.ts";
import { loadMarketOverview } from "../src/engines/market/overview.ts";
import { isSolanaAddress } from "../src/lib/validate.ts";
import { loadConfig } from "../src/lib/env.ts";

// FIXTURE shaped like a real getAccountInfo(jsonParsed) response. Not live data.
const fixture = (mintAuthority: string | null, freezeAuthority: string | null, owner = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA") => ({
  jsonrpc: "2.0", id: 1,
  result: { value: { owner, data: { parsed: { type: "mint", info: { decimals: 6, supply: "1000000000", mintAuthority, freezeAuthority, isInitialized: true } }, program: "spl-token" } } },
});
const MINT = "So11111111111111111111111111111111111111112";

test("address validation", () => {
  assert.ok(isSolanaAddress(MINT));
  for (const bad of ["", "abc", "0OIl" + "1".repeat(40), 5, null, MINT + "!"]) assert.equal(isSolanaAddress(bad), false);
});

test("revoked authorities pass, held authorities warn, with evidence text", () => {
  const clean = evaluateMint({ mint: MINT, ...parseMintAccount(fixture(null, null))! });
  assert.deepEqual(clean.map((c) => c.status), ["pass", "pass", "pass"]);
  const risky = evaluateMint({ mint: MINT, ...parseMintAccount(fixture("Auth1", "Frz1"))! });
  assert.equal(risky[0]!.status, "warn");
  assert.match(risky[0]!.evidence, /Auth1/);
  assert.equal(risky[1]!.status, "warn");
});

test("Token-2022 is flagged as not fully inspected; unknown programs are 'unknown'", () => {
  const t22 = evaluateMint({ mint: MINT, ...parseMintAccount(fixture(null, null, "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"))! });
  assert.equal(t22[2]!.status, "warn");
  assert.match(t22[2]!.evidence, /NOT inspected/);
  assert.equal(evaluateMint({ mint: MINT, ...parseMintAccount(fixture(null, null, "Other"))! })[2]!.status, "unknown");
});

test("non-mint accounts and malformed payloads are rejected", () => {
  assert.equal(parseMintAccount({ result: { value: null } }), null);
  assert.throws(() => parseMintAccount({ result: { value: { owner: "x", data: { parsed: { type: "account", info: {} } } } } }), /not a token mint/);
  assert.throws(() => parseMintAccount({}), /JSON-RPC/);
});

test("X-Ray engine end-to-end over a stubbed transport; report always carries limitations", async () => {
  const http = createHttpClient({ source: "solana-rpc", baseUrl: "https://rpc.test", fetchImpl: (async () => new Response(JSON.stringify(fixture(null, "Frz")))) as typeof fetch, sleep: async () => {} });
  const rpc = createSolanaRpc({ url: "https://rpc.test", isPublicDefault: false }, http);
  const r = await runTokenXRay(rpc, MINT);
  if (!r.ok) throw new Error("expected ok");
  assert.equal(r.report.account.freezeAuthority, "Frz");
  assert.ok(r.report.limitations.some((l) => /not a safety guarantee/i.test(l)));
  const bad = await runTokenXRay(rpc, "not-an-address");
  assert.ok(!bad.ok && bad.kind === "invalid-input");
});

test("X-Ray reports provider outage as an error, never as a result", async () => {
  const http = createHttpClient({ source: "solana-rpc", baseUrl: "https://rpc.test", retries: 0, fetchImpl: (async () => new Response("{}", { status: 500 })) as typeof fetch, sleep: async () => {} });
  const r = await runTokenXRay(createSolanaRpc({ url: "x", isPublicDefault: false }, http), MINT);
  assert.ok(!r.ok && r.kind === "provider-unavailable");
});

test("market overview: one provider failing does not blank the other", async () => {
  const meta = { source: "s", fetchedAt: 0, cached: false, stale: false, latencyMs: 1 };
  const out = await loadMarketOverview({
    market: { id: "m", listSolanaEcosystem: async () => { throw new Error("cg down"); } },
    pools: { id: "p", trendingPools: async () => ({ data: [], meta }), tokenPools: async () => ({ data: [], meta }) },
  });
  assert.ok(!out.coins.ok && out.coins.error === "cg down");
  assert.ok(out.pools.ok);
});

test("config never defaults secrets and flags the public RPC", () => {
  const c = loadConfig({});
  assert.equal(c.coingeckoKey, null);
  assert.equal(c.solanaRpcIsPublicDefault, true);
  assert.equal(loadConfig({ SOLANA_RPC_URL: "https://x", COINGECKO_PLAN: "pro" }).coingeckoPlan, "pro");
});
