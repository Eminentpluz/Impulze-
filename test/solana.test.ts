import { test } from "node:test";
import assert from "node:assert/strict";
import { createHttpClient } from "../src/lib/http.ts";
import { createSolanaRpc, evaluateMint, parseMintAccount } from "../src/lib/providers/solana-rpc.ts";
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
  const clean = evaluateMint(parseMintAccount(fixture(null, null))!, "t");
  assert.deepEqual(clean.map((c) => c.status), ["pass", "pass", "pass"]);
  const risky = evaluateMint(parseMintAccount(fixture("Auth1", "Frz1"))!, "t");
  assert.equal(risky[0]!.status, "warn");
  assert.match(risky[0]!.evidence, /Auth1/);
  assert.equal(risky[1]!.status, "warn");
});

test("Token-2022 is flagged as not fully inspected; unknown programs are 'unknown'", () => {
  const t22 = evaluateMint(parseMintAccount(fixture(null, null, "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"))!, "t");
  assert.equal(t22[2]!.status, "warn");
  assert.match(t22[2]!.evidence, /NOT inspected/);
  assert.equal(evaluateMint(parseMintAccount(fixture(null, null, "Other"))!, "t")[2]!.status, "unknown");
});

test("non-mint accounts and malformed payloads are rejected", () => {
  assert.equal(parseMintAccount({ result: { value: null } }), null);
  assert.throws(() => parseMintAccount({ result: { value: { owner: "x", data: { parsed: { type: "account", info: {} } } } } }), /not a token mint/);
  assert.throws(() => parseMintAccount({}), /JSON-RPC/);
});

test("getMintReport end-to-end over a stubbed transport; report always carries limitations", async () => {
  const http = createHttpClient({ source: "solana-rpc", baseUrl: "https://rpc.test", fetchImpl: (async () => new Response(JSON.stringify(fixture(null, "Frz"))) ) as typeof fetch, sleep: async () => {} });
  const rpc = createSolanaRpc({ url: "https://rpc.test", isPublicDefault: false }, http);
  const r = await rpc.getMintReport(MINT);
  assert.equal(r.data.freezeAuthority, "Frz");
  assert.ok(r.data.limitations.some((l) => /not a safety guarantee/i.test(l)));
  await assert.rejects(rpc.getMintReport("not-an-address"), /Invalid Solana address/);
});

test("config never defaults secrets and flags the public RPC", () => {
  const c = loadConfig({});
  assert.equal(c.coingeckoKey, null);
  assert.equal(c.solanaRpcIsPublicDefault, true);
  assert.equal(loadConfig({ SOLANA_RPC_URL: "https://x", COINGECKO_PLAN: "pro" }).coingeckoPlan, "pro");
});
