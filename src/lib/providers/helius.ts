import { createHttpClient, type HttpClient } from "../http.ts";
import { trackerFor } from "../health.ts";
import { assertSolanaAddress, isRecord } from "../validate.ts";

export interface HeliusTransfer {
  signature: string; slot: number; blockTime: number | null; type: string;
  fromUserAccount: string | null; toUserAccount: string | null; mint: string;
  amount: string; decimals: number; uiAmount: string | null; confirmationStatus: string | null;
}
export interface HeliusTransferPage { data: HeliusTransfer[]; paginationToken: string | null; }

export function parseHeliusTransferPage(json: unknown): HeliusTransferPage {
  if (!isRecord(json) || !isRecord(json.result) || !Array.isArray(json.result.data)) throw new Error("expected JSON-RPC result.data transfer array");
  const data = json.result.data.map((row): HeliusTransfer => {
    if (!isRecord(row) || typeof row.signature !== "string" || typeof row.mint !== "string") throw new Error("transfer is missing signature or mint");
    const slot = Number(row.slot), decimals = Number(row.decimals);
    if (!Number.isFinite(slot) || !Number.isInteger(decimals)) throw new Error("transfer has invalid slot or decimals");
    return {
      signature: row.signature, slot, blockTime: typeof row.blockTime === "number" ? row.blockTime : null,
      type: typeof row.type === "string" ? row.type : "unknown",
      fromUserAccount: typeof row.fromUserAccount === "string" ? row.fromUserAccount : null,
      toUserAccount: typeof row.toUserAccount === "string" ? row.toUserAccount : null,
      mint: row.mint, amount: String(row.amount ?? "0"), decimals,
      uiAmount: row.uiAmount == null ? null : String(row.uiAmount),
      confirmationStatus: typeof row.confirmationStatus === "string" ? row.confirmationStatus : null,
    };
  });
  return { data, paginationToken: typeof json.result.paginationToken === "string" ? json.result.paginationToken : null };
}

export function createHeliusTransfers(apiKey: string, client?: HttpClient) {
  if (!apiKey.trim()) throw new Error("HELIUS_API_KEY is required");
  const http = client ?? createHttpClient({
    source: "helius", baseUrl: "https://mainnet.helius-rpc.com", retries: 1,
    minIntervalMs: 150, cacheTtlMs: 15_000, staleTtlMs: 60_000, health: trackerFor("helius"),
  });
  return {
    id: "helius" as const,
    getTransfersByAddress(address: string, options: { limit?: number; mint?: string; with?: string; paginationToken?: string } = {}) {
      const wallet = assertSolanaAddress(address);
      const mint = options.mint ? assertSolanaAddress(options.mint) : undefined;
      const counterparty = options.with ? assertSolanaAddress(options.with) : undefined;
      const limit = Math.min(100, Math.max(1, Math.floor(options.limit ?? 50)));
      return http.post<HeliusTransferPage>("/", {
        query: { "api-key": apiKey },
        body: { jsonrpc: "2.0", id: "impulze-transfers", method: "getTransfersByAddress", params: [wallet, {
          limit, sortOrder: "desc", solMode: "merged",
          ...(mint ? { mint } : {}), ...(counterparty ? { with: counterparty } : {}),
          ...(options.paginationToken ? { paginationToken: options.paginationToken } : {}),
        }] },
        validate: parseHeliusTransferPage,
      });
    },
  };
}
