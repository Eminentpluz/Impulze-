import { test } from "node:test";
import assert from "node:assert/strict";
import { dedupeTokenPools, tokenDiscoveryStats } from "../src/radar/token-discovery.ts";
import type { PoolSummary } from "../src/lib/providers/types.ts";

const pool = (overrides: Partial<PoolSummary> = {}): PoolSummary => ({
  address: "pool-a",
  name: "AAA / SOL",
  dex: "raydium",
  baseTokenAddress: "mint-aaa",
  priceUsd: 1,
  liquidityUsd: 100,
  volume24hUsd: 500,
  change24hPct: 5,
  fdvUsd: 10_000,
  createdAt: null,
  ...overrides,
});

test("deduplicates pools by base token mint and keeps the strongest liquidity pool", () => {
  const result = dedupeTokenPools([
    pool({ address: "pool-low", liquidityUsd: 100, volume24hUsd: 900 }),
    pool({ address: "pool-high", liquidityUsd: 500, volume24hUsd: 300 }),
    pool({ address: "pool-b", baseTokenAddress: "mint-bbb", name: "BBB / SOL" }),
  ]);
  assert.equal(result.length, 2);
  assert.equal(result.find((row) => row.baseTokenAddress === "mint-aaa")?.address, "pool-high");
});

test("uses pool address when a base token mint is unavailable", () => {
  const result = dedupeTokenPools([
    pool({ address: "unknown-a", baseTokenAddress: null }),
    pool({ address: "unknown-b", baseTokenAddress: null }),
  ]);
  assert.equal(result.length, 2);
});

test("reports observed pool, unique token and unresolved mint counts", () => {
  const observed = [
    pool({ address: "a" }),
    pool({ address: "b" }),
    pool({ address: "c", baseTokenAddress: null }),
  ];
  const unique = dedupeTokenPools(observed);
  assert.deepEqual(tokenDiscoveryStats(observed, unique), {
    poolsObserved: 3,
    tokensDiscovered: 2,
    poolsWithoutMint: 1,
  });
});
