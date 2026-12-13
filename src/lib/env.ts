/** Server-only configuration. Import from server code (route handlers, server components) only. */
export interface ServerConfig {
  coingeckoKey: string | null;
  coingeckoPlan: "demo" | "pro";
  solanaRpcUrl: string;
  solanaRpcIsPublicDefault: boolean;
  heliusApiKey: string | null;
  anthropicApiKey: string | null;
  anthropicModel: string;
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
  supabaseServiceRoleKey: string | null;
  walletAttributionApiKey: string | null;
  xApiBearerToken: string | null;
  telegramBotToken: string | null;
  discordBotToken: string | null;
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
    supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL?.trim() || null,
    supabaseAnonKey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || null,
    supabaseServiceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null,
    walletAttributionApiKey: env.WALLET_ATTRIBUTION_API_KEY?.trim() || null,
    xApiBearerToken: env.X_API_BEARER_TOKEN?.trim() || null,
    telegramBotToken: env.TELEGRAM_BOT_TOKEN?.trim() || null,
    discordBotToken: env.DISCORD_BOT_TOKEN?.trim() || null,
  };
}
