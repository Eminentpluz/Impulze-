export interface NavItem { label: string; href: string | null }
export interface NavGroup { title: string | null; items: NavItem[] }

/** href: null = planned module, rendered disabled (never a dead link). Roadmap in docs/FEATURES.md. */
export const NAV: NavGroup[] = [
  { title: null, items: [{ label: "Overview", href: "/overview" }] },
  { title: "On-chain", items: [
    { label: "Pulse Radar", href: "/radar" }, { label: "Bubble Universe", href: "/bubble" },
    { label: "Token X-Ray", href: "/xray" }, { label: "Token DNA", href: "/dna" },
    { label: "Smart Money", href: "/smart-money" },
  ] },
  { title: "Intelligence", items: [
    { label: "AI Investigation", href: "/investigation" },
    { label: "Narrative Radar", href: "/narrative-radar" },
  ] },
  { title: "Research", items: [
    { label: "Market Time Machine", href: "/time-machine" }, { label: "What If Simulator", href: "/whatif" },
    { label: "Rug Hall of Fame", href: null }, { label: "Prediction Ledger", href: "/prediction-ledger" },
  ] },
  { title: "Ecosystem", items: [
    { label: "Media & Reports", href: "/reports" },
    { label: "Community Intelligence", href: null },
  ] },
  { title: "Personal", items: [{ label: "Watchlists", href: "/watchlists" }, { label: "Notifications", href: "/notifications" }, { label: "Settings", href: "/settings" }] },
];
