import {test} from "node:test";
import assert from "node:assert/strict";
import {summarizeReplay} from "../src/engines/market/replay-summary.ts";
import type {OhlcvCandle} from "../src/lib/providers/geckoterminal.ts";
const candles:OhlcvCandle[]=[
 {timestamp:300,open:12,high:14,low:11,close:13,volume:50},
 {timestamp:200,open:10,high:13,low:9,close:12,volume:30},
 {timestamp:100,open:8,high:11,low:7,close:10,volume:20},
];
test("replay summary respects newest-first candle order",()=>{
 const summary=summarizeReplay(candles)!;
 assert.equal(summary.startClose,10);assert.equal(summary.latestClose,13);
 assert.ok(Math.abs(summary.netChangePct-30)<1e-9);assert.equal(summary.high,14);assert.equal(summary.low,7);
 assert.equal(summary.totalVolume,100);assert.equal(summary.positiveCandlePct,100);
});
test("replay summary returns null for empty or invalid baseline history",()=>{
 assert.equal(summarizeReplay([]),null);
 assert.equal(summarizeReplay([{timestamp:1,open:1,high:1,low:1,close:0,volume:1}]),null);
});
