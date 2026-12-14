import type {OhlcvCandle} from "../../lib/providers/geckoterminal.ts";

export type ForecastDirection="above"|"below";
export type ForecastOutcome="open"|"hit"|"miss"|"unverified";
export interface ForecastObservation {direction:ForecastDirection;targetPrice:number;currentPrice:number|null;expiresAt:number;now:number;}
export function evaluateForecast(observation:ForecastObservation):ForecastOutcome{
 const {direction,targetPrice,currentPrice,expiresAt,now}=observation;
 if(!Number.isFinite(targetPrice)||targetPrice<=0)return "unverified";
 if(now<expiresAt)return "open";
 if(currentPrice===null||!Number.isFinite(currentPrice)||currentPrice<=0)return "unverified";
 const reached=direction==="above"?currentPrice>=targetPrice:currentPrice<=targetPrice;
 return reached?"hit":"miss";
}
export function forecastAccuracy(outcomes:ForecastOutcome[]):{resolved:number;hits:number;misses:number;accuracyPct:number|null;unverified:number;open:number}{
 const hits=outcomes.filter(v=>v==="hit").length,misses=outcomes.filter(v=>v==="miss").length;
 const resolved=hits+misses;
 return {resolved,hits,misses,accuracyPct:resolved?hits/resolved*100:null,unverified:outcomes.filter(v=>v==="unverified").length,open:outcomes.filter(v=>v==="open").length};
}

/** Resolve against the latest completed 1-minute candle at or before expiry. */
export function resolveExpiryClose(candles:OhlcvCandle[],expiresAt:number,maxGapSeconds=180):{price:number;priceAt:number}|null{
 const expirySeconds=Math.floor(expiresAt/1000);
 const eligible=candles.filter(c=>Number.isFinite(c.timestamp)&&Number.isFinite(c.close)&&c.close>0&&c.timestamp+60<=expirySeconds&&expirySeconds-(c.timestamp+60)<=maxGapSeconds);
 eligible.sort((a,b)=>b.timestamp-a.timestamp);
 const candle=eligible[0];
 return candle?{price:candle.close,priceAt:(candle.timestamp+60)*1000}:null;
}
