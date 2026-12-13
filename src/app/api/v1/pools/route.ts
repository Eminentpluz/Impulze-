import { NextRequest, NextResponse } from "next/server";
import { createGeckoTerminal } from "../../../../lib/providers/geckoterminal.ts";

export const dynamic = "force-dynamic";
const provider = createGeckoTerminal();

export async function GET(request: NextRequest) {
  const mint = (request.nextUrl.searchParams.get("mint") ?? "").trim();
  try {
    const result = mint ? await provider.tokenPools(mint) : await provider.trendingPools();
    return NextResponse.json({
      ok: true,
      source: result.meta.source,
      fetchedAt: new Date(result.meta.fetchedAt).toISOString(),
      cached: result.meta.cached,
      stale: result.meta.stale,
      query: mint ? { mint } : { network: "solana", type: "trending_pools" },
      data: result.data,
    }, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Provider unavailable";
    const invalid = /invalid.*address|base58/i.test(message);
    return NextResponse.json({ ok: false, source: "geckoterminal", error: message }, { status: invalid ? 400 : 502 });
  }
}
