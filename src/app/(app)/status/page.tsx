import { allHealth } from "../../../lib/health.ts";
import { loadConfig } from "../../../lib/env.ts";
import { ageLabel } from "../../../lib/format.ts";
import { Shell } from "../../../components/ui.tsx";

export const dynamic = "force-dynamic";

const PROVIDERS = ["coingecko", "geckoterminal", "solana-rpc"];
const tone = { operational: "ok", degraded: "mid", down: "bad", unknown: "" } as const;

export default function Status() {
  const cfg = loadConfig();
  const seen = new Map(allHealth().map((h) => [h.source, h]));
  return (
    <Shell title="Data Health" sub="Observed health of each data provider since this server started. Health is measured from real requests, not assumed.">
      {cfg.solanaRpcIsPublicDefault && <div className="banner">Using community Solana mainnet RPC endpoints with automatic failover. This avoids a single endpoint outage, but shared endpoints can still rate-limit heavy use; a dedicated RPC is optional for higher-volume production traffic.</div>}
      {!cfg.coingeckoKey && <div className="banner">No CoinGecko API key configured; the unauthenticated tier has stricter limits.</div>}
      <div className="card tbl-wrap"><table>
        <thead><tr><th>Provider</th><th>Status</th><th className="r">OK</th><th className="r">Failed</th><th className="r">Avg latency</th><th>Last success</th><th>Last error</th></tr></thead>
        <tbody>{PROVIDERS.map((id) => {
          const h = seen.get(id);
          const st = h?.status ?? "unknown";
          return (<tr key={id}><td>{id}</td><td><span className={`pill ${tone[st]}`}>{st === "unknown" ? "no requests yet" : st}</span></td>
            <td className="r num">{h?.successes ?? 0}</td><td className="r num">{h?.failures ?? 0}</td><td className="r num">{h?.avgLatencyMs ?? "-"}{h?.avgLatencyMs != null ? " ms" : ""}</td>
            <td className="muted">{h?.lastSuccessAt ? ageLabel(h.lastSuccessAt) : "-"}</td><td className="muted" style={{ whiteSpace: "normal" }}>{h?.lastError ?? "-"}</td></tr>);
        })}</tbody>
      </table></div>
    </Shell>
  );
}
