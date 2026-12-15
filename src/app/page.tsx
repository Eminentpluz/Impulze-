import Link from "next/link";

const tools = [
  { name: "Token X-Ray", group: "Investigate", copy: "Inspect token authorities, holders, liquidity and supporting evidence.", href: "/xray", number: "01" },
  { name: "Token DNA", group: "Understand", copy: "Build a clearer profile from observable token and market signals.", href: "/dna", number: "02" },
  { name: "Pulse Radar", group: "Discover", copy: "Find emerging pools and market activity across Solana.", href: "/radar", number: "03" },
  { name: "Bubble Universe", group: "Explore", copy: "Explore token and holder relationships through a visual map.", href: "/bubble", number: "04" },
  { name: "Smart Money", group: "Track", copy: "Investigate wallet activity where reliable on-chain history is available.", href: "/smart-money", number: "05" },
  { name: "AI Investigation", group: "Investigate", copy: "Bring evidence together into a structured investigation.", href: "/investigation", number: "06" },
  { name: "Narrative Radar", group: "Discover", copy: "Follow emerging narratives and available social signals.", href: "/narrative-radar", number: "07" },
  { name: "Market Time Machine", group: "Review", copy: "Review historical market movement using available market candles.", href: "/time-machine", number: "08" },
];

function OrbitMark() {
  return (
    <span className="landing-mark" aria-hidden="true">
      <svg viewBox="0 0 32 32" fill="none">
        <circle cx="16" cy="16" r="10.5" stroke="currentColor" strokeWidth="1.5" />
        <ellipse cx="16" cy="16" rx="14" ry="5.2" transform="rotate(-34 16 16)" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="25.2" cy="8.2" r="2.2" fill="currentColor" />
      </svg>
    </span>
  );
}

function ProductPreview() {
  return (
    <div className="landing-preview" aria-label="Illustrative preview of the Impulze analytics workspace">
      <div className="preview-topbar">
        <div className="preview-brand"><OrbitMark /><span>IMPULZE</span></div>
        <span className="preview-network"><i /> SOLANA MAINNET</span>
      </div>
      <div className="preview-body">
        <aside className="preview-rail" aria-hidden="true">
          <b /><i /><i /><i /><i /><i />
        </aside>
        <div className="preview-content">
          <div className="preview-heading">
            <div><span className="preview-kicker">ON-CHAIN WORKSPACE</span><strong>Market overview</strong></div>
            <span className="preview-chip">Evidence-led analytics</span>
          </div>
          <div className="preview-panels">
            <div className="preview-panel preview-chart">
              <div className="preview-panel-head"><span>Market activity</span><small>VISUAL OVERVIEW</small></div>
              <svg viewBox="0 0 520 170" role="img" aria-label="Abstract market activity visualization">
                <defs><linearGradient id="impulze-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9874f6" stopOpacity=".34" /><stop offset="1" stopColor="#9874f6" stopOpacity="0" /></linearGradient></defs>
                <path d="M0 32H520M0 76H520M0 120H520M0 164H520" stroke="currentColor" opacity=".10" strokeDasharray="3 6" />
                <path d="M0 136 C35 132 43 102 78 110 S125 126 154 88 S202 94 228 78 S276 99 306 61 S352 75 378 48 S430 62 456 30 S495 40 520 18 L520 170 L0 170Z" fill="url(#impulze-area)" />
                <path d="M0 136 C35 132 43 102 78 110 S125 126 154 88 S202 94 228 78 S276 99 306 61 S352 75 378 48 S430 62 456 30 S495 40 520 18" stroke="#a78bfa" strokeWidth="2.5" fill="none" strokeLinecap="round" />
                <circle cx="456" cy="30" r="4" fill="#d7c8ff" stroke="#8b68ed" strokeWidth="3" />
              </svg>
              <div className="preview-chart-foot"><span>Signal discovery</span><span>Historical context</span><span>Source-aware</span></div>
            </div>
            <div className="preview-side-panels">
              <div className="preview-panel preview-signal"><span>INVESTIGATION</span><b>Evidence before conclusions.</b><div className="preview-signal-lines"><i /><i /><i /></div></div>
              <div className="preview-panel preview-signal"><span>DISCOVERY</span><b>Explore the Solana market.</b><div className="preview-tags"><i /><i /><i /></div></div>
            </div>
          </div>
          <div className="preview-bottom"><span><i /> Connected workspace</span><span>Explore tools <b>↗</b></span></div>
        </div>
      </div>
      <div className="preview-caption">A workspace built around observable data, not invented certainty.</div>
    </div>
  );
}

