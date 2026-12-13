export interface ImpactScenario {
  liquidityUsd: number;
  tradeUsd: number;
  estimatedQuoteReserveUsd: number;
  estimatedPostTradePriceImpactPct: number;
  estimatedPriceRatio: number;
}

/**
 * Indicative constant-product AMM buy-side impact.
 * GeckoTerminal liquidity is treated as total two-sided TVL, so quote reserve
 * is approximated as half of TVL. This is a simplified scenario, not a quote:
 * it excludes fees, routing, concentrated liquidity, slippage tolerance and
 * token-specific pool composition.
 */
export function estimateBuyImpact(liquidityUsd: number, tradeUsd: number): ImpactScenario {
  if (!Number.isFinite(liquidityUsd) || liquidityUsd <= 0) throw new Error("Liquidity must be greater than zero.");
  if (!Number.isFinite(tradeUsd) || tradeUsd <= 0) throw new Error("Trade size must be greater than zero.");
  const quoteReserve = liquidityUsd / 2;
  const priceRatio = (quoteReserve / (quoteReserve + tradeUsd)) ** 2;
  return {
    liquidityUsd,
    tradeUsd,
    estimatedQuoteReserveUsd: quoteReserve,
    estimatedPostTradePriceImpactPct: (1 - priceRatio) * 100,
    estimatedPriceRatio: priceRatio,
  };
}
