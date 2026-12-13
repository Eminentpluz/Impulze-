import {test} from "node:test";
import assert from "node:assert/strict";
import {parseAnthropicText} from "../src/lib/providers/anthropic.ts";
test("extracts text blocks from a Messages API response",()=>{assert.equal(parseAnthropicText({content:[{type:"thinking",thinking:"..."},{type:"text",text:"Findings\n- observed"}]}),"Findings\n- observed");});
test("rejects empty or malformed Messages API responses",()=>{assert.throws(()=>parseAnthropicText({content:[]}),/no text/);assert.throws(()=>parseAnthropicText({}),/unexpected/);});
