import { NextRequest, NextResponse } from "next/server";
import { loadConfig } from "../../../../lib/env.ts";
import { createCoinGecko } from "../../../../lib/providers/coingecko.ts";

export const dynamic = "force-dynamic";
const cfg = loadConfig();
const provider = createCoinGecko({ key: cfg.coingeckoKey, plan: cfg.coingeckoPlan });

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const query = (params.get("q") ?? "").trim().slice(0, 100);
  const pageValue = Number(params.get("page") ?? "1");
  const sizeValue = Number(params.get("per_page") ?? "100");
  const page = Number.isInteger(pageValue) ? Math.min(10_000, Math.max(1, pageValue)) : 1;
  const perPage = Number.isInteger(sizeValue) ? Math.min(100, Math.max(1, sizeValue)) : 100;
  try {
    const result = query ? await provider.searchMarkets(query) : await provider.listMarkets(page, perPage);
    return NextResponse.json({
      ok: true,
      source: result.meta.source,
      fetchedAt: new Date(result.meta.fetchedAt).toISOString(),
      cached: result.meta.cached,
      stale: result.meta.stale,
      pagination: query ? null : { page, perPage, hasNextPage: result.data.length === perPage },
      data: result.data,
    }, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } });
  } catch (error) {
    return NextResponse.json({ ok: false, source: "coingecko", error: error instanceof Error ? error.message : "Provider unavailable" }, { status: 502 });
  }
}
