import type { OhlcvCandle } from "../../lib/providers/geckoterminal.ts";
export interface ReplaySummary {
  candleCount:number;firstTimestamp:number;lastTimestamp:number;startClose:number;latestClose:number;
  netChangePct:number;high:number;low:number;totalVolume:number;positiveCandlePct:number;
}
/** GeckoTerminal returns candles newest-first; preserve that convention explicitly. */
export function summarizeReplay(candles:OhlcvCandle[]):ReplaySummary|null{
  if(!candles.length)return null;
  const newest=candles[0]!,oldest=candles[candles.length-1]!;
  if(!Number.isFinite(oldest.close)||oldest.close<=0||!Number.isFinite(newest.close))return null;
  const high=Math.max(...candles.map(c=>c.high)),low=Math.min(...candles.map(c=>c.low));
  const totalVolume=candles.reduce((sum,c)=>sum+(Number.isFinite(c.volume)&&c.volume>0?c.volume:0),0);
  const positive=candles.filter(c=>c.close>c.open).length;
  return {candleCount:candles.length,firstTimestamp:oldest.timestamp,lastTimestamp:newest.timestamp,startClose:oldest.close,latestClose:newest.close,netChangePct:(newest.close/oldest.close-1)*100,high,low,totalVolume,positiveCandlePct:positive/candles.length*100};
}
