import { createHttpClient, type HttpClient, type Result } from "../http.ts";
import { trackerFor } from "../health.ts";
import { assertSolanaAddress, isRecord } from "../validate.ts";
import type { MintAccount } from "./types.ts";

export const SPL_TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

type ParsedMint = Omit<MintAccount, "mint"> & { owner: string };

export function parseMintAccount(json: unknown): ParsedMint | null {
  if (!isRecord(json) || !isRecord(json.result)) throw new Error("expected JSON-RPC result");
  const value = json.result.value;
  if (value === null) return null;
  if (!isRecord(value) || typeof value.owner !== "string" || !isRecord(value.data)) throw new Error("bad account");
  const parsed = value.data.parsed;
  if (!isRecord(parsed) || parsed.type !== "mint" || !isRecord(parsed.info)) throw new Error("account is not a token mint");
  const i = parsed.info;
  return {
    owner: value.owner,
    program: value.owner,
    decimals: Number(i.decimals),
    supplyRaw: String(i.supply),
    mintAuthority: typeof i.mintAuthority === "string" ? i.mintAuthority : null,
    freezeAuthority: typeof i.freezeAuthority === "string" ? i.freezeAuthority : null,
  };
}

export interface SolanaRpc {
  getMint(mintAddress: string): Promise<Result<MintAccount>>;
}

export function createSolanaRpc(cfg: { url: string; isPublicDefault: boolean }, client?: HttpClient): SolanaRpc {
  const http =
    client ??
    createHttpClient({ source: "solana-rpc", baseUrl: cfg.url, minIntervalMs: cfg.isPublicDefault ? 250 : 0, cacheTtlMs: 20_000, health: trackerFor("solana-rpc") });
  return {
    async getMint(mintAddress) {
      const mint = assertSolanaAddress(mintAddress);
      const res = await http.post<ParsedMint | null>("", {
        body: { jsonrpc: "2.0", id: 1, method: "getAccountInfo", params: [mint, { encoding: "jsonParsed" }] },
        validate: parseMintAccount,
      });
      if (res.data === null) throw new Error("Account not found on-chain");
      const { owner: _owner, ...rest } = res.data;
      return { data: { mint, ...rest }, meta: res.meta };
    },
  };
}
