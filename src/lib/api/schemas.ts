import { z } from "zod";

/** Shared schemas: used to validate inputs AND every outgoing response body. */
export const SolanaAddress = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, "must be a base58 Solana address (32-44 chars)");

export const FreshnessSchema = z.enum(["verified", "stale", "unavailable"]);
export const ProviderSchema = z.enum(["coingecko", "geckoterminal", "solana-rpc"]);

const nn = z.number().nullable();

export const CoinSchema = z.object({
  coingeckoId: z.string(), symbol: z.string(), name: z.string(), rank: nn,
  priceUsd: nn, marketCapUsd: nn, volume24hUsd: nn, change24hPct: nn,
});
export const PoolSchema = z.object({
  address: z.string(), name: z.string(), dex: z.string().nullable(), baseTokenMint: z.string().nullable(),
  priceUsd: nn, liquidityUsd: nn, volume24hUsd: nn, change24hPct: nn, fdvUsd: nn,
});

export function sectionSchema<T extends z.ZodType>(item: T) {
  return z.object({
    freshness: FreshnessSchema,
    origin: z.enum(["database", "live"]).nullable(),
    source: z.string(),
    capturedAt: z.string().nullable(),
    ageSeconds: z.number().nullable(),
    items: z.array(item),
    error: z.string().optional(),
  });
}

export const MarketOverviewResponse = z.object({
  requestId: z.string(), generatedAt: z.string(),
  coins: sectionSchema(CoinSchema), pools: sectionSchema(PoolSchema),
});

export const CheckSchema = z.object({
  id: z.string(), label: z.string(), status: z.enum(["pass", "warn", "fail", "unknown"]), evidence: z.string(), source: z.string(),
});
export const TokenIntelResponse = z.object({
  requestId: z.string(), generatedAt: z.string(), mint: z.string(),
  onchain: z.object({
    freshness: FreshnessSchema, source: z.string(), capturedAt: z.string().nullable(), error: z.string().optional(),
    account: z.object({
      program: z.string(), decimals: z.number(), supplyRaw: z.string(),
      mintAuthority: z.string().nullable(), freezeAuthority: z.string().nullable(),
    }).nullable(),
    checks: z.array(CheckSchema),
  }),
  pools: sectionSchema(PoolSchema),
  persisted: z.boolean(),
  limitations: z.array(z.string()),
});

export const ProviderHealthSchema = z.object({
  provider: ProviderSchema,
  status: z.enum(["unknown", "operational", "degraded", "down"]),
  dataFreshness: FreshnessSchema,
  lastSuccessAt: z.string().nullable(), lastAttemptAt: z.string().nullable(),
  lastError: z.string().nullable(), consecutiveFailures: z.number(), avgLatencyMs: z.number().nullable(),
  origin: z.enum(["database", "process", "none"]),
});
export const HealthResponse = z.object({
  requestId: z.string(), generatedAt: z.string(),
  database: z.enum(["connected", "not_configured", "error"]),
  providers: z.array(ProviderHealthSchema),
});

export const MeResponse = z.object({
  requestId: z.string(),
  user: z.object({ id: z.string(), email: z.string().nullable(), role: z.enum(["user", "admin"]), displayName: z.string().nullable() }),
});

export const IngestResponse = z.object({
  requestId: z.string(),
  results: z.array(z.object({
    provider: ProviderSchema, job: z.string(), status: z.enum(["success", "partial", "failed"]),
    rowsWritten: z.number(), rowsSkipped: z.number(), runId: z.string().nullable(), error: z.string().optional(),
  })),
  recoveredStaleRuns: z.number(),
});
