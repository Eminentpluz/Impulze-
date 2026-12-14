import { estimateBuyImpact, type ImpactScenario } from "./what-if.ts";
export interface ScenarioMatrixCell extends ImpactScenario { liquidityReductionPct:number; tradeMultiple:number; }
export function buildScenarioMatrix(liquidityUsd:number,baseTradeUsd:number):ScenarioMatrixCell[]{
  if(!Number.isFinite(liquidityUsd)||liquidityUsd<=0)throw new Error("Liquidity must be greater than zero.");
  if(!Number.isFinite(baseTradeUsd)||baseTradeUsd<=0)throw new Error("Base trade size must be greater than zero.");
  const shocks=[0,25,50,75],multiples=[0.25,0.5,1,2];
  return shocks.flatMap(liquidityReductionPct=>multiples.map(tradeMultiple=>{
    const shockedLiquidity=liquidityUsd*(1-liquidityReductionPct/100);
    const scenario=estimateBuyImpact(shockedLiquidity,baseTradeUsd*tradeMultiple);
    return {...scenario,liquidityReductionPct,tradeMultiple};
  }));
}
