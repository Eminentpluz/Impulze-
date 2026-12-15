# Impulze

**Intelligence beyond the charts.**

Impulze is a Solana mainnet intelligence and analytics workspace for researching tokens, inspecting on-chain risk signals, exploring market activity, and turning findings into shareable intelligence.

- **Live application:** https://impulze.onrender.com
- **Source code:** https://github.com/Eminentpluz/Impulze-
- **Network focus:** Solana mainnet

## What you can explore

The live workspace brings together token and market investigation tools, including:

- **Pulse Radar** — explore market activity and token signals.
- **Bubble Universe** — visual exploration of token and market relationships.
- **Token X-Ray** — inspect token risk indicators and supporting evidence.
- **Token DNA** — examine token behaviour and historical patterns.
- **Smart Money** — investigate wallet and market activity.
- **AI Investigation** — research and explain findings with an evidence-first approach.
- **Narrative Radar** — explore social narrative activity alongside on-chain context.

Feature availability depends on provider coverage and configured credentials. The repository's [feature inventory](docs/FEATURES.md) is a roadmap, not a claim that all 160 listed features are complete. A feature should be treated as verified only when its real workflow and relevant tests have been checked.

## Run locally

### Requirements

- Node.js **22.18 or newer**
- npm

### Install and start

```bash
git clone https://github.com/Eminentpluz/Impulze-.git
cd Impulze-
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

### Validate the project

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

## Environment configuration

The app reads environment variables from `.env.local`. Start with [.env.example](.env.example).

Provider credentials are needed only for the features that use those providers. Depending on the feature you are testing, configuration may include:

- CoinGecko API access: `COINGECKO_API_KEY` and `COINGECKO_PLAN`
- Solana mainnet RPC: `SOLANA_RPC_URL` and optional `SOLANA_RPC_FALLBACK_URLS`
- Supabase-backed persistence: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and server-side `SUPABASE_SERVICE_ROLE_KEY`
- X OAuth and connected-account features: `X_CLIENT_ID`, `X_CLIENT_SECRET`, `X_REDIRECT_URI`, `X_SESSION_SECRET`, and `X_TOKEN_ENCRYPTION_KEY`

Other integrations may require their corresponding credentials. Do not commit `.env.local`, real API keys, OAuth secrets, service-role keys, or other credentials. Keep privileged secrets server-side; never expose them through `NEXT_PUBLIC_` variables.

## Data integrity

Impulze is designed around evidence-first analysis:

- Findings should identify their source and data freshness.
- Provider failures or missing coverage should not be presented as confirmed results.
- Risk indicators are analytical signals, not guarantees of safety or investment outcomes.
- The roadmap distinguishes implemented work from tested and independently verified workflows.

## Project documentation

- [Feature inventory and roadmap](docs/FEATURES.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Development log and verification notes](docs/DEVLOG.md)

## Disclaimer

Impulze provides informational analytics and research tools. It does not execute trades or guarantee token safety, market performance, or investment outcomes.
