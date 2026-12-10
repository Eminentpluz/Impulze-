/** Server-side configuration. Secrets here must never reach the browser. */
export interface ServerConfig {
  coingeckoKey: string | null;
  coingeckoPlan: "demo" | "pro";
  solanaRpcUrl: string;
  solanaRpcIsPublicDefault: boolean;
  supabaseUrl: string | null;
  /** public by design (protected by RLS), safe for the browser */
  supabaseAnonKey: string | null;
  /** SECRET: bypasses RLS. Server only. */
  supabaseServiceRoleKey: string | null;
  /** SECRET: authorises the ingestion endpoint */
  cronSecret: string | null;
}

const PUBLIC_RPC = "https://api.mainnet-beta.solana.com";
const clean = (v: string | undefined) => v?.trim() || null;

export function loadConfig(env: Record<string, string | undefined> = process.env): ServerConfig {
  const url = env.SOLANA_RPC_URL?.trim() || PUBLIC_RPC;
  return {
    coingeckoKey: clean(env.COINGECKO_API_KEY),
    coingeckoPlan: env.COINGECKO_PLAN === "pro" ? "pro" : "demo",
    solanaRpcUrl: url,
    solanaRpcIsPublicDefault: url === PUBLIC_RPC,
    supabaseUrl: clean(env.NEXT_PUBLIC_SUPABASE_URL),
    supabaseAnonKey: clean(env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ?? clean(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
    supabaseServiceRoleKey: clean(env.SUPABASE_SERVICE_ROLE_KEY),
    cronSecret: clean(env.CRON_SECRET),
  };
}

export const hasDatabase = (c: ServerConfig) => Boolean(c.supabaseUrl && c.supabaseServiceRoleKey);
export const hasAuth = (c: ServerConfig) => Boolean(c.supabaseUrl && c.supabaseAnonKey);
