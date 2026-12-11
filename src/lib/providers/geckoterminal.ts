import { createHttpClient, type HttpClient } from "../http.ts";
import { trackerFor } from "../health.ts";
import { assertSolanaAddress, isRecord, num } from "../validate.ts";
import type { PoolDataProvider, PoolSummary } from "./types.ts";

function parsePools(json: unknown): PoolSummary[] {
  if (!isRecord(json) || !Array.isArray(json.data)) throw new Error("expected { data: [] }");
  return json.data.map((p): PoolSummary => {
    if (!isRecord(p) || !isRecord(p.attributes)) throw new Error("bad pool row");
    const a = p.attributes;
    const vol = isRecord(a.volume_usd) ? a.volume_usd : {};
    const chg = isRecord(a.price_change_percentage) ? a.price_change_percentage : {};
    const rel = isRecord(p.relationships) ? p.relationships : {};
    const baseId = isRecord(rel.base_token) && isRecord(rel.base_token.data) ? String(rel.base_token.data.id ?? "") : "";
    const quoteId = isRecord(rel.quote_token) && isRecord(rel.quote_token.data) ? String(rel.quote_token.data.id ?? "") : "";
    const dexId = isRecord(rel.dex) && isRecord(rel.dex.data) ? String(rel.dex.data.id ?? "") : "";
    return {
      address: String(a.address ?? ""),
      name: String(a.name ?? ""),
      dex: dexId || null,
      baseTokenAddress: baseId.startsWith("solana_") ? baseId.slice(7) : null,
      quoteTokenAddress: quoteId.startsWith("solana_") ? quoteId.slice(7) : null,
      priceUsd: num(a.base_token_price_usd),
      liquidityUsd: num(a.reserve_in_usd),
      volume24hUsd: num(vol.h24),
      change24hPct: num(chg.h24),
      fdvUsd: num(a.fdv_usd),
      createdAt: typeof a.pool_created_at === "string" ? a.pool_created_at : null,
    };
  });
}

export function createGeckoTerminal(client?: HttpClient): PoolDataProvider {
  const http =
    client ??
    createHttpClient({
      source: "geckoterminal",
      baseUrl: "https://api.geckoterminal.com/api/v2",
      minIntervalMs: 2200, // public API ~30 calls/min
      cacheTtlMs: 30_000,
      health: trackerFor("geckoterminal"),
    });
  return {
    id: "geckoterminal",
    trendingPools: () => http.get("/networks/solana/trending_pools", { validate: parsePools }),
    tokenPools: (mint) => http.get(`/networks/solana/tokens/${assertSolanaAddress(mint)}/pools`, { validate: parsePools }),
  };
}
