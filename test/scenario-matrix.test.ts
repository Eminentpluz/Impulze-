import {test} from "node:test";
import assert from "node:assert/strict";
import {buildScenarioMatrix} from "../src/engines/simulation/scenario-matrix.ts";
test("scenario matrix compares four trade sizes across four liquidity shocks",()=>{
 const rows=buildScenarioMatrix(1_000_000,10_000);
 assert.equal(rows.length,16);
 assert.equal(rows[0]?.liquidityReductionPct,0);assert.equal(rows[0]?.tradeMultiple,0.25);
 assert.equal(rows[15]?.liquidityReductionPct,75);assert.equal(rows[15]?.tradeMultiple,2);
});
test("higher trade size and lower liquidity produce higher estimated impact",()=>{
 const rows=buildScenarioMatrix(1_000_000,10_000);
 const low=rows.find(r=>r.liquidityReductionPct===0&&r.tradeMultiple===0.25)!;
 const high=rows.find(r=>r.liquidityReductionPct===75&&r.tradeMultiple===2)!;
 assert.ok(high.estimatedPostTradePriceImpactPct>low.estimatedPostTradePriceImpactPct);
});
test("scenario matrix rejects invalid reserves and trade sizes",()=>{
 assert.throws(()=>buildScenarioMatrix(0,100));
 assert.throws(()=>buildScenarioMatrix(100,0));
});
