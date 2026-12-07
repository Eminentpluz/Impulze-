import Link from "next/link";

export default function Landing() {
  return (
    <div className="land">
      <div className="brand" style={{ padding: 0 }}><i /> Impulze</div>
      <section className="hero">
        <h1>Intelligence beyond the charts.</h1>
        <p>Impulze turns raw Solana on-chain data into evidence-backed intelligence: every finding shows its source, its freshness and its limits.</p>
        <div className="row"><Link href="/overview" className="btn">Open the terminal</Link><Link href="/xray" className="btn ghost">Scan a token</Link></div>
      </section>
      <section className="grid3">
        <div className="card"><h2>Evidence first</h2><p className="muted">Each check lists the data that produced it. A passed check is never presented as a guarantee of safety.</p></div>
        <div className="card"><h2>No invented numbers</h2><p className="muted">When a provider is down you see that, with the last known data clearly marked stale, never fabricated figures.</p></div>
        <div className="card"><h2>Built to grow</h2><p className="muted">A provider abstraction layer lets data sources change without rewriting the product.</p></div>
      </section>
    </div>
  );
}
