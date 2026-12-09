import { test } from "node:test";
import assert from "node:assert/strict";
import { usdCompact, usdPrice, pct, ageLabel } from "../src/lib/format.ts";

test("formatters never invent values for nulls", () => {
  assert.equal(usdCompact(null), "n/a");
  assert.equal(usdPrice(null), "n/a");
  assert.equal(pct(null), "n/a");
});
test("formatters", () => {
  assert.equal(usdCompact(2_500_000_000), "$2.50B");
  assert.equal(usdCompact(1500), "$1.5K");
  assert.equal(pct(3.456), "+3.46%");
  assert.equal(pct(-1), "-1.00%");
  assert.equal(usdPrice(0.00001234), "$0.0000123");
  assert.equal(ageLabel(0, 90_000), "1m ago");
});
