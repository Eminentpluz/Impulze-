import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateBuyImpact } from "../src/engines/simulation/what-if.ts";

test("estimates a buy-side price impact from half of reported TVL", () => {
  const result = estimateBuyImpact(1_000_000, 10_000);
  assert.equal(result.estimatedQuoteReserveUsd, 500_000);
  assert.ok(result.estimatedPostTradePriceImpactPct > 0);
  assert.ok(result.estimatedPostTradePriceImpactPct < 5);
  assert.equal(result.estimatedPriceRatio, (500_000 / 510_000) ** 2);
});

test("larger trades create larger estimated impact", () => {
  assert.ok(
    estimateBuyImpact(1_000_000, 100_000).estimatedPostTradePriceImpactPct >
    estimateBuyImpact(1_000_000, 10_000).estimatedPostTradePriceImpactPct,
  );
});

test("rejects missing or invalid liquidity and trade size", () => {
  assert.throws(() => estimateBuyImpact(0, 100), /Liquidity/);
  assert.throws(() => estimateBuyImpact(100, 0), /Trade size/);
  assert.throws(() => estimateBuyImpact(Number.NaN, 100), /Liquidity/);
});
