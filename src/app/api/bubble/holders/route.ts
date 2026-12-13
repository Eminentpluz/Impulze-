import { NextResponse } from "next/server";
import { isSolanaAddress } from "../../../../lib/validate.ts";

export const dynamic = "force-dynamic";

type RpcResponse = { result?: { value?: unknown }; error?: { message?: string } };
type ParsedAccount = { data?: { parsed?: { info?: { owner?: string } } } } | null;

function rpcEndpoints(): string[] {
  const configured = [
    process.env.SOLANA_RPC_URL?.trim(),
    ...(process.env.SOLANA_RPC_FALLBACK_URLS ?? "").split(",").map((value) => value.trim()),
    process.env.HELIUS_API_KEY?.trim()
      ? `https://mainnet.helius-rpc.com/?api-key=${encodeURIComponent(process.env.HELIUS_API_KEY.trim())}`
      : undefined,
    "https://api.mainnet-beta.solana.com",
  ];
  return [...new Set(configured.filter((value): value is string => Boolean(value)))];
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function rpc(url: string, method: string, params: unknown[]) {
  let lastError: Error = new Error("Solana RPC request failed");
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: method, method, params }),
        cache: "no-store",
        signal: AbortSignal.timeout(12_000),
      });
      if (response.status === 429 || response.status >= 500) {
        lastError = new Error(`Solana RPC returned HTTP ${response.status}`);
        if (attempt < 2) {
          const retryAfter = Number(response.headers.get("retry-after"));
          await wait(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 2500) : 250 * (2 ** attempt));
          continue;
        }
        throw lastError;
      }
      if (!response.ok) throw new Error(`Solana RPC returned HTTP ${response.status}`);
      const body = await response.json() as RpcResponse;
      if (body.error) throw new Error(body.error.message || "Solana RPC request failed");
      return body.result?.value;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("Solana RPC request failed");
      if (attempt < 2 && /fetch failed|timeout|network|HTTP 429|HTTP 5\d\d/i.test(lastError.message)) {
        await wait(250 * (2 ** attempt));
        continue;
      }
      throw lastError;
    }
  }
  throw lastError;
}

async function rpcWithFallback(method: string, params: unknown[]) {
  const endpoints = rpcEndpoints();
  let lastError: Error = new Error("No Solana RPC endpoint is configured");
  for (const endpoint of endpoints) {
    try {
      return await rpc(endpoint, method, params);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("Solana RPC request failed");
      if (!/HTTP 429|HTTP 5\d\d|fetch failed|timeout|network/i.test(lastError.message)) throw lastError;
    }
  }
  throw lastError;
}

export async function GET(request: Request) {
  const mint = new URL(request.url).searchParams.get("mint")?.trim() ?? "";
  if (!isSolanaAddress(mint)) return NextResponse.json({ error: "A valid Solana mint is required." }, { status: 400 });

  try {
    const [largest, supply] = await Promise.all([
      rpcWithFallback("getTokenLargestAccounts", [mint]),
      rpcWithFallback("getTokenSupply", [mint]),
    ]);
    const rows = (largest as { address?: string; amount?: string; uiAmount?: number | null }[] | undefined) ?? [];
    const addresses = rows.map((row) => row.address).filter((value): value is string => typeof value === "string");
    const accounts = addresses.length
      ? await rpcWithFallback("getMultipleAccounts", [addresses, { encoding: "jsonParsed", commitment: "confirmed" }]) as ParsedAccount[]
      : [];
    const ownerTotals = new Map<string, { tokenAccount: string; owner: string; amountRaw: bigint; uiAmount: number | null }>();
    rows.forEach((row, index) => {
      // getMultipleAccounts returns result.value directly; each item is the account, not { value: account }.
      const owner = accounts[index]?.data?.parsed?.info?.owner;
      if (typeof owner !== "string" || typeof row.address !== "string") return;
      const current = ownerTotals.get(owner);
      ownerTotals.set(owner, {
        tokenAccount: current?.tokenAccount ?? row.address,
        owner,
        amountRaw: (current?.amountRaw ?? 0n) + BigInt(row.amount ?? "0"),
        uiAmount: current?.uiAmount === null || current?.uiAmount === undefined || typeof row.uiAmount !== "number"
          ? (typeof row.uiAmount === "number" ? row.uiAmount : current?.uiAmount ?? null)
          : current.uiAmount + row.uiAmount,
      });
    });
    const holders = [...ownerTotals.values()]
      .map((row) => ({ ...row, amountRaw: row.amountRaw.toString() }))
      .sort((a, b) => (BigInt(a.amountRaw) > BigInt(b.amountRaw) ? -1 : BigInt(a.amountRaw) < BigInt(b.amountRaw) ? 1 : 0));
    const supplyValue = supply as { amount?: string; decimals?: number } | undefined;
    return NextResponse.json({
      mint,
      holders,
      supplyRaw: supplyValue?.amount ?? null,
      decimals: typeof supplyValue?.decimals === "number" ? supplyValue.decimals : null,
      source: "Solana mainnet RPC (provider fallback enabled)",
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
