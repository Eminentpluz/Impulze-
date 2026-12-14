import { test } from "node:test";
import assert from "node:assert/strict";
import { buildBubbles, intensity, intensityColor, labelMode, lerpColor, momentumColor, radiusFor } from "../src/bubble/metrics.ts";
import { walletBubbleSizes } from "../src/bubble/wallet-bubble-sizing.ts";
import { applyFilters, matchesQuery, NO_FILTERS } from "../src/bubble/filters.ts";
import { computeConcentration } from "../src/bubble/concentration.ts";
import { buildConnections, parseTransfers, summarizeTransfers } from "../src/bubble/transfers.ts";
import { metricAvailability } from "../src/bubble/availability.ts";
import { packCircles } from "../src/bubble/pack.ts";
import { endpointList, tryEndpoints } from "../src/bubble/rpc-fallback.ts";
import { isSolanaAddress } from "../src/lib/validate.ts";
import type { MarketInput } from "../src/bubble/types.ts";

const A = "So11111111111111111111111111111111111111112";
const B = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const C = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const D = "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs";
const SIG = (n: number) => String(n).padStart(1, "5").padEnd(88, "A");

const row = (o: Partial<MarketInput> & { symbol: string }): MarketInput => ({
  mint: null, name: o.symbol, dex: "raydium", poolAddress: null, priceUsd: 1, liquidityUsd: 1000, volume24hUsd: 1000, change24hPct: 1,
  capturedAt: "2026-12-12T10:00:00Z", source: "geckoterminal", ...o,
});
const RANGE = { minR: 12, maxR: 80 };

test("holder cluster bubbles scale by token balance without flattening sub-one balances", () => {
  const sizes = walletBubbleSizes([0.05, 0.2, 1, 100]);
  assert.equal(sizes.length, 4);
  assert.ok(sizes[0]! < sizes[1]! && sizes[1]! < sizes[2]! && sizes[2]! < sizes[3]!);
  assert.ok(sizes[0]! >= 42 && sizes[3]! <= 84);
  assert.ok(walletBubbleSizes([null, 0, -1]).every((size) => size === 42));
  assert.deepEqual(walletBubbleSizes([5, 5, 5]), [Math.sqrt((42 ** 2 + 84 ** 2) / 2), Math.sqrt((42 ** 2 + 84 ** 2) / 2), Math.sqrt((42 ** 2 + 84 ** 2) / 2)]);
});

// ---- sizing and colour
test("intensity is log-normalised, bounded, monotonic; degenerate domains are safe", () => {
  assert.equal(intensity(10, 10, 1e6), 0);
  assert.equal(intensity(1e6, 10, 1e6), 1);
  assert.ok(intensity(1e3, 10, 1e6) > 0 && intensity(1e3, 10, 1e6) < 1);
  assert.ok(intensity(1e4, 10, 1e6) > intensity(1e3, 10, 1e6));
  assert.equal(intensity(5, 5, 5), 0.5);
  for (const bad of [0, -5, NaN]) assert.equal(intensity(bad, 10, 100), 0);
});

test("radius stays inside [minR,maxR] and grows with intensity (area-proportional)", () => {
  assert.equal(radiusFor(0, RANGE), 12);
  assert.equal(radiusFor(1, RANGE), 80);
  assert.equal(radiusFor(2, RANGE), 80);
  assert.equal(radiusFor(-1, RANGE), 12);
  assert.ok(radiusFor(0.5, RANGE) > radiusFor(0.25, RANGE));
  // Extra visible area (r² - minR²) tracks intensity directly.
  const fullArea = radiusFor(1, RANGE) ** 2 - RANGE.minR ** 2;
  const quarterArea = radiusFor(0.25, RANGE) ** 2 - RANGE.minR ** 2;
  assert.ok(Math.abs(fullArea / quarterArea - 4) < 1e-9);
});

test("colour ramps hit their endpoints; momentum colours are green/red/neutral", () => {
  assert.equal(intensityColor(0), "#2a2250");
  assert.equal(intensityColor(1), "#a78bfa");
  assert.equal(lerpColor("#000000", "#ffffff", 0.5), "#808080");
  assert.equal(momentumColor(50), "#24c78b");
  assert.equal(momentumColor(-50), "#f05c70");
  assert.equal(momentumColor(null), "#3a3a48");
  assert.equal(momentumColor(0), "#3a3a48");
});

