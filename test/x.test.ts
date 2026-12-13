import {test} from "node:test";
import assert from "node:assert/strict";
import {parseXSearch} from "../src/lib/providers/x.ts";
test("parses X recent search posts and expanded author details",()=>{
 const result=parseXSearch({data:[{id:"1",text:"Solana activity",author_id:"a",created_at:"2026-12-13T00:00:00Z",public_metrics:{like_count:3,retweet_count:2,reply_count:1,quote_count:0,impression_count:50}}],includes:{users:[{id:"a",username:"builder",name:"Builder",verified:true}]},meta:{result_count:1,next_token:"next"}});
 assert.equal(result.data[0]?.username,"builder");assert.equal(result.data[0]?.likes,3);assert.equal(result.nextToken,"next");
});
test("handles empty results and rejects malformed responses",()=>{assert.equal(parseXSearch({meta:{result_count:0}}).data.length,0);assert.throws(()=>parseXSearch(null),/response object/);});
