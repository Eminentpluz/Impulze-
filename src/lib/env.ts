/** Server-only configuration. Import from server code (route handlers, server components) only. */
export interface ServerConfig {
  coingeckoKey: string | null;
  coingeckoPlan: "demo" | "pro";
  solanaRpcUrl: string;
  solanaRpcIsPublicDefault: boolean;
  heliusApiKey: string | null;
  anthropicApiKey: string | null;
  anthropicModel: string;
}

const PUBLIC_RPC = "https://api.mainnet-beta.solana.com";

export function loadConfig(env: Record<string, string | undefined> = process.env): ServerConfig {
  const url = env.SOLANA_RPC_URL?.trim() || PUBLIC_RPC;
  return {
    coingeckoKey: env.COINGECKO_API_KEY?.trim() || null,
    coingeckoPlan: env.COINGECKO_PLAN === "pro" ? "pro" : "demo",
    solanaRpcUrl: url,
    solanaRpcIsPublicDefault: url === PUBLIC_RPC,
    heliusApiKey: env.HELIUS_API_KEY?.trim() || null,
    anthropicApiKey: env.ANTHROPIC_API_KEY?.trim() || null,
    anthropicModel: env.ANTHROPIC_MODEL?.trim() || "claude-sonnet-5",
  };
}
