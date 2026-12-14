import {test} from "node:test";
import assert from "node:assert/strict";
import {isAlertTriggered,selectObservedChange} from "../src/engines/alerts/thresholds.ts";
test("downside and upside thresholds use the correct inequality",()=>{
 assert.equal(isAlertTriggered(-12,"below",-10),true);assert.equal(isAlertTriggered(-8,"below",-10),false);
 assert.equal(isAlertTriggered(25,"above",20),true);assert.equal(isAlertTriggered(15,"above",20),false);
});
test("directional observed change selects the extreme across a token's pools",()=>{
 assert.equal(selectObservedChange([-4,12,-18],"below"),-18);
 assert.equal(selectObservedChange([-4,12,-18],"above"),12);
 assert.equal(selectObservedChange([NaN,Infinity],"above"),null);
});
