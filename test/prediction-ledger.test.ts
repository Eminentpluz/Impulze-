import {test} from "node:test";
import assert from "node:assert/strict";
import {evaluateForecast,forecastAccuracy} from "../src/engines/reputation/prediction-ledger.ts";
test("forecast remains open before expiry and unverified after expiry without a price",()=>{
 assert.equal(evaluateForecast({direction:"above",targetPrice:2,currentPrice:3,expiresAt:200,now:199}),"open");
 assert.equal(evaluateForecast({direction:"above",targetPrice:2,currentPrice:null,expiresAt:200,now:200}),"unverified");
});
test("forecast outcome is checked at expiry against the target price",()=>{
 assert.equal(evaluateForecast({direction:"above",targetPrice:2,currentPrice:2.1,expiresAt:200,now:200}),"hit");
 assert.equal(evaluateForecast({direction:"below",targetPrice:2,currentPrice:2.1,expiresAt:200,now:200}),"miss");
});
test("accuracy excludes open and unverified forecasts from its denominator",()=>{
 const stats=forecastAccuracy(["hit","miss","open","unverified"]);
 assert.deepEqual(stats,{resolved:2,hits:1,misses:1,accuracyPct:50,unverified:1,open:1});
});

import {resolveExpiryClose} from "../src/engines/reputation/prediction-ledger.ts";
import type {OhlcvCandle} from "../src/lib/providers/geckoterminal.ts";
test("expiry resolver uses the latest completed one-minute candle before expiry",()=>{
 const candles:OhlcvCandle[]=[
  {timestamp:240,open:4,high:5,low:3,close:4.5,volume:10},
  {timestamp:180,open:3,high:4,low:2,close:3.5,volume:8},
  {timestamp:120,open:2,high:3,low:1,close:2.5,volume:5},
 ];
 assert.deepEqual(resolveExpiryClose(candles,300_000),{price:4.5,priceAt:300_000});
});
test("expiry resolver refuses candles too far before expiry",()=>{
 const candles:OhlcvCandle[]=[{timestamp:60,open:1,high:1,low:1,close:1,volume:1}];
 assert.equal(resolveExpiryClose(candles,600_000),null);
});
