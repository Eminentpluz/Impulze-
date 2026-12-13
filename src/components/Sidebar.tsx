"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV } from "../config/nav.ts";

export function Sidebar() {
  const path = usePathname();

  return (
    <>
      <header className="mobile-nav-bar">
        <Link href="/" className="brand"><i /> Impulze</Link>
        <span className="mobile-tagline">Intelligence beyond the charts.</span>
      </header>
      <aside className="side">
        <div className="side-head">
          <Link href="/" className="brand"><i /> Impulze</Link>
        </div>
        <nav id="primary-navigation" aria-label="Primary">
          {NAV.map((g) => (
            <div className="group" key={g.title ?? "root"}>
              {g.title && <h4>{g.title}</h4>}
              {g.items.map((it) =>
                it.href ? (
                  <Link key={it.label} href={it.href} className={`nav${path === it.href ? " active" : ""}`} aria-current={path === it.href ? "page" : undefined}>{it.label}</Link>
                ) : (
                  <span key={it.label} className="nav" aria-disabled="true" title="Planned - see docs/FEATURES.md">{it.label}<span className="soon">Soon</span></span>
                ),
              )}
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
