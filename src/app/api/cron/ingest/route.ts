import "server-only";

import { createClient } from "@supabase/supabase-js";
import { recoverStaleRuns, syncMarket, syncPools } from "../../../../ingestion/jobs";
import { SupabaseStore } from "../../../../ingestion/supabase-store";
import { loadConfig, hasDatabase } from "../../../../lib/env";
import { createCoinGecko } from "../../../../lib/providers/coingecko";
import { createGeckoTerminal } from "../../../../lib/providers/geckoterminal";
import { createSolanaRpc } from "../../../../lib/providers/solana-rpc";
import type { IngestDeps } from "../../../../ingestion/jobs";
import { IngestResponse } from "../../../../lib/api/schemas";
import { verifyCronAuth } from "../../../../lib/cron-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(header: string | null, secret: string): boolean {
  if (!header?.startsWith("Bearer ")) return false;
  const supplied = Buffer.from(header.slice(7));
  const expected = Buffer.from(secret);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

function json(status: number, body: unknown, requestId: string): Response {
  return Response.json(body, {
    status,
    headers: {
      "cache-control": "no-store",
      "x-request-id": requestId,
      "x-content-type-options": "nosniff",
    },
  });
}

/** Protected ingestion trigger for Vercel Cron or an operator. Never expose service-role credentials to browser code. */
export async function POST(request: Request): Promise<Response> {
  const requestId = crypto.randomUUID();
  const config = loadConfig();

  if (!config.cronSecret || !hasDatabase(config) || !config.supabaseUrl || !config.supabaseServiceRoleKey) {
    return json(503, { error: "Ingestion is not configured. Set the server-side Supabase and CRON secrets." }, requestId);
  }

  const auth = verifyCronAuth(request.headers.get("authorization"), config.cronSecret);
  if (!auth.ok) {
    // Diagnostic fields contain lengths and flags only; never log either credential.
    console.warn(JSON.stringify({
      level: "warn",
      route: "cron/ingest",
      requestId,
      authReason: auth.reason,
      ...auth.diagnostics,
    }));
    return Response.json({ error: "Unauthorized" }, {
      status: 401,
      headers: {
        "cache-control": "no-store",
        "x-request-id": requestId,
        "x-content-type-options": "nosniff",
        "www-authenticate": "Bearer",
      },
    });
  }

  try {
    const db = createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    const deps: IngestDeps = {
      store: new SupabaseStore(db),
      market: createCoinGecko({ key: config.coingeckoKey, plan: config.coingeckoPlan }),
      pools: createGeckoTerminal({ key: config.coingeckoKey, plan: config.coingeckoPlan }),
      rpc: createSolanaRpc({ url: config.solanaRpcUrl, isPublicDefault: config.solanaRpcIsPublicDefault }),
    };

    const recoveredStaleRuns = await recoverStaleRuns(deps.store);
    const results = [await syncMarket(deps, 100), await syncPools(deps)];
    const body = { requestId, results, recoveredStaleRuns };
    const parsed = IngestResponse.safeParse(body);
    if (!parsed.success) {
      console.error(JSON.stringify({ level: "error", route: "cron/ingest", requestId, msg: "response validation failed" }));
      return json(500, { error: "Ingestion response validation failed", requestId }, requestId);
    }
    for (const result of parsed.data.results) {
      if (result.status !== "success") {
        console.error(JSON.stringify({ level: result.status === "failed" ? "error" : "warning", route: "cron/ingest", requestId, provider: result.provider, job: result.job, status: result.status, error: result.error ?? null, rowsWritten: result.rowsWritten, rowsSkipped: result.rowsSkipped }));
      }
    }
    const failed = parsed.data.results.some((result) => result.status === "failed");
    const partial = parsed.data.results.some((result) => result.status === "partial");
    return json(failed ? 500 : partial ? 207 : 200, parsed.data, requestId);
  } catch (error) {
    console.error(JSON.stringify({
      level: "error",
      route: "cron/ingest",
      requestId,
      msg: error instanceof Error ? error.message : "unknown error",
    }));
    return json(500, { error: "Ingestion failed before jobs completed", requestId }, requestId);
  }
}

/** Vercel Cron invokes GET; the same bearer-secret protection applies to manual triggers. */
export async function GET(request: Request): Promise<Response> {
  return POST(request);
}