test("buildBubbles sizes by the selected metric and EXCLUDES rows without data (no invented bubbles)", () => {
  const rows = [
    row({ symbol: "BIG", mint: A, volume24hUsd: 5_000_000, liquidityUsd: 10 }),
    row({ symbol: "MID", mint: B, volume24hUsd: 50_000, liquidityUsd: 9_000_000 }),
    row({ symbol: "NOVOL", mint: C, volume24hUsd: null }),
    row({ symbol: "ZERO", mint: D, volume24hUsd: 0 }),
  ];
  const vol = buildBubbles(rows, "volume", RANGE);
  assert.deepEqual(vol.bubbles.map((b) => b.input.symbol).sort(), ["BIG", "MID"]);
  assert.deepEqual(Object.fromEntries(vol.excluded.map((e) => [e.id, e.reason])), { [C]: "no_value_from_provider", [D]: "non_positive_value" });
  assert.ok(vol.bubbles.find((b) => b.input.symbol === "BIG")!.radius > vol.bubbles.find((b) => b.input.symbol === "MID")!.radius);
  const liq = buildBubbles(rows, "liquidity", RANGE);   // metric selector changes the sizing
  assert.ok(liq.bubbles.find((b) => b.input.symbol === "MID")!.radius > liq.bubbles.find((b) => b.input.symbol === "BIG")!.radius);
  assert.deepEqual(buildBubbles([], "volume", RANGE), { bubbles: [], excluded: [] });
  assert.equal(buildBubbles([row({ symbol: "X", volume24hUsd: null })], "volume", RANGE).bubbles.length, 0);
});

test("label mode degrades with bubble size so labels do not overflow", () => {
  assert.equal(labelMode(60), "symbol+value");
  assert.equal(labelMode(20), "symbol");
  assert.equal(labelMode(8), "none");
});

test("packing: no overlaps, inside the viewport, deterministic", () => {
  const circles = Array.from({ length: 40 }, (_, i) => ({ id: `t${i}`, r: 10 + ((i * 37) % 60) }));
  const W = 360, H = 520; // phone-sized viewport
  const p = packCircles(circles, W, H, 3);
  assert.equal(p.length, 40);
  for (const c of p) { assert.ok(c.x - c.r >= -0.001 && c.x + c.r <= W + 0.001 && c.y - c.r >= -0.001 && c.y + c.r <= H + 0.001, c.id); }
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
    assert.ok(Math.hypot(p[i]!.x - p[j]!.x, p[i]!.y - p[j]!.y) >= p[i]!.r + p[j]!.r - 1e-6, `${p[i]!.id}/${p[j]!.id} overlap`);
  }
  assert.deepEqual(packCircles(circles, W, H, 3), p);
  assert.deepEqual(packCircles([], W, H), []);
});

// ---- filters and search
const SET = [
  row({ symbol: "BONK", name: "Bonk", mint: A, dex: "raydium", liquidityUsd: 5e6, volume24hUsd: 2e6, change24hPct: 5 }),
  row({ symbol: "BONKY", name: "Fake Bonk", mint: B, dex: "orca", liquidityUsd: 500, volume24hUsd: 40, change24hPct: -9 }),
  row({ symbol: "WIF", name: "dogwifhat", mint: C, dex: "raydium", liquidityUsd: null, volume24hUsd: 9e5, change24hPct: null }),
];
test("search: symbol/name substring, exact mint, mint prefix >= 6 chars only", () => {
  assert.deepEqual(applyFilters(SET, { ...NO_FILTERS, query: "bonk" }).rows.map((r) => r.symbol), ["BONK", "BONKY"]);
  assert.deepEqual(applyFilters(SET, { ...NO_FILTERS, query: B }).rows.map((r) => r.symbol), ["BONKY"]);
  assert.equal(matchesQuery(SET[2]!, C.slice(0, 6)), true);
  assert.equal(matchesQuery(SET[2]!, C.slice(0, 3)), false);       // short prefixes do not match mints
  assert.equal(matchesQuery(SET[2]!, C.toLowerCase()), false);     // mints are case-sensitive
});
test("DEX, liquidity, volume and momentum filters change results; unknown values never pass a filter", () => {
  assert.deepEqual(applyFilters(SET, { ...NO_FILTERS, dex: "orca" }).rows.map((r) => r.symbol), ["BONKY"]);
  const liq = applyFilters(SET, { ...NO_FILTERS, minLiquidityUsd: 1000 });
  assert.deepEqual(liq.rows.map((r) => r.symbol), ["BONK"]);
  assert.equal(liq.droppedUnknown, 1);                               // WIF has no liquidity: dropped AND reported
  assert.deepEqual(applyFilters(SET, { ...NO_FILTERS, minVolumeUsd: 1e6 }).rows.map((r) => r.symbol), ["BONK"]);
  assert.deepEqual(applyFilters(SET, { ...NO_FILTERS, momentum: "negative" }).rows.map((r) => r.symbol), ["BONKY"]);
  assert.deepEqual(applyFilters(SET, { ...NO_FILTERS, momentum: "positive" }).rows.map((r) => r.symbol), ["BONK"]);
  assert.equal(applyFilters(SET, NO_FILTERS).rows.length, 3);
});

