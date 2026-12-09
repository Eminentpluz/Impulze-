"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV } from "../config/nav.ts";

export function Sidebar() {
  const path = usePathname();
  return (
    <aside className="side">
      <Link href="/" className="brand"><i /> Impulze</Link>
      <nav aria-label="Primary">
        {NAV.map((g, gi) => (
          <div className={`group${gi === 0 ? " always" : ""}`} key={g.title ?? "root"}>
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
  );
}
