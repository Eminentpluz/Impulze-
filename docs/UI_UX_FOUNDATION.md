# Impulze UI/UX Foundation

Status: DESIGN FOUNDATION — implementation pending
Branch: feat/ui-ux-foundation
Product position: Intelligence beyond the charts.

This document is the working UI/UX contract for the first design and implementation pass. It complements (and does not replace) docs/PRODUCT_DIRECTION.md and docs/FEATURES.md.

## 1. Experience goals

- Make Impulze feel like a serious Solana intelligence workstation, not a generic crypto dashboard.
- Put investigation workflows ahead of decorative market widgets.
- Make source, freshness, coverage, confidence and limitations visible wherever data supports a finding.
- Never fabricate prices, wallet activity, detections, charts, alerts or AI conclusions.
- Every visible control must navigate, submit, filter, open a detail view, or be visibly disabled with a reason.
- Desktop and mobile are separate layout decisions; mobile is not a compressed desktop sidebar.

## 2. Visual system

| Token | Value | Usage |
|---|---|---|
| Background | #0B0B0F | App canvas |
| Surface | #12121A | Panels and navigation |
| Elevated | #191923 | Hover, selected, nested panels |
| Violet | #8155E9 | Primary actions and active state |
| Violet soft | #A78BFA | Focus and secondary accent |
| Text | #F4F2F8 | Primary text |
| Muted | #8B8998 | Secondary text |
| Positive | #24C78B | Verified positive movement only |
| Negative | #F05C70 | Negative movement / critical state |
| Warning | #F5A524 | Caution and degraded state |
| Border | #262631 | Dividers and outlines |

Typography: Geist Sans/Inter for interface text; Geist Mono for addresses, signatures, prices and technical identifiers. Numeric values use tabular numerals.

Density: compact but readable. Use 8px spacing rhythm, 6–10px radii, thin borders, restrained shadows. Avoid large glowing gradients, oversized cards, emoji icons and decorative chart noise.

## 3. Application shell

### Desktop
- Fixed left rail, 232px target width, grouped navigation.
- Top workspace bar inside content: page title/breadcrumb, global search, provider status, profile/settings affordance.
- Content max width around 1440px; wide tables may use full available width.
- Main content uses 24–32px outer spacing and consistent 16–20px panel gaps.

### Mobile
- Replace the desktop sidebar with a compact top bar and a bottom navigation dock for the highest-frequency destinations: Overview, Radar, X-Ray, Search, More.
- Secondary modules live in a searchable More/Modules sheet, not a long horizontal nav.
- Tables become stacked rows or horizontally scrollable only when column comparison is essential.
- Forms use full-width controls; keep primary action reachable without excessive scrolling.
- Respect safe areas and a minimum 44px touch target.

### Navigation hierarchy
- Overview
- Intelligence: Pulse Radar, Bubble Universe, Token X-Ray, Token DNA, Smart Money, Market Crime Scene, AI Investigation
- Research: Market Time Machine, What If Simulator, Alpha Hunter, Rug Hall of Fame, Prediction Ledger
- Ecosystem: Developer API, Media & Reports, Community Intelligence, Integrations
- Personal: Watchlists, Notifications, Settings

Only implemented destinations are clickable. Planned modules show a clear planned state rather than pretending to work.

## 4. First-pass screen specifications

### A. Overview
Purpose: orient the user to current Solana market conditions and data reliability.
1. Header: Overview, short context line, last-updated timestamp.
2. Compact market summary row only when live provider data is available.
3. Primary content: market movers / ecosystem table with sortable columns.
4. Secondary content: trending DEX pools and liquidity/volume context.
5. Persistent source + freshness metadata per data panel.
6. Provider degraded/stale states appear inline, not hidden in a generic toast.

Do not show aggregate KPIs with made-up values. If a provider returns no data, show an explicit empty or unavailable state.

### B. Pulse Radar
Purpose: surface meaningful market changes without pretending to predict price.
- Filter row: time window, liquidity floor, volume change, chain scope.
- Signal feed with signal type, token, observed metric, first-seen time, source, freshness and confidence.
- Signal detail drawer includes raw evidence and detection limitations.
- Empty state explains that no qualifying signals were observed in the selected window.

### C. Token X-Ray
Purpose: explain token-level risk checks.
- Search field supports mint address and validates before scan.
- Summary shows token identity and scan timestamp only when verified.
- Checks grouped into authorities, metadata, holder distribution, liquidity and trading behaviour as supported.
- Each check has status (pass / caution / fail / unknown), evidence, source and limitations.
- Explicit disclaimer: a passing check is not a safety guarantee.
- Unsupported checks are labelled unavailable, never silently treated as pass.

### D. Wallet Profile
Purpose: investigate a wallet using sourced on-chain evidence.
- Address header, copy action, explorer link, first/last observed activity when available.
- Activity timeline and token interactions with coverage window.
- Behaviour summaries must show sample size and coverage.
- Cluster/relationship findings require transaction evidence and qualified language.
- If the current RPC/indexer cannot support history, show a clear capability limitation.

### E. Market Crime Scene
Purpose: reconstruct a market event.
- Investigation input: token mint and event/time window.
- Timeline of sourced events, liquidity changes and relevant wallet actions.
- Evidence table links each claim to transaction signature / provider record.
- Separate confirmed events from hypotheses.
- Export/report action only when a real report can be generated.

### F. Data Health
Purpose: make platform reliability inspectable.
- Provider cards/table show status, last success, latency, error rate and limitations.
- Show whether a provider is configured, observed, stale, degraded or unavailable.
- Distinguish "not yet requested" from "healthy".
- Public RPC fallback is clearly marked as development-only.

## 5. Shared component patterns

- AppShell / DesktopSidebar / MobileNavigation
- PageHeader with optional breadcrumbs and actions
- GlobalSearch with token, wallet, report and module result types
- MetricStrip with source and timestamp
- DataPanel with loading, empty, stale, error and unavailable variants
- StatusPill with accessible text (not color alone)
- ProvenanceLine: provider, observed-at, freshness, coverage
- EvidenceTable with copyable identifiers
- FilterBar with responsive overflow behaviour
- DetailDrawer / BottomSheet (desktop/mobile)
- EmptyState and ErrorState with a recovery action where possible

## 6. State and interaction contract

Every data-backed component must support:
- Loading / skeleton
- Success with provenance
- Empty (valid request, no results)
- Stale (last known result with age disclosed)
- Degraded (partial provider response)
- Error (retry where safe)
- Unavailable (provider or capability not configured)
- Not requested (no observation yet)

Accessibility:
- Keyboard-operable navigation and controls.
- Visible focus states.
- Semantic headings, labels and table headers.
- Status never communicated by color alone.
- Reduced-motion preference respected.
- Touch targets at least 44px on mobile.

## 7. Implementation sequence

1. App shell and responsive navigation.
2. Shared visual primitives and page headers.
3. Overview layout refresh using existing live provider/engine outputs.
4. Token X-Ray layout refresh using existing real checks.
5. Pulse Radar and Wallet Profile only after their data contracts are real.
6. Market Crime Scene after indexer/history capability is confirmed.
7. Visual regression and responsive QA at 360px, 390px, 768px, 1024px and 1440px.

## 8. Definition of done

- No invented data or chart series.
- Every control has a real action or an honest disabled state.
- Desktop and mobile layouts pass the viewport checklist.
- Keyboard focus and semantic labels are present.
- Loading, empty, stale, degraded, error and unavailable states are covered.
- Existing provider provenance and risk limitations remain visible.
- Phase 1 routes and tests remain intact.
- Production build and tests pass before merge.
