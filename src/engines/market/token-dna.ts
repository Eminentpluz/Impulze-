import type { PoolSummary } from "../../lib/providers/types.ts";

export type FingerprintBand = "very-low" | "low" | "moderate" | "high" | "very-high" | "unknown";
export interface TokenFingerprint {
  activity: "dormant" | "steady" | "active" | "intense" | "unknown";
  momentum: "strong-negative" | "negative" | "flat" | "positive" | "strong-positive" | "unknown";
  liquidityDepth: "thin" | "moderate" | "deep" | "unknown";
  turnover: number | null;
  dataCoverage: number;
  confidence: number;
  labels: string[];
  evidence: string[];
}
/** Descriptive pool fingerprint. It classifies observed market behaviour, not token safety or future returns. */
export function fingerprintPool(pool: Pick<PoolSummary,"liquidityUsd"|"volume24hUsd"|"change24hPct">): TokenFingerprint {
  const hasLiquidity=typeof pool.liquidityUsd==="number"&&Number.isFinite(pool.liquidityUsd)&&pool.liquidityUsd>0;
  const hasVolume=typeof pool.volume24hUsd==="number"&&Number.isFinite(pool.volume24hUsd)&&pool.volume24hUsd>=0;
  const hasMomentum=typeof pool.change24hPct==="number"&&Number.isFinite(pool.change24hPct);
  const coverage=[hasLiquidity,hasVolume,hasMomentum].filter(Boolean).length;
  const turnover=hasLiquidity&&hasVolume?pool.volume24hUsd!/pool.liquidityUsd!:null;
  const activity:TokenFingerprint["activity"]=turnover===null?"unknown":turnover<0.1?"dormant":turnover<1?"steady":turnover<5?"active":"intense";
  const momentum:TokenFingerprint["momentum"]=!hasMomentum?"unknown":pool.change24hPct!<=-20?"strong-negative":pool.change24hPct!< -5?"negative":pool.change24hPct!<=5?"flat":pool.change24hPct!<20?"positive":"strong-positive";
  const liquidityDepth:TokenFingerprint["liquidityDepth"]=!hasLiquidity?"unknown":pool.liquidityUsd!<25_000?"thin":pool.liquidityUsd!<250_000?"moderate":"deep";
  const labels:string[]=[];
  if(activity==="intense")labels.push("High turnover");
  if(activity==="dormant")labels.push("Low observed activity");
  if(momentum==="strong-positive")labels.push("Strong positive momentum");
  if(momentum==="strong-negative")labels.push("Sharp negative momentum");
  if(liquidityDepth==="thin")labels.push("Thin listed liquidity");
  if(coverage<3)labels.push("Incomplete data");
  const evidence=[
    hasLiquidity? "Listed liquidity: $"+pool.liquidityUsd!.toLocaleString("en-US",{maximumFractionDigits:0}) : "Liquidity unavailable",
    hasVolume? "Reported 24h volume: $"+pool.volume24hUsd!.toLocaleString("en-US",{maximumFractionDigits:0}) : "24h volume unavailable",
    hasMomentum? "Reported 24h price change: "+(pool.change24hPct!>0?"+":"")+pool.change24hPct!.toFixed(2)+"%" : "24h price change unavailable",
    turnover===null?"Turnover unavailable":"24h volume / listed liquidity: "+turnover.toFixed(2)+"×",
  ];
  return {activity,momentum,liquidityDepth,turnover,dataCoverage:Math.round(coverage/3*100),confidence:Math.round(coverage/3*100),labels,evidence};
}
