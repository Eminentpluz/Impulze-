"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV } from "../config/nav.ts";

export function Sidebar() {
  const path = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <aside className={`side${mobileOpen ? " mobile-open" : ""}`}>
      <div className="side-head">
        <Link href="/" className="brand" onClick={() => setMobileOpen(false)}><i /> Impulze</Link>
        <button
          type="button"
          className="mobile-menu-toggle"
          aria-expanded={mobileOpen}
          aria-controls="primary-navigation"
          onClick={() => setMobileOpen((open) => !open)}
        >{mobileOpen ? "Close menu" : "Menu"} <span aria-hidden="true">{mobileOpen ? "×" : "☰"}</span></button>
      </div>
      <nav id="primary-navigation" aria-label="Primary">
        {NAV.map((g) => (
          <div className="group" key={g.title ?? "root"}>
            {g.title && <h4>{g.title}</h4>}
            {g.items.map((it) =>
              it.href ? (
                <Link key={it.label} href={it.href} onClick={() => setMobileOpen(false)} className={`nav${path === it.href ? " active" : ""}`} aria-current={path === it.href ? "page" : undefined}>{it.label}</Link>
              ) : (
                <span key={it.label} className="nav" aria-disabled="true" title="Planned - see docs/FEATURES.md">{it.label}<span className="soon">Soon</span></span>
              ),
            )}
          </div>
        ))}
      </nav>
    </aside>
  );
}
