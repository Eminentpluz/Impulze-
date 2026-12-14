"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { NAV } from "../config/nav.ts";

const mobileGroups = NAV.map((group, index) => ({
  ...group,
  key: group.title ?? "Overview",
  label: group.title ?? "Overview",
  index,
}));

export function Sidebar() {
  const path = usePathname();
  const router = useRouter();
  const currentGroup = mobileGroups.find((group) => group.items.some((item) => item.href === path))?.key ?? "Overview";
  const [selectedGroup, setSelectedGroup] = useState(currentGroup);

  useEffect(() => setSelectedGroup(currentGroup), [currentGroup]);

  const selected = mobileGroups.find((group) => group.key === selectedGroup) ?? mobileGroups[0];
  const selectedLabel = selected?.label ?? "Overview";
  const selectedItems = selected?.items ?? [];

  function openGroup(group: (typeof mobileGroups)[number]) {
    setSelectedGroup(group.key);
    const firstAvailableItem = group.items.find((item) => item.href);
    if (firstAvailableItem?.href) router.push(firstAvailableItem.href);
  }

  return (
    <aside className="side">
      <div className="side-head">
        <Link href="/" className="brand"><i /> Impulze</Link>
      </div>

      <nav className="desktop-primary-navigation" aria-label="Primary">
        {NAV.map((g) => (
          <div className="group" key={g.title ?? "root"}>
            {g.title && (
              <Link className="group-title-link" href={g.items.find((item) => item.href)?.href ?? "/overview"}>
                <h4>{g.title}</h4>
              </Link>
            )}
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

      <div className="mobile-primary-navigation">
        <div className="mobile-category-grid" role="tablist" aria-label="Feature categories">
          {mobileGroups.map((group) => (
            <button
              key={group.key}
              type="button"
              role="tab"
              aria-selected={selectedGroup === group.key}
              className={`mobile-category-tab${selectedGroup === group.key ? " active" : ""}`}
              onClick={() => openGroup(group)}
            >
              {group.label}
            </button>
          ))}
        </div>
        <section className="mobile-feature-section" aria-label={`${selectedLabel} section`}>
          <h4 className="mobile-feature-heading">{selectedLabel}</h4>
          <nav className="mobile-feature-list" aria-label={`${selectedLabel} features`}>
          {selectedItems.map((item) =>
            item.href ? (
              <Link key={item.label} href={item.href} className={`nav${path === item.href ? " active" : ""}`} aria-current={path === item.href ? "page" : undefined}>{item.label}</Link>
            ) : (
              <span key={item.label} className="nav" aria-disabled="true">{item.label}<span className="soon">Soon</span></span>
            ),
          )}
          </nav>
        </section>
      </div>
    </aside>
  );
}
