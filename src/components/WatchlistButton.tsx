"use client";

import { useEffect, useState } from "react";

type WatchItem = {
  id: string;
  label: string;
  mint: string;
  addedAt: number;
  priceUsd?: number | null;
  liquidityUsd?: number | null;
  volume24hUsd?: number | null;
  change24hPct?: number | null;
  fetchedAt?: string | null;
  error?: string | null;
};

const KEY = "impulze.watchlist.v1";

export function WatchlistButton({ mint, label }: { mint: string | null | undefined; label: string }) {
  const [saved, setSaved] = useState(false);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!mint) {
      setReady(true);
      return;
    }
    try {
      const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
      if (Array.isArray(parsed)) {
        setSaved(parsed.some((item) => item && typeof item === "object" && "mint" in item && item.mint === mint));
      }
    } catch {
      setMessage("Browser storage is unavailable.");
    }
    setReady(true);
  }, [mint]);

  function toggle() {
    if (!mint || !ready) return;
    try {
      const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
      const items: WatchItem[] = Array.isArray(parsed)
        ? parsed.filter((item): item is WatchItem => !!item && typeof item === "object" && typeof item.mint === "string" && typeof item.id === "string" && typeof item.label === "string")
        : [];
      if (items.some((item) => item.mint === mint)) {
        window.localStorage.setItem(KEY, JSON.stringify(items.filter((item) => item.mint !== mint)));
        setSaved(false);
        setMessage("Removed from watchlist.");
      } else {
        const cleanLabel = label.trim() || mint.slice(0, 6) + "…" + mint.slice(-5);
        items.unshift({ id: mint, label: cleanLabel, mint, addedAt: Date.now() });
        window.localStorage.setItem(KEY, JSON.stringify(items));
        setSaved(true);
        setMessage("Added to watchlist.");
      }
    } catch {
      setMessage("Could not update browser watchlist storage.");
    }
  }

  const actionLabel = saved ? "Remove from watchlist" : "Add to watchlist";

  return (
    <span className="watchlist-quick-add">
      <button
        type="button"
        disabled={!mint || !ready}
        aria-label={actionLabel}
        aria-pressed={saved}
        title={actionLabel}
        onClick={toggle}
        style={{
          display: "inline-grid",
          placeItems: "center",
          width: 28,
          height: 28,
          padding: 0,
          border: "1px solid var(--border)",
          borderRadius: 7,
          background: "transparent",
          color: saved ? "var(--page-accent, var(--violet-2))" : "var(--muted)",
          fontSize: 18,
          lineHeight: 1,
          cursor: mint && ready ? "pointer" : "not-allowed",
          opacity: mint && ready ? 1 : 0.5,
        }}
      >
        {saved ? "★" : "☆"}
      </button>
      {message && <span className="muted" role="status">{message}</span>}
    </span>
  );
}
