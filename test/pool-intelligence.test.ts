import { test } from "node:test";
import assert from "node:assert/strict";
import { discoverAlphaCandidates, scorePools } from "../src/radar/pool-intelligence.ts";
import type { PoolSummary } from "../src/lib/providers/types.ts";
const pool = (address: string, overrides: Partial<PoolSummary> = {}): PoolSummary => ({
  address, name: address, dex: "raydium", baseTokenAddress: null, priceUsd: 1, liquidityUsd: 100_000,
  volume24hUsd: 100_000, change24hPct: 20, fdvUsd: null, createdAt: null, ...overrides,
});
test("shared scorer orders by Pulse score and preserves unavailable coverage", () => {
  const rows = scorePools([pool("low", { liquidityUsd: 1_000, volume24hUsd: 100, change24hPct: -10 }), pool("high", { liquidityUsd: 1_000_000, volume24hUsd: 1_000_000, change24hPct: 50 }), pool("unknown", { liquidityUsd: null, volume24hUsd: null, change24hPct: null })]);
  assert.equal(rows[0]?.address, "high"); assert.equal(rows[2]?.pulse.score, null); assert.equal(rows[2]?.pulse.coverage, 0);
});
test("Alpha Hunter prioritises new-pool feed and deduplicates addresses", () => {
  const candidates = discoverAlphaCandidates([pool("shared"), pool("new-only")], [pool("shared", { liquidityUsd: 9_000_000 }), pool("trend-only")]);
  assert.equal(candidates.length, 3); assert.equal(candidates.find((row) => row.address === "shared")?.discoverySource, "new-pool-feed");
  assert.deepEqual(candidates.filter((row) => row.discoverySource === "new-pool-feed").map((row) => row.address), ["shared", "new-only"]);
});
test("Alpha Hunter excludes pools below the minimum coverage threshold", () => {
  const candidates = discoverAlphaCandidates([pool("partial", { liquidityUsd: null })], [pool("complete")]);
  assert.deepEqual(candidates.map((row) => row.address), ["complete"]);
});
