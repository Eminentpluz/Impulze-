import { test } from "node:test";
import assert from "node:assert/strict";
import { parseOhlcv } from "../src/lib/providers/geckoterminal.ts";

test("parses OHLCV candles with source timestamps and USD volume",()=>{
  const rows=parseOhlcv({data:{attributes:{ohlcv_list:[
    [1_700_000_000,1.1,1.3,1.0,1.2,250_000],
    [1_700_000_060,1.2,1.4,1.1,1.35,300_000],
  ]}}});
  assert.equal(rows.length,2);
  assert.equal(rows[0]?.close,1.2);
  assert.equal(rows[1]?.volume,300_000);
});

test("rejects malformed OHLCV response shapes and values",()=>{
  assert.throws(()=>parseOhlcv({data:[]}),/OHLCV list/);
  assert.throws(()=>parseOhlcv({data:{attributes:{ohlcv_list:[[1,2,3]]}}}),/bad OHLCV candle/);
  assert.throws(()=>parseOhlcv({data:{attributes:{ohlcv_list:[[1,2,3,4,5,"nope"]]}}}),/invalid numbers/);
});