// ---- mint validation
test("invalid mint addresses are rejected", () => {
  assert.ok(isSolanaAddress(A));
  for (const bad of ["", "0x" + "a".repeat(40), "O".repeat(44), A + "!", A.slice(0, 10), null, undefined, 12345]) assert.equal(isSolanaAddress(bad), false);
});

// ---- holder concentration
test("concentration uses exact integer maths, sorts, and labels accounts as not owners", () => {
  const supply = "1000000000000000000000";                           // beyond float precision
  const r = computeConcentration([
    { address: "a2", amount: "100000000000000000000" }, { address: "a1", amount: "250000000000000000000" }, { address: "a3", amount: "50000000000000000000" },
  ], supply);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.deepEqual(r.report.accounts.map((a) => a.address), ["a1", "a2", "a3"]);
  assert.equal(r.report.accounts[0]!.sharePct, 25);
  assert.equal(r.report.top1Pct, 25);
  assert.equal(r.report.top5Pct, 40);
  assert.equal(r.report.accountsAreNotOwners, true);
  assert.match(r.report.note, /not unique wallets/);
});
test("concentration rejects bad inputs instead of guessing", () => {
  const ok = [{ address: "a", amount: "10" }];
  assert.deepEqual(computeConcentration(ok, "0"), { ok: false, error: "invalid_supply" });
  assert.deepEqual(computeConcentration(ok, "abc"), { ok: false, error: "invalid_supply" });
  assert.deepEqual(computeConcentration([], "100"), { ok: false, error: "no_accounts" });
  assert.deepEqual(computeConcentration([{ address: "a", amount: "-5" }], "100"), { ok: false, error: "invalid_account" });
  assert.deepEqual(computeConcentration([{ address: "a", amount: "1.5" }], "100"), { ok: false, error: "invalid_account" });
  assert.deepEqual(computeConcentration([{ address: "a", amount: "80" }, { address: "b", amount: "80" }], "100"), { ok: false, error: "inconsistent_totals" });
});

