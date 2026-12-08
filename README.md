# Impulze

Intelligence beyond the charts. Solana intelligence, analytics and investigation platform.

Status: **Phase 1 (foundation)**. See [docs/FEATURES.md](docs/FEATURES.md) for the honest per-feature status of all 160 features, [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the audit and plan, and [docs/DEVLOG.md](docs/DEVLOG.md) for what is and is not verified.

## Run
```bash
cp .env.example .env.local   # add keys; never commit this file
npm install
npm test                     # unit tests (Node >= 22.18, no extra tooling)
npm run typecheck
npm run dev
```

## Principles
No mock data in the product, no dead buttons (planned modules are visibly disabled), every finding carries source + freshness, a passed check is never a safety guarantee.
