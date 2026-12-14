import {test} from "node:test";
import assert from "node:assert/strict";
import {fingerprintPool} from "../src/engines/market/token-dna.ts";
test("fingerprint classifies intense turnover, strong momentum and thin depth from observed metrics",()=>{
 const result=fingerprintPool({liquidityUsd:10_000,volume24hUsd:80_000,change24hPct:27});
 assert.equal(result.activity,"intense");assert.equal(result.momentum,"strong-positive");assert.equal(result.liquidityDepth,"thin");
 assert.equal(result.turnover,8);assert.equal(result.dataCoverage,100);assert.equal(result.confidence,100);
});
test("fingerprint marks missing metrics unknown and lowers coverage",()=>{
 const result=fingerprintPool({liquidityUsd:null,volume24hUsd:500,change24hPct:null});
 assert.equal(result.activity,"unknown");assert.equal(result.momentum,"unknown");assert.equal(result.liquidityDepth,"unknown");
 assert.equal(result.dataCoverage,33);assert.equal(result.confidence,33);assert.ok(result.labels.includes("Incomplete data"));
});
test("zero volume is valid and classifies a dormant pool",()=>{
 const result=fingerprintPool({liquidityUsd:50_000,volume24hUsd:0,change24hPct:0});
 assert.equal(result.activity,"dormant");assert.equal(result.turnover,0);
});
