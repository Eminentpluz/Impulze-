import type { Result } from "../http.ts";

export interface MarketCoin {
  id: string;
  symbol: string;
  name: string;
  /** CoinGecko's Solana platform contract address, never inferred from ticker. */
  solanaMint: string | null;
  rank: number | null;
  priceUsd: number | null;
  marketCapUsd: number | null;
  volume24hUsd: number | null;
  change24hPct: number | null;
}

export interface PoolSummary {
  address: string;
  name: string;
  dex: string | null;
  baseTokenAddress: string | null;
  quoteTokenAddress: string | null;
  priceUsd: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  change24hPct: number | null;
  fdvUsd: number | null;
  createdAt: string | null;
}

/** Provider contracts: the app depends on these, never on a vendor directly. */
export interface MarketDataProvider {
  readonly id: string;
  listSolanaEcosystem(limit: number): Promise<Result<MarketCoin[]>>;
}
export interface PoolDataProvider {
  readonly id: string;
  trendingPools(): Promise<Result<PoolSummary[]>>;
  tokenPools(mint: string): Promise<Result<PoolSummary[]>>;
  /** One paid on-chain API request for up to 30 token mints. */
  tokenPoolsMulti(mints: string[]): Promise<Result<PoolSummary[]>>;
}

export type CheckStatus = "pass" | "warn" | "fail" | "unknown";
export interface Check {
  id: string;
  label: string;
  status: CheckStatus;
  evidence: string;
  source: string;
}
/** Raw on-chain mint account as parsed from RPC. No judgement applied here. */
export interface MintAccount {
  mint: string;
  program: string;
  decimals: number;
  supplyRaw: string;
  mintAuthority: string | null;
  freezeAuthority: string | null;
}
