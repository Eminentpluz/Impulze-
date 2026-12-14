import { test } from "node:test";
import assert from "node:assert/strict";
import { createHttpClient } from "../src/lib/http.ts";
import { createSolanaRpc, parseMintAccount, parseSignatures, parseWalletActivity } from "../src/lib/providers/solana-rpc.ts";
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


test("RPC wallet activity derives token balance deltas with transaction evidence", () => {
  const wallet="11111111111111111111111111111111";
  const mint="So11111111111111111111111111111111111111112";
  const tx={result:{
    slot:123,blockTime:1_700_000_000,transaction:{message:{accountKeys:[{pubkey:wallet}]}},
    meta:{err:null,fee:5000,preBalances:[1_000_000_000],postBalances:[999_995_000],
      preTokenBalances:[{accountIndex:1,mint,owner:wallet,uiTokenAmount:{amount:"100",decimals:2}}],
      postTokenBalances:[{accountIndex:1,mint,owner:wallet,uiTokenAmount:{amount:"150",decimals:2}}]},
  }};
  const activity=parseWalletActivity(tx,wallet,"signature");
  assert.equal(activity?.status,"success");
  assert.equal(activity?.nativeLamportsDelta,"-5000");
  assert.deepEqual(activity?.tokenChanges,[{mint,delta:"0.5",decimals:2}]);
});

test("RPC wallet activity endpoint requests signatures then parses recent transactions", async () => {
  const wallet="11111111111111111111111111111111";
  const mint="So11111111111111111111111111111111111111112";
  const fetchImpl=(async(_url:string,init:RequestInit)=>{
    const body=JSON.parse(String(init.body)) as {method:string};
    const payload=body.method==="getSignaturesForAddress"?{jsonrpc:"2.0",id:1,result:[{signature:"signature"}]}:{
      jsonrpc:"2.0",id:"signature",result:{slot:1,blockTime:1,transaction:{message:{accountKeys:[{pubkey:wallet}]}},meta:{err:null,fee:1,preBalances:[10],postBalances:[9],preTokenBalances:[],postTokenBalances:[{accountIndex:1,mint,owner:wallet,uiTokenAmount:{amount:"7",decimals:0}}]}}
    };
    return new Response(JSON.stringify(payload),{status:200,headers:{"content-type":"application/json"}});
  }) as typeof fetch;
  const http=createHttpClient({source:"solana-rpc",baseUrl:"https://rpc.test",fetchImpl,sleep:async()=>{}});
  const result=await createSolanaRpc({url:"https://rpc.test",isPublicDefault:false},http).getWalletActivity(wallet,5);
  assert.equal(result.data.length,1);
  assert.equal(result.data[0]?.tokenChanges[0]?.delta,"7");
});


test("parses Solana JSON-RPC signature result envelope and rejects RPC errors", () => {
  assert.deepEqual(parseSignatures({jsonrpc:"2.0",id:1,result:[{signature:"sig-1"},{signature:"sig-2",err:null}]}),["sig-1","sig-2"]);
  assert.throws(() => parseSignatures({jsonrpc:"2.0",id:1,error:{code:-32005,message:"Node is behind"}}),/Node is behind/);
  assert.throws(() => parseSignatures([{signature:"not-an-rpc-envelope"}]),/JSON-RPC response object/);
});