// ---- transfers and connections
const T = (o: Record<string, unknown> = {}) => ({ signature: SIG(1), index: 0, slot: 1, blockTime: 1_800_000_000, mint: A, from: B, to: C, amountRaw: "1000", decimals: 6, ...o });
test("transfer validation rejects malformed, duplicate and future records and counts them", () => {
  const now = 1_800_000_100;
  const { valid, rejected } = parseTransfers([
    T(), T(),                                                          // duplicate
    T({ signature: "short" }), T({ amountRaw: "-1" }), T({ amountRaw: "1.5" }), T({ from: "nope" }), T({ blockTime: 0 }),
    T({ signature: SIG(2), blockTime: now + 10_000 }),                // future
    "garbage", null,
  ], now);
  assert.equal(valid.length, 1);
  assert.equal(rejected.length, 9);
  assert.ok(rejected.some((r) => r.reason === "duplicate"));
  assert.ok(rejected.some((r) => r.reason === "blockTime in the future"));
  assert.deepEqual(parseTransfers({ not: "an array" }).valid, []);
});
test("time filter and summary", () => {
  const list = parseTransfers([T({ blockTime: 1_800_000_000 }), T({ signature: SIG(2), blockTime: 1_799_990_000, amountRaw: "500" }), T({ signature: SIG(3), blockTime: 1_800_000_050, amountRaw: "250" })], 1_800_000_100).valid;
  assert.deepEqual(summarizeTransfers(list, 1_799_999_000, 1_800_000_100), { count: 2, totalRaw: "1250", topFlows: [{ from: B, to: C, count: 2, totalRaw: "1250" }] });
  assert.equal(summarizeTransfers(list, 0, 1_800_000_100).count, 3);
  assert.equal(summarizeTransfers(list, 1, 2).count, 0);
});
test("wallet connections come ONLY from transfers and always carry signature evidence", () => {
  const list = parseTransfers([T(), T({ signature: SIG(2), amountRaw: "5" }), T({ signature: SIG(3), from: C, to: B }), T({ signature: SIG(4), from: B, to: B })], 1_800_000_100).valid;
  const edges = buildConnections(list);
  assert.equal(edges.length, 2);                                       // B>C and C>B; self-transfer makes no edge
  const bc = edges.find((e) => e.from === B && e.to === C)!;
  assert.equal(bc.transferCount, 2); assert.equal(bc.totalRaw, "1005"); assert.deepEqual(bc.evidence, [SIG(1), SIG(2)]);
  assert.ok(edges.every((e) => e.evidence.length > 0));
  assert.equal(buildConnections(list, { minTransfers: 2 }).length, 1);
  assert.deepEqual(buildConnections([]), []);                         // no transfers (e.g. holdings only) => no connections
});

// ---- metric selector / availability
test("metric selector: transfers and connections are unavailable without an indexer, with an explicit reason", () => {
  const caps = { market: true, holdings: true, indexer: false };
  assert.deepEqual(metricAvailability("volume", caps), { status: "available" });
  assert.deepEqual(metricAvailability("holdings", caps), { status: "available" });
  for (const m of ["transfers", "connections"] as const) {
    const a = metricAvailability(m, caps);
    assert.equal(a.status, "unavailable");
    assert.match(a.status === "unavailable" ? a.reason : "", /indexed/i);
  }
  assert.equal(metricAvailability("volume", { market: false, holdings: true, indexer: true }).status, "unavailable");
  assert.equal(metricAvailability("holdings", { market: true, holdings: false, indexer: true }).status, "unavailable");
  assert.equal(metricAvailability("transfers", { market: true, holdings: true, indexer: true }).status, "available");
});

// ---- RPC failure and fallback
test("endpoint list: configured first, mainnet fallback, never devnet/testnet/http/duplicates", () => {
  assert.deepEqual(endpointList("https://rpc.example.com/?api-key=SECRET"), ["https://rpc.example.com/?api-key=SECRET", "https://api.mainnet-beta.solana.com"]);
  assert.deepEqual(endpointList("https://api.devnet.solana.com"), ["https://api.mainnet-beta.solana.com"]);
  assert.deepEqual(endpointList("http://insecure.example.com"), ["https://api.mainnet-beta.solana.com"]);
  assert.deepEqual(endpointList(null), ["https://api.mainnet-beta.solana.com"]);
  assert.deepEqual(endpointList("https://api.mainnet-beta.solana.com"), ["https://api.mainnet-beta.solana.com"]);
});
test("fallback serves from the next endpoint and never leaks URLs or keys in errors", async () => {
  const eps = ["https://primary.example.com/?api-key=TOPSECRET", "https://api.mainnet-beta.solana.com"];
  const r = await tryEndpoints(eps, async (u) => { if (u.includes("primary")) throw new Error(`fetch failed for ${u}`); return "data"; });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.value, "data");
  assert.equal(r.endpoint, "api.mainnet-beta.solana.com");
  assert.equal(r.failed.length, 1);
  assert.ok(!JSON.stringify(r).includes("TOPSECRET"));
});
test("all endpoints failing yields an explicit failure, not data", async () => {
  const r = await tryEndpoints(["https://a.example.com", "https://b.example.com"], async () => { throw new Error("429"); });
  assert.equal(r.ok, false);
  assert.equal(r.failed.length, 2);
});
