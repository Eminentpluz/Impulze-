export interface NavItem { label: string; href: string | null }
export interface NavGroup { title: string | null; items: NavItem[] }

/** href: null = planned module, rendered disabled (never a dead link). Roadmap in docs/FEATURES.md. */
export const NAV: NavGroup[] = [
  { title: null, items: [{ label: "Overview", href: "/overview" }, { label: "Data Health", href: "/status" }] },
  { title: "Intelligence", items: [
    { label: "Pulse Radar", href: null }, { label: "Bubble Universe", href: "/bubble" },
    { label: "Token X-Ray", href: "/xray" }, { label: "Token DNA", href: null },
    { label: "Smart Money", href: null }, { label: "Market Crime Scene", href: null }, { label: "AI Investigation", href: null },
  ] },
  { title: "Research", items: [
    { label: "Market Time Machine", href: null }, { label: "What If Simulator", href: null }, { label: "Alpha Hunter", href: null },
    { label: "Rug Hall of Fame", href: null }, { label: "Prediction Ledger", href: null },
  ] },
  { title: "Ecosystem", items: [
    { label: "Developer API", href: null }, { label: "Media & Reports", href: null },
    { label: "Community Intelligence", href: null }, { label: "Integrations", href: null },
  ] },
  { title: "Personal", items: [{ label: "Watchlists", href: null }, { label: "Notifications", href: null }, { label: "Settings", href: null }] },
];
