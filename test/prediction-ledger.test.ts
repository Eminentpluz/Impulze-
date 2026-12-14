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
