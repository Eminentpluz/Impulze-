import { createHttpClient, type HttpClient } from "../http.ts";
import { trackerFor } from "../health.ts";
import { isRecord, num } from "../validate.ts";
import type { MarketCoin, MarketDataProvider } from "./types.ts";

export function createCoinGecko(cfg: { key: string | null; plan: "demo" | "pro" }, client?: HttpClient): MarketDataProvider {
  const pro = cfg.plan === "pro" && cfg.key;
  const http =
    client ??
    createHttpClient({
      source: "coingecko",
      baseUrl: pro ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3",
      headers: cfg.key ? { [pro ? "x-cg-pro-api-key" : "x-cg-demo-api-key"]: cfg.key } : {},
      minIntervalMs: 2100, // free/demo tier is ~30 calls/min
      cacheTtlMs: 60_000,
      health: trackerFor("coingecko"),
    });

  return {
    id: "coingecko",
    listSolanaEcosystem(limit) {
      return http.get<MarketCoin[]>("/coins/markets", {
        query: { vs_currency: "usd", category: "solana-ecosystem", order: "market_cap_desc", per_page: limit, page: 1, price_change_percentage: "24h" },
        validate(json) {
          if (!Array.isArray(json)) throw new Error("expected array");
          return json.map((row): MarketCoin => {
            if (!isRecord(row) || typeof row.id !== "string") throw new Error("bad coin row");
            return {
              id: row.id,
              symbol: String(row.symbol ?? "").toUpperCase(),
              name: String(row.name ?? row.id),
              rank: num(row.market_cap_rank),
              priceUsd: num(row.current_price),
              marketCapUsd: num(row.market_cap),
              volume24hUsd: num(row.total_volume),
              change24hPct: num(row.price_change_percentage_24h),
            };
          });
        },
      });
    },
  };
}
