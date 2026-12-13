import { NextResponse } from "next/server";
import { isSolanaAddress } from "../../../../lib/validate.ts";

export const dynamic = "force-dynamic";

type RpcResponse = { result?: { value?: unknown }; error?: { message?: string } };

async function rpc(url: string, method: string, params: unknown[]) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: method, method, params }),
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`Solana RPC returned HTTP ${response.status}`);
  const body = await response.json() as RpcResponse;
  if (body.error) throw new Error(body.error.message || "Solana RPC request failed");
  return body.result?.value;
}

export async function GET(request: Request) {
  const mint = new URL(request.url).searchParams.get("mint")?.trim() ?? "";
  if (!isSolanaAddress(mint)) return NextResponse.json({ error: "A valid Solana mint is required." }, { status: 400 });

  const url = process.env.SOLANA_RPC_URL?.trim() || "https://api.mainnet-beta.solana.com";
  try {
    const [largest, supply] = await Promise.all([
      rpc(url, "getTokenLargestAccounts", [mint]),
      rpc(url, "getTokenSupply", [mint]),
    ]);
    const rows = (largest as { address?: string; amount?: string; uiAmount?: number | null }[] | undefined) ?? [];
    const addresses = rows.map((row) => row.address).filter((value): value is string => typeof value === "string");
    const accounts = addresses.length
      ? await rpc(url, "getMultipleAccounts", [addresses, { encoding: "jsonParsed" }]) as { value?: { data?: { parsed?: { info?: { owner?: string } } } } | null }[]
      : [];
    const holders = rows.map((row, index) => {
      const account = accounts[index];
      const owner = account?.value?.data?.parsed?.info?.owner;
      return {
        tokenAccount: row.address ?? null,
        owner: typeof owner === "string" ? owner : null,
        amountRaw: row.amount ?? "0",
        uiAmount: typeof row.uiAmount === "number" ? row.uiAmount : null,
      };
    }).filter((row) => row.owner !== null);
    const supplyValue = supply as { amount?: string; decimals?: number } | undefined;
    return NextResponse.json({
      mint,
      holders,
      supplyRaw: supplyValue?.amount ?? null,
      decimals: typeof supplyValue?.decimals === "number" ? supplyValue.decimals : null,
      source: "Solana mainnet RPC",
      note: "Top 20 token accounts only, resolved to owner addresses where available. This is not a complete holder list; pool, exchange and program accounts may appear.",
      fetchedAt: Date.now(),
    }, { headers: { "Cache-Control": "private, max-age=30, stale-while-revalidate=60" } });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Could not load on-chain holder accounts.",
      source: "Solana mainnet RPC",
    }, { status: 502 });
  }
}
