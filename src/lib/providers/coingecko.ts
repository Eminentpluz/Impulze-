import { createHttpClient, type HttpClient } from "../http.ts";
import { trackerFor } from "../health.ts";
import { isRecord, num } from "../validate.ts";
import type { MarketCoin, MarketDataProvider } from "./types.ts";

export interface CoinGeckoSearchCoin {
  id: string;
  symbol: string;
  name: string;
  rank: number | null;
}

export interface CoinGeckoExplorer {
  listMarkets(page: number, perPage: number): ReturnType<MarketDataProvider["listSolanaEcosystem"]>;
  searchMarkets(query: string): Promise<{ data: MarketCoin[]; meta: import("../http.ts").Meta }>;
}

function parseMarketCoins(json: unknown): MarketCoin[] {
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
}

export function createCoinGecko(
  cfg: { key: string | null; plan: "demo" | "pro" },
  client?: HttpClient,
): MarketDataProvider & CoinGeckoExplorer {
  const pro = cfg.plan === "pro" && cfg.key;
  const http =
    client ??
    createHttpClient({
      source: "coingecko",
      baseUrl: pro ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3",
      headers: cfg.key ? { [pro ? "x-cg-pro-api-key" : "x-cg-demo-api-key"]: cfg.key } : {},
      minIntervalMs: 2100,
      cacheTtlMs: 60_000,
      staleTtlMs: 10 * 60_000,
      nextRevalidateSeconds: 60,
      health: trackerFor("coingecko"),
    });

  return {
    id: "coingecko",
    listSolanaEcosystem(limit) {
      return http.get<MarketCoin[]>("/coins/markets", {
        query: { vs_currency: "usd", category: "solana-ecosystem", order: "market_cap_desc", per_page: limit, page: 1, price_change_percentage: "24h" },
        validate: parseMarketCoins,
      });
    },
    listMarkets(page, perPage) {
      return http.get<MarketCoin[]>("/coins/markets", {
        query: { vs_currency: "usd", order: "market_cap_desc", per_page: perPage, page, price_change_percentage: "24h" },
        validate: parseMarketCoins,
      });
    },
    async searchMarkets(query) {
      const clean = query.trim().slice(0, 100);
      if (!clean) return this.listMarkets(1, 100);
      const search = await http.get<CoinGeckoSearchCoin[]>("/search", {
        query: { query: clean },
        validate(json) {
          if (!isRecord(json) || !Array.isArray(json.coins)) throw new Error("unexpected search response");
          return json.coins.slice(0, 50).flatMap((row): CoinGeckoSearchCoin[] => {
            if (!isRecord(row) || typeof row.id !== "string") return [];
            return [{
              id: row.id,
              symbol: String(row.symbol ?? "").toUpperCase(),
              name: String(row.name ?? row.id),
              rank: num(row.market_cap_rank),
            }];
          });
        },
      });
      if (search.data.length === 0) return { data: [], meta: search.meta };
      const markets = await http.get<MarketCoin[]>("/coins/markets", {
        query: { vs_currency: "usd", ids: search.data.map((coin) => coin.id).join(","), order: "market_cap_desc", per_page: 50, page: 1, price_change_percentage: "24h" },
        validate: parseMarketCoins,
      });
      return { ...markets, meta: { ...markets.meta, source: "coingecko search + markets" } };
    },
  };
}
