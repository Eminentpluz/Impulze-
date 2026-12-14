import { Shell } from "../../../components/ui.tsx";
export default function DeveloperAPI(){
  return <Shell title="Developer API" sub="Read-only API preview for market observations and indexed wallet transfers.">
    <section className="card"><h2>Available endpoints</h2><div className="tbl-wrap"><table><thead><tr><th>Method</th><th>Endpoint</th><th>Purpose</th></tr></thead><tbody>
      <tr><td>GET</td><td><code>/api/v1/markets</code></td><td>Global CoinGecko market listing</td></tr>
      <tr><td>GET</td><td><code>/api/v1/markets?q=solana</code></td><td>Search CoinGecko catalogue</td></tr>
      <tr><td>GET</td><td><code>/api/v1/markets?page=2&amp;per_page=50</code></td><td>Paginated markets (up to 100)</td></tr>
      <tr><td>GET</td><td><code>/api/v1/pools</code></td><td>Trending Solana DEX pools</td></tr>
      <tr><td>GET</td><td><code>/api/v1/pools?mint=SOLANA_MINT</code></td><td>Pool lookup for a token mint</td></tr>
      <tr><td>GET</td><td><code>/api/v1/pools/POOL/ohlcv?timeframe=day&amp;limit=100</code></td><td>Historical pool OHLCV candles</td></tr>
      <tr><td>GET</td><td><code>/api/v1/health</code></td><td>Observed provider health and non-secret config status</td></tr>
      <tr><td>GET</td><td><code>/api/v1/reports/daily</code></td><td>Daily Pulse report as JSON</td></tr>
      <tr><td>GET</td><td><code>/api/v1/reports/daily?format=csv</code></td><td>Download daily Pulse report as CSV</td></tr>
      <tr><td>GET</td><td><code>/api/v1/reports/investigation?mint=SOLANA_MINT</code></td><td>Export an evidence-linked token investigation snapshot as JSON</td></tr>
      <tr><td>GET</td><td><code>/api/v1/narrative/search?q=QUERY</code></td><td>Recent public X search (requires bearer token)</td></tr>
      <tr><td>GET</td><td><code>/api/v1/wallets/WALLET/transfers</code></td><td>Wallet activity (Helius indexed history or limited RPC fallback)</td></tr>
      <tr><td>GET</td><td><code>/api/v1/wallets/WALLET/transfers?mint=MINT&amp;limit=50</code></td><td>Filter transfers by mint and page size</td></tr>
    </tbody></table></div></section>
    <section className="card"><h2>Response contract</h2>
      <p>Market and pool endpoints return <code>ok</code>, <code>source</code>, <code>fetchedAt</code>, <code>cached</code>, <code>stale</code> and <code>data</code>. Provider failures return an explicit error instead of fabricated data. Investigation exports include source timestamps, market pool observations, on-chain authority/holder evidence where available, limitations and external evidence links. Wallet transfer requests return a cursor when more records are available.</p>
      <p className="muted">This is an unauthenticated preview, not a production API product. API keys for Impulze customers, per-user quotas, usage analytics, webhooks, signed requests and uptime guarantees are not implemented. With HELIUS_API_KEY, wallet history uses Helius indexed transfers and pagination. Without it, the endpoint falls back to up to 10 recent standard-RPC transactions and token-balance deltas. The fallback is not a complete transfer history.</p>
      <p><a href="/api/v1/markets">Try markets ↗</a> · <a href="/api/v1/pools">Try Solana pools ↗</a> · <a href="/api/v1/health">Try health ↗</a></p>
    </section>
  </Shell>;
}
