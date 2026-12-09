# Impulze: technical audit and architecture (Phase 1)

## 1. Audit of the starting point
No existing repository was provided to this session, so there was nothing to inspect: no framework, routes, database, auth, integrations or deployment config existed. This is a greenfield start. If a repo already exists, run this audit against it before merging anything.

## 2. Stack decision
Next.js (App Router) + TypeScript strict, server components for data pages, plain CSS with design tokens (no UI framework dependency), lucide-react reserved for icons. Reasoning: one deployable (Vercel), server-side secrets by default, and typed module boundaries. Core logic in `src/lib` has no framework imports so it can move to a worker or API service later.

## 3. Layers (current)
Follows the product architecture diagram: interface -> engines -> shared data infrastructure. Pages, the future public API, webhooks and the Telegram/Discord bots must call engines only, so scores and risk results cannot drift between surfaces.

```
src/app, src/components        interface (Next.js)
src/engines/{market,risk}      engines (built); forensics, ai, alerts, media: not started
src/lib/providers              data infrastructure adapters (Solana RPC, CoinGecko, GeckoTerminal)
                               social data, database: not started
```

| Layer | Location | Status |
|---|---|---|
| Provider abstraction (`MarketDataProvider`, `PoolDataProvider`) | `src/lib/providers/types.ts` | done |
| HTTP client: timeout, retry+backoff, Retry-After, client-side rate limit, TTL cache, in-flight dedupe, stale-on-error, response validation | `src/lib/http.ts` | done, unit-tested |
| Provider health tracking | `src/lib/health.ts` | done, unit-tested |
| CoinGecko, GeckoTerminal, Solana RPC adapters | `src/lib/providers/*` | written; not yet run against live APIs |
| Config (server-only env) | `src/lib/env.ts` | done |
| Engines: `market/overview`, `risk/xray` (pure, evidence-carrying) | `src/engines/*` | done, unit-tested |
| UI shell, nav, tokens | `src/app`, `src/components`, `src/config` | written; not yet built/run |

## 4. Missing infrastructure (decisions needed from you)
- **Database / auth**: not started. Recommended: Supabase (Postgres + Auth + RLS). Needed for watchlists, alerts, predictions, API keys, reports.
- **Indexed Solana data**: public RPC cannot power forensics, holder analysis, wallet history or replay at scale. Recommend a Helius-class indexer (parsed transactions, DAS, webhooks) or equivalent. Features 9-16, 21-22, 27-34, 51-58 depend on it.
- **Social data** (feature 107 Narrative Radar): needs an X API tier and/or a Telegram ingestion source. Paid; no free equivalent.
- **LLM access** for AI Investigation: server-side only, retrieval-grounded, with fact/estimate/inference labelling.
- **Background workers/cron** for ingestion, alert evaluation, report generation. Vercel cron is limited; a queue or separate worker is likely needed.
- **Historical depth** for Time Machine/backtesting: requires storing our own snapshots from day one, or buying historical data.

## 5. Security notes
- Secrets only via server env vars (`.env.example` lists them); `.env*` is gitignored; no `NEXT_PUBLIC_` secrets.
- All external responses are validated before use; user-supplied addresses are shape-validated before reaching providers.
- Security headers set in `next.config.mjs`.
- Not yet built: auth, authorization, rate limiting of our own routes, API key hashing, webhook signing, audit log, RLS. None are claimed.
- Known gap: client-side rate limiting and cache are per-process. On serverless they do not coordinate across instances; use a shared store (Redis/Upstash) before production traffic.

## 6. Technical risks
1. Free CoinGecko/GeckoTerminal tiers (~30 req/min) will throttle a multi-user product; need paid keys and shared caching.
2. Endpoints/response shapes in the adapters were written from API documentation knowledge without live access; they must be verified against the real APIs (validators fail loudly if wrong).
3. Honeypot/sellability, liquidity-lock and holder-concentration checks need simulation and indexer data; naive implementations produce false confidence.
4. Wallet-relationship and insider labelling must stay evidence-gated (spec rule); needs a defined evidence model before building Crime Scene.

## 7. Recommended sequence
1. Verify adapters live; ship Overview + X-Ray authority checks (this phase).
2. Provision Supabase + auth; migrations for tokens, snapshots, pools, provider_health.
3. Start snapshot ingestion immediately (history cannot be back-filled cheaply).
4. Indexer integration -> holder concentration, creator wallet, liquidity checks -> full X-Ray + Pulse Score with published methodology.
5. Then Smart Money / DNA / Crime Scene, then personal alerts, then reputation, then API/media.
