import { Shell } from "../../../components/ui.tsx";

export default function DeveloperAPI() {
  return <Shell title="Developer API" sub="Read-only public API preview for market observations. No API keys or user accounts are issued yet.">
    <section className="card">
      <h2>Available endpoints</h2>
      <div className="tbl-wrap"><table><thead><tr><th>Method</th><th>Endpoint</th><th>Purpose</th></tr></thead><tbody>
        <tr><td>GET</td><td><code>/api/v1/markets</code></td><td>Global CoinGecko market listing</td></tr>
        <tr><td>GET</td><td><code>/api/v1/markets?q=solana</code></td><td>Search the CoinGecko coin catalogue</td></tr>
        <tr><td>GET</td><td><code>/api/v1/markets?page=2&amp;per_page=50</code></td><td>Paginated market results (up to 100)</td></tr>
        <tr><td>GET</td><td><code>/api/v1/pools</code></td><td>Trending Solana DEX pools</td></tr>
        <tr><td>GET</td><td><code>/api/v1/pools?mint=SOLANA_MINT</code></td><td>Pool lookup for a token mint</td></tr>
        <tr><td>GET</td><td><code>/api/v1/health</code></td><td>Observed provider health and non-secret config status</td></tr>
      </tbody></table></div>
    </section>
    <section className="card">
      <h2>Response contract</h2>
      <p>Market and pool endpoints return <code>ok</code>, <code>source</code>, <code>fetchedAt</code>, <code>cached</code>, <code>stale</code> and <code>data</code>. Market listing also returns pagination metadata. Provider failures return HTTP 502 and an explicit error instead of fabricated data.</p>
      <p className="muted">This is an unauthenticated preview, not a production API product. API keys, per-user quotas, usage analytics, webhooks, signed requests, uptime guarantees and a published rate-limit policy are not implemented. Provider-level throttling and caching still apply.</p>
      <p><a href="/api/v1/markets">Try markets ↗</a> · <a href="/api/v1/pools">Try Solana pools ↗</a> · <a href="/api/v1/health">Try health ↗</a></p>
    </section>
  </Shell>;
}
