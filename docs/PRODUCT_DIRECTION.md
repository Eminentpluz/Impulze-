# Impulze — Product Direction

## Product meaning

Impulze is a premium Solana blockchain intelligence, analytics, investigation, and data-infrastructure platform.

Its purpose is to turn raw market and on-chain activity into understandable, evidence-backed intelligence. It should help users investigate token risk, wallet behaviour, liquidity movement, market anomalies, historical events, emerging opportunities, and ecosystem narratives.

Impulze is not simply a token tracker, charting terminal, basic rug checker, or AI chatbot. It is an integrated intelligence ecosystem for researchers, traders, developers, analysts, and Solana communities.

**Positioning:** Intelligence beyond the charts.

## Product principles

1. Evidence before conclusions. Important findings must link to the data and checks that support them.
2. Honest uncertainty. Distinguish confirmed facts, estimates, inferences, unverified information, and unavailable data.
3. No fabricated activity. Never populate production screens with invented market figures, wallets, transactions, detections, or AI findings.
4. Explainable risk. A passing check is not a safety guarantee; risk scores must disclose their methodology and limitations.
5. Shared intelligence logic. The web app, public API, bots, webhooks, and integrations must call shared engines rather than implement separate scoring logic.
6. Preserve the full roadmap. All 160 planned features across 15 categories remain in scope. Implementation may be phased, but features must not be silently dropped.
7. Production quality. Security, reliability, accessibility, responsive behaviour, observability, and maintainability matter as much as visual polish.

## Visual direction

- Minimalist premium, dark-first interface.
- Main background: #0B0B0F.
- Primary surface: #12121A.
- Elevated surface: #191923.
- Primary violet: #8155E9.
- Secondary violet: #A78BFA.
- Primary text: #F4F2F8.
- Secondary text: #8B8998.
- Positive: #24C78B.
- Negative: #F05C70.
- Borders: #262631.
- Geist Sans or Inter for interface text; Geist Mono for financial and technical values.
- Use restrained borders, shadows, gradients, and motion. Prefer clear hierarchy, useful density, consistent spacing, and excellent responsive layouts.

Avoid generic AI SaaS styling, excessive glow, oversized rounded cards, emoji icons, decorative clutter, fake charts, and inert controls.

## Product architecture

Use a modular architecture with shared engines between the interface and data providers:

- Market intelligence
- Risk and token X-Ray
- Blockchain forensics
- AI investigation
- Alerts and monitoring
- Media and reporting

Providers should expose raw, validated data. Engines should transform that data into typed results with evidence, confidence, source attribution, freshness, and limitations. UI pages, API routes, bots, and webhooks should consume the same engines.

## Data-source boundaries

- CoinGecko: supported market prices, market capitalization, rankings, and historical market data.
- GeckoTerminal: supported DEX pools, trading pairs, liquidity, volume, and OHLCV.
- Solana RPC and a dedicated indexer: account and transaction data, holder analysis, wallet activity, event history, and forensic workflows.
- Social data provider: X/Telegram narrative signals, subject to provider availability and terms.

Do not assume one provider can power every feature. Document unsupported data and provider constraints instead of fabricating results.

## Product navigation

Keep the 160 features grouped into a coherent navigation system rather than creating 160 links:

- Overview
- Intelligence: Pulse Radar, Bubble Universe, Token X-Ray, Token DNA, Smart Money, Market Crime Scene, AI Investigation
- Research: Market Time Machine, What If Simulator, Alpha Hunter, Rug Hall of Fame, Prediction Ledger
- Ecosystem: Developer API, Media & Reports, Community Intelligence, Integrations
- Personal: Watchlists, Notifications, Settings

Global search should support token names and symbols, token contract addresses, wallet addresses, reports, and platform modules.

## Full feature scope

The canonical feature-by-feature inventory is maintained in `docs/FEATURES.md` in the Phase 1 project archive. Import and preserve that file in this repository. It contains 160 features across 15 categories; keep its names, numbering, and status tracking intact.

## Key experience requirements

- Every finding should show its source, timestamp, freshness, confidence, coverage, and supporting evidence where applicable.
- Clearly label confirmed, estimated, inferred, unverified, and unavailable information.
- Risk assessments must explain their checks and must never guarantee safety.
- Wallet relationships and suspicious-activity labels must be evidence-based and appropriately qualified.
- Simulations must disclose assumptions and must not be presented as predictions.
- Prediction records must be timestamped and auditable; failed predictions must not be silently edited or removed.
- Loading, empty, error, stale, disconnected, and permission states must be designed.
- Every visible control must work or be clearly disabled with an explanation.
- Mobile must be designed intentionally, not treated as a compressed desktop layout.
