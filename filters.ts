import type { MarketInput } from "./types.ts";

export interface Filters {
  query: string;
  dex: string | null;
  minLiquidityUsd: number | null;
  minVolumeUsd: number | null;
  momentum: "all" | "positive" | "negative";
}
export const NO_FILTERS: Filters = { query: "", dex: null, minLiquidityUsd: null, minVolumeUsd: null, momentum: "all" };

/** Symbol/name: case-insensitive substring. Mint: exact, or a prefix of at least 6 characters (case-sensitive; base58 is). */
export function matchesQuery(m: MarketInput, raw: string): boolean {
  const q = raw.trim();
  if (!q) return true;
  const lower = q.toLowerCase();
  if (m.symbol.toLowerCase().includes(lower) || m.name.toLowerCase().includes(lower)) return true;
  if (m.mint && (m.mint === q || (q.length >= 6 && m.mint.startsWith(q)))) return true;
  return false;
}

/**
 * Unknown (null) values never pass an active numeric/momentum filter: "unknown" is not "big enough".
 * Returns how many rows were dropped for lacking the filtered field so the UI can say so.
 */
export function applyFilters(rows: MarketInput[], f: Filters): { rows: MarketInput[]; droppedUnknown: number } {
  let droppedUnknown = 0;
  const out = rows.filter((m) => {
    if (!matchesQuery(m, f.query)) return false;
    if (f.dex !== null && m.dex !== f.dex) return false;
    if (f.minLiquidityUsd !== null) {
      if (m.liquidityUsd === null) { droppedUnknown++; return false; }
      if (m.liquidityUsd < f.minLiquidityUsd) return false;
    }
    if (f.minVolumeUsd !== null) {
      if (m.volume24hUsd === null) { droppedUnknown++; return false; }
      if (m.volume24hUsd < f.minVolumeUsd) return false;
    }
    if (f.momentum !== "all") {
      if (m.change24hPct === null) { droppedUnknown++; return false; }
      if (f.momentum === "positive" ? !(m.change24hPct > 0) : !(m.change24hPct < 0)) return false;
    }
    return true;
  });
  return { rows: out, droppedUnknown };
}
