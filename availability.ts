import type { Metric } from "./types.ts";

export interface Capabilities { market: boolean; holdings: boolean; indexer: boolean }
export type Availability = { status: "available" } | { status: "unavailable"; reason: string };

/** The UI must render the `reason` instead of any bubbles when a metric is unavailable. */
export function metricAvailability(metric: Metric, caps: Capabilities): Availability {
  switch (metric) {
    case "volume": case "liquidity":
      return caps.market ? { status: "available" } : { status: "unavailable", reason: "Market data providers are unavailable right now." };
    case "holdings":
      return caps.holdings ? { status: "available" } : { status: "unavailable", reason: "Solana RPC could not return token account data for this token." };
    case "transfers":
      return caps.indexer ? { status: "available" } : { status: "unavailable", reason: "Transfer history needs an indexed Solana data provider. None is configured; basic RPC has no complete transfer index." };
    case "connections":
      return caps.indexer ? { status: "available" } : { status: "unavailable", reason: "Wallet connections are built only from indexed transactions. No indexed provider is configured, so none are shown." };
  }
}
