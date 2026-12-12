export type Metric = "volume" | "liquidity" | "holdings" | "transfers" | "connections";
export const METRICS: readonly Metric[] = ["volume", "liquidity", "holdings", "transfers", "connections"];

/** One token/pool row as supplied by existing providers. null = the provider did not return it (never defaulted to 0). */
export interface MarketInput {
  mint: string | null;
  symbol: string;
  name: string;
  dex: string | null;
  poolAddress: string | null;
  priceUsd: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  change24hPct: number | null;
  capturedAt: string | null;
  source: string;
}

export interface Bubble {
  id: string;
  input: MarketInput;
  value: number;
  intensity: number; // 0..1
  radius: number;
  color: string;
}
export interface Exclusion { id: string; reason: "no_value_from_provider" | "non_positive_value" }
