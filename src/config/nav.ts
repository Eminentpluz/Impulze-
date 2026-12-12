export interface NavItem { label: string; href: string }
export interface NavGroup { title: string | null; items: NavItem[] }

/** Every listed module has a working route; unavailable data capabilities are explicitly disclosed in the module. */
export const NAV: NavGroup[] = [
  { title: null, items: [{ label: "Overview", href: "/overview" }, { label: "Data Health", href: "/status" }] },
  { title: "Intelligence", items: [
    { label: "Pulse Radar", href: "/pulse-radar" }, { label: "Bubble Universe", href: "/bubble-universe" },
    { label: "Token X-Ray", href: "/xray" }, { label: "Token DNA", href: "/token-dna" },
    { label: "Smart Money", href: "/smart-money" }, { label: "Market Crime Scene", href: "/market-crime-scene" }, { label: "AI Investigation", href: "/ai-investigation" },
  ] },
  { title: "Research", items: [
    { label: "Market Time Machine", href: "/market-time-machine" }, { label: "What If Simulator", href: "/what-if-simulator" }, { label: "Alpha Hunter", href: "/alpha-hunter" },
    { label: "Rug Hall of Fame", href: "/rug-hall-of-fame" }, { label: "Prediction Ledger", href: "/prediction-ledger" },
  ] },
  { title: "Ecosystem", items: [
    { label: "Developer API", href: "/developer-api" }, { label: "Media & Reports", href: "/media-reports" },
    { label: "Community Intelligence", href: "/community-intelligence" }, { label: "Integrations", href: "/integrations" },
  ] },
  { title: "Personal", items: [{ label: "Watchlists", href: "/watchlists" }, { label: "Notifications", href: "/notifications" }, { label: "Settings", href: "/settings" }] },
];
