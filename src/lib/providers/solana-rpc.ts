import { createHttpClient, type HttpClient, type Result } from "../http.ts";
import { trackerFor } from "../health.ts";
import { assertSolanaAddress, isRecord } from "../validate.ts";
import type { MintAccount } from "./types.ts";

export const SPL_TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
export const PUBLIC_SOLANA_RPC_FALLBACKS = [
  "https://solana-rpc.publicnode.com",
  "https://api.mainnet-beta.solana.com",
] as const;

type ParsedMint = Omit<MintAccount, "mint"> & { owner: string };
export interface LargestTokenAccount { address: string; amountRaw: string; decimals: number }

export function parseMintAccount(json: unknown): ParsedMint | null {
  if (!isRecord(json) || !isRecord(json.result)) throw new Error("expected JSON-RPC result");
  const value = json.result.value;
  if (value === null) return null;
  if (!isRecord(value) || typeof value.owner !== "string" || !isRecord(value.data)) throw new Error("bad account");
  const parsed = value.data.parsed;
  if (!isRecord(parsed) || parsed.type !== "mint" || !isRecord(parsed.info)) throw new Error("account is not a token mint");
  const i = parsed.info;
  return {
    owner: value.owner, program: value.owner, decimals: Number(i.decimals), supplyRaw: String(i.supply),
    mintAuthority: typeof i.mintAuthority === "string" ? i.mintAuthority : null,
    freezeAuthority: typeof i.freezeAuthority === "string" ? i.freezeAuthority : null,
  };
}

export function parseLargestTokenAccounts(json: unknown): LargestTokenAccount[] {
  if (!isRecord(json) || !isRecord(json.result) || !Array.isArray(json.result.value)) throw new Error("expected getTokenLargestAccounts result");
  return json.result.value.map((row): LargestTokenAccount => {
    if (!isRecord(row) || typeof row.address !== "string" || row.amount === undefined) throw new Error("invalid largest token account row");
    return { address: row.address, amountRaw: String(row.amount), decimals: Number(row.decimals) };
  });
}

export interface SolanaRpc {
  getMint(mintAddress: string): Promise<Result<MintAccount>>;
  getLargestTokenAccounts(mintAddress: string): Promise<Result<LargestTokenAccount[]>>;
}

/**
 * Uses the configured endpoint first, then independent public mainnet endpoints.
 * Public RPCs remain rate-limited, but one provider's 429/outage no longer disables X-Ray.
 * A dedicated SOLANA_RPC_URL is still preferred for sustained production traffic.
 */
export function createSolanaRpc(cfg: { url: string; isPublicDefault: boolean }, client?: HttpClient): SolanaRpc {
  const urls = client ? [] : [...new Set([cfg.url, ...PUBLIC_SOLANA_RPC_FALLBACKS])];
  const clients = client ? [client] : urls.map((url, index) => createHttpClient({
    source: "solana-rpc",
    baseUrl: url,
    minIntervalMs: cfg.isPublicDefault || index > 0 ? 350 : 0,
    retries: 1,
    backoffMs: 250,
    timeoutMs: 7_000,
    cacheTtlMs: 20_000,
    staleTtlMs: 60_000,
    health: trackerFor("solana-rpc"),
  }));

  async function request<T>(body: unknown, validate: (json: unknown) => T): Promise<Result<T>> {
    let lastError: unknown;
    for (const http of clients) {
      try {
        return await http.post<T>("", { body, validate });
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("All Solana RPC endpoints are unavailable");
  }

  return {
    async getMint(mintAddress) {
      const mint = assertSolanaAddress(mintAddress);
      const res = await request<ParsedMint | null>(
        { jsonrpc: "2.0", id: 1, method: "getAccountInfo", params: [mint, { encoding: "jsonParsed", commitment: "confirmed" }] },
        parseMintAccount,
      );
      if (res.data === null) throw new Error("Account not found on Solana mainnet");
      const { owner: _owner, ...rest } = res.data;
      return { data: { mint, ...rest }, meta: res.meta };
    },
    async getLargestTokenAccounts(mintAddress) {
      const mint = assertSolanaAddress(mintAddress);
      return request<LargestTokenAccount[]>(
        { jsonrpc: "2.0", id: 1, method: "getTokenLargestAccounts", params: [mint, { commitment: "confirmed" }] },
        parseLargestTokenAccounts,
      );
    },
  };
}
