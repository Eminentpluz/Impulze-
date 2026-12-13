import { test } from "node:test";
import assert from "node:assert/strict";
import { parseHeliusTransferPage } from "../src/lib/providers/helius.ts";

test("parses Helius transfer records and pagination metadata", () => {
  const page = parseHeliusTransferPage({ result: { data: [{
    signature: "sig", slot: 123, blockTime: 1_700_000_000, type: "transfer",
    fromUserAccount: "sender", toUserAccount: "receiver", mint: "mint",
    amount: "2500000", decimals: 6, uiAmount: "2.5", confirmationStatus: "finalized",
  }], paginationToken: "next" } });
  assert.equal(page.data[0]?.uiAmount, "2.5");
  assert.equal(page.paginationToken, "next");
});

test("rejects malformed Helius transfer payloads", () => {
  assert.throws(() => parseHeliusTransferPage({ result: { data: [{ signature: 4 }] } }), /signature or mint/);
  assert.throws(() => parseHeliusTransferPage({ data: [] }), /result.data/);
});
