# Development log

## 2026-12-07: Phase 1 foundation (in progress)
Built: project scaffold, design tokens, app shell + nav (planned modules shown disabled), provider abstraction, resilient HTTP client, health tracker, CoinGecko / GeckoTerminal / Solana RPC adapters, Overview, Data Health and Token X-Ray (authority checks) pages, 160-feature checklist generator.

Verified (sandbox, Node 22): `npm test` equivalent, 18/18 unit tests pass on `src/lib` (HTTP client, health, validation, mint parsing, formatters). A real bug was caught by the tests: the rate limiter delayed the very first request. Fixed.
Type-checked `src/lib` + tests with tsc: no errors other than missing `@types/node` (not installable offline).

NOT verified (sandbox had no network and no npm registry access):
- `npm install`, `next build`, lint, and type-check of the React/Next files.
- Any live call to CoinGecko, GeckoTerminal or Solana RPC.
- Rendering in a browser, mobile layout, accessibility.
- Deployment.

## 2026-12-07: engine layer
Introduced `src/engines` per the architecture diagram. Provider adapters now return raw facts only; judgement (checks, evidence, limitations) lives in engines. Pages call engines. Added tests for engine outcomes (invalid input, provider outage, partial-failure overview). 20/20 unit tests pass; lib + engines type-check apart from missing `@types/node`.
Still unverified: install, `next build`, live APIs, browser rendering, deployment, GitHub push (no GitHub access from this session).
