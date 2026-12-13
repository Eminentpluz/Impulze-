import { NextResponse } from "next/server";
import { allHealth } from "../../../../lib/health.ts";
import { loadConfig } from "../../../../lib/env.ts";

export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = loadConfig();
  return NextResponse.json({
    ok: true,
    generatedAt: new Date().toISOString(),
    providers: allHealth(),
    configuration: {
      coingeckoKeyConfigured: Boolean(cfg.coingeckoKey),
      coingeckoPlan: cfg.coingeckoPlan,
      dedicatedSolanaRpcConfigured: !cfg.solanaRpcIsPublicDefault,
      heliusApiKeyConfigured: Boolean(cfg.heliusApiKey),
      anthropicApiKeyConfigured: Boolean(cfg.anthropicApiKey),
      anthropicModel: cfg.anthropicModel,
      xApiBearerTokenConfigured: Boolean(cfg.xApiBearerToken),
    },
    note: "Health reflects requests handled by this server process. Unknown means no request has been observed; it does not mean operational.",
  }, { headers: { "Cache-Control": "no-store" } });
}