export default function Landing() {
  return (
    <main className="landing-page">
      <header className="landing-nav">
        <Link href="/" className="landing-wordmark" aria-label="Impulze home"><OrbitMark /><span>IMPULZE</span></Link>
        <nav aria-label="Main navigation">
          <a href="#platform">Platform</a>
          <a href="#principles">Our approach</a>
        </nav>
        <Link href="/overview" className="landing-nav-cta">Open workspace <span>↗</span></Link>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <div className="landing-eyebrow"><span /> SOLANA ON-CHAIN ANALYTICS</div>
          <h1>Read the signal.<br /><em>Verify the evidence.</em></h1>
          <p>Impulze turns Solana market and on-chain data into a clearer view of what is happening, what can be verified, and what remains unknown.</p>
          <div className="landing-actions">
            <Link href="/overview" className="landing-primary">Explore Impulze <span>↗</span></Link>
            <Link href="/xray" className="landing-secondary">Scan a token <span>→</span></Link>
          </div>
          <div className="landing-proofline"><span><i /> SOLANA MAINNET</span><span>Evidence-first by design</span></div>
        </div>
        <div className="landing-hero-visual"><ProductPreview /></div>
        <div className="landing-hero-index" aria-hidden="true">I / 01</div>
      </section>

      <section className="landing-principles" id="principles">
        <div className="landing-section-intro">
          <span className="landing-eyebrow">A BETTER WAY TO INVESTIGATE</span>
          <h2>Clarity comes from<br /><em>knowing what you know.</em></h2>
        </div>
        <div className="landing-principle-list">
          <article><span>01</span><div><h3>Evidence, not assumptions</h3><p>Every finding should be traceable to the data behind it.</p></div></article>
          <article><span>02</span><div><h3>Unknown means unknown</h3><p>Unavailable or incomplete data stays explicit. A clean check is never a safety guarantee.</p></div></article>
          <article><span>03</span><div><h3>One connected workflow</h3><p>Move from discovery to investigation with context carried across the platform.</p></div></article>
        </div>
      </section>

      <section className="landing-platform" id="platform">
        <div className="landing-platform-head">
          <div><span className="landing-eyebrow">THE IMPULZE TOOLKIT</span><h2>Go beyond the chart.</h2></div>
          <p>Purpose-built tools for discovering, examining and understanding activity across Solana.</p>
        </div>
        <div className="landing-tool-grid">
          {tools.map((tool) => (
            <Link href={tool.href} className="landing-tool" key={tool.number}>
              <div className="landing-tool-meta"><span>{tool.number}</span><span>{tool.group}</span></div>
              <div className="landing-tool-icon" aria-hidden="true"><span /></div>
              <h3>{tool.name}<span>↗</span></h3>
              <p>{tool.copy}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="landing-cta">
        <div><span className="landing-eyebrow">INTELLIGENCE BEYOND THE CHARTS</span><h2>Make your next move<br /><em>with better context.</em></h2></div>
        <Link href="/overview" className="landing-primary">Enter the workspace <span>↗</span></Link>
      </section>

      <footer className="landing-footer">
        <Link href="/" className="landing-wordmark"><OrbitMark /><span>IMPULZE</span></Link>
        <span>Solana on-chain analytics. Evidence over assumptions.</span>
        <span>© {new Date().getFullYear()} Impulze</span>
      </footer>
    </main>
  );
}
