import { createHttpClient, ProviderError, type HttpClient } from "../http.ts";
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

const SEARCH_LIMIT = 50;
// Keep each /coins/markets request comfortably below CoinGecko's ids limit.
const MARKET_BATCH_SIZE = 20;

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
          return json.coins.slice(0, SEARCH_LIMIT).flatMap((row): CoinGeckoSearchCoin[] => {
            if (!isRecord(row) || typeof row.id !== "string" || !row.id.trim()) return [];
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

      const batches: CoinGeckoSearchCoin[][] = [];
      for (let i = 0; i < search.data.length; i += MARKET_BATCH_SIZE) {
        batches.push(search.data.slice(i, i + MARKET_BATCH_SIZE));
      }

      const marketResults = await Promise.all(batches.map(async (batch) => {
        const ids = batch.map((coin) => coin.id).join(",");
        try {
          return await http.get<MarketCoin[]>("/coins/markets", {
            query: {
              vs_currency: "usd",
              ids,
              per_page: batch.length,
              page: 1,
              price_change_percentage: "24h",
            },
            validate: parseMarketCoins,
          });
        } catch (error) {
          // Retry a minimal request when optional fields are rejected.
          if (!(error instanceof ProviderError) || error.status !== 400) throw error;
          try {
            return await http.get<MarketCoin[]>("/coins/markets", {
              query: { vs_currency: "usd", ids, per_page: batch.length, page: 1 },
              validate: parseMarketCoins,
            });
          } catch (retryError) {
            // Keep catalogue search useful even if CoinGecko refuses market
            // enrichment for an ID batch. These fields come directly from /search;
            // unavailable price/volume/cap values remain null, never fabricated.
            if (!(retryError instanceof ProviderError) || retryError.status !== 400) throw retryError;
            return {
              data: batch.map((coin): MarketCoin => ({
                id: coin.id,
                symbol: coin.symbol,
                name: coin.name,
                rank: coin.rank,
                priceUsd: null,
                marketCapUsd: null,
                volume24hUsd: null,
                change24hPct: null,
              })),
              meta: {
                ...search.meta,
                source: "coingecko search catalogue",
                cached: search.meta.cached,
                stale: search.meta.stale,
                latencyMs: 0,
              },
            };
          }
        }
      }));

      const data = marketResults.flatMap((result) => result.data);
      data.sort((a, b) => (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER));
      const latest = marketResults[marketResults.length - 1]!;
      const catalogueOnly = marketResults.every((result) => result.meta.source === "coingecko search catalogue");
      return {
        data,
        meta: {
          ...latest.meta,
          source: catalogueOnly ? "coingecko search catalogue" : "coingecko search + markets",
          cached: search.meta.cached && marketResults.every((result) => result.meta.cached),
          stale: search.meta.stale || marketResults.some((result) => result.meta.stale),
          latencyMs: search.meta.latencyMs + marketResults.reduce((sum, result) => sum + result.meta.latencyMs, 0),
        },
      };
    },
  };
}
