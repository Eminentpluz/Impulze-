import { test } from "node:test";
import assert from "node:assert/strict";
import { calculatePulse } from "../src/radar/pulse-score.ts";

test("Pulse score uses only observed metrics and renormalises available weights", () => {
  const full = calculatePulse({ liquidityUsd: 100_000, volume24hUsd: 500_000, change24hPct: 100 });
  assert.deepEqual(full.components, { liquidity: 5, turnover: 10, momentum: 10 });
  assert.equal(full.coverage, 100);
  assert.equal(full.score, 50);
  const partial = calculatePulse({ liquidityUsd: 100_000, volume24hUsd: null, change24hPct: null });
  assert.equal(partial.score, 17);
  assert.equal(partial.coverage, 38);
  assert.equal(calculatePulse({ liquidityUsd: null, volume24hUsd: null, change24hPct: null }).score, null);
});

test("Pulse score does not fabricate turnover when liquidity is zero or absent", () => {
  const zero = calculatePulse({ liquidityUsd: 0, volume24hUsd: 1000, change24hPct: null });
  assert.equal(zero.components.turnover, null);
  assert.equal(zero.score, 0);
  const noLiquidity = calculatePulse({ liquidityUsd: null, volume24hUsd: 1000, change24hPct: 50 });
  assert.equal(noLiquidity.components.turnover, null);
  assert.equal(noLiquidity.coverage, 38);
});

test("invalid numeric values are treated as unavailable", () => {
  const result = calculatePulse({ liquidityUsd: Number.NaN, volume24hUsd: Infinity, change24hPct: null });
  assert.equal(result.score, null);
  assert.equal(result.coverage, 0);
});
