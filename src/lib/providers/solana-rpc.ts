import { createHttpClient, type HttpClient, type Result } from "../http.ts";
import { trackerFor } from "../health.ts";
import { assertSolanaAddress, isRecord } from "../validate.ts";
import type { Check, MintReport } from "./types.ts";

const SPL_TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN_2022 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

interface ParsedMint {
  owner: string;
  decimals: number;
  supply: string;
  mintAuthority: string | null;
  freezeAuthority: string | null;
}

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
    decimals: Number(i.decimals),
    supply: String(i.supply),
    mintAuthority: typeof i.mintAuthority === "string" ? i.mintAuthority : null,
    freezeAuthority: typeof i.freezeAuthority === "string" ? i.freezeAuthority : null,
  };
}

/** Pure: turns parsed on-chain mint data into explainable checks. Passing checks never mean "safe". */
export function evaluateMint(m: ParsedMint, source: string): Check[] {
  const checks: Check[] = [];
  checks.push({
    id: "mint-authority",
    label: "Mint authority",
    status: m.mintAuthority === null ? "pass" : "warn",
    evidence: m.mintAuthority === null ? "Mint authority is revoked (null); supply cannot be increased." : `Mint authority is held by ${m.mintAuthority}; more tokens can be minted.`,
    source,
  });
  checks.push({
    id: "freeze-authority",
    label: "Freeze authority",
    status: m.freezeAuthority === null ? "pass" : "warn",
    evidence: m.freezeAuthority === null ? "Freeze authority is revoked (null); token accounts cannot be frozen." : `Freeze authority is held by ${m.freezeAuthority}; holder accounts can be frozen.`,
    source,
  });
  const known = m.owner === SPL_TOKEN || m.owner === TOKEN_2022;
  checks.push({
    id: "token-program",
    label: "Token program",
    status: m.owner === SPL_TOKEN ? "pass" : m.owner === TOKEN_2022 ? "warn" : "unknown",
    evidence: m.owner === TOKEN_2022 ? "Token-2022 program: extensions (transfer fees, hooks) may apply and are NOT inspected yet." : known ? "Classic SPL Token program." : `Unrecognised owner program ${m.owner}.`,
    source,
  });
  return checks;
}

export function createSolanaRpc(cfg: { url: string; isPublicDefault: boolean }, client?: HttpClient) {
  const http =
    client ??
    createHttpClient({ source: "solana-rpc", baseUrl: cfg.url, minIntervalMs: cfg.isPublicDefault ? 250 : 0, cacheTtlMs: 20_000, health: trackerFor("solana-rpc") });

  async function getMintReport(mintAddress: string): Promise<Result<MintReport>> {
    const mint = assertSolanaAddress(mintAddress);
    const res = await http.post<ParsedMint | null>("", {
      body: { jsonrpc: "2.0", id: 1, method: "getAccountInfo", params: [mint, { encoding: "jsonParsed" }] },
      validate: parseMintAccount,
    });
    if (res.data === null) throw new Error("Account not found on-chain");
    const m = res.data;
    return {
      data: {
        mint,
        program: m.owner,
        decimals: m.decimals,
        supplyRaw: m.supply,
        mintAuthority: m.mintAuthority,
        freezeAuthority: m.freezeAuthority,
        checks: evaluateMint(m, "solana-rpc:getAccountInfo"),
        fetchedAt: res.meta.fetchedAt,
        stale: res.meta.stale,
        limitations: [
          "Authority checks cover only mint and freeze authority.",
          "Holder concentration, liquidity lock, honeypot/sellability and creator history are NOT assessed by this report.",
          "A clean result is not a safety guarantee.",
        ],
      },
      meta: res.meta,
    };
  }
  return { getMintReport, health: http.health };
}
