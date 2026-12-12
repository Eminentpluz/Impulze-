import type { Bubble, Exclusion, MarketInput, Metric } from "./types.ts";

export interface RadiusRange { minR: number; maxR: number }
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Log-normalised position of v in [min,max]. Market values span orders of magnitude, so linear scaling would hide most tokens. */
export function intensity(v: number, min: number, max: number): number {
  if (!(v > 0) || !(min > 0) || !(max >= min)) return 0;
  if (max === min) return 0.5;
  return clamp01((Math.log1p(v) - Math.log1p(min)) / (Math.log1p(max) - Math.log1p(min)));
}

/** Area grows with intensity (r ~ sqrt(t)), bounded to [minR, maxR]. */
export function radiusFor(t: number, { minR, maxR }: RadiusRange): number {
  return minR + (maxR - minR) * Math.sqrt(clamp01(t));
}

const hex = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const toHex = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0");
export function lerpColor(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hex(a), [br, bg, bb] = hex(b), k = clamp01(t);
  return `#${toHex(ar + (br - ar) * k)}${toHex(ag + (bg - ag) * k)}${toHex(ab + (bb - ab) * k)}`;
}

/** Violet ramp for volume/liquidity/holdings intensity (dim -> secondary violet). */
export const INTENSITY_LOW = "#2a2250";
export const INTENSITY_HIGH = "#a78bfa";
export const intensityColor = (t: number) => lerpColor(INTENSITY_LOW, INTENSITY_HIGH, t);

/** Diverging momentum colour: negative #F05C70, neutral, positive #24C78B; saturates at +/-saturatePct. */
export function momentumColor(changePct: number | null, saturatePct = 20): string {
  if (changePct === null || !Number.isFinite(changePct)) return "#3a3a48"; // unknown, visibly neutral
  const t = clamp01(Math.abs(changePct) / saturatePct);
  return lerpColor("#3a3a48", changePct >= 0 ? "#24c78b" : "#f05c70", t);
}

export function metricValue(metric: Metric, m: MarketInput): number | null {
  if (metric === "volume") return m.volume24hUsd;
  if (metric === "liquidity") return m.liquidityUsd;
  return null; // holdings / transfers / connections come from their own datasets, never from market rows
}

export const bubbleId = (m: MarketInput) => m.mint ?? m.poolAddress ?? `${m.source}:${m.symbol}`;

/**
 * Turns market rows into sized, coloured bubbles for a market metric.
 * Rows without a real value are EXCLUDED and reported, never drawn with an invented size.
 */
export function buildBubbles(rows: MarketInput[], metric: "volume" | "liquidity", range: RadiusRange): { bubbles: Bubble[]; excluded: Exclusion[] } {
  const excluded: Exclusion[] = [];
  const usable: { m: MarketInput; v: number }[] = [];
  for (const m of rows) {
    const v = metricValue(metric, m);
    if (v === null || !Number.isFinite(v)) excluded.push({ id: bubbleId(m), reason: "no_value_from_provider" });
    else if (v <= 0) excluded.push({ id: bubbleId(m), reason: "non_positive_value" });
    else usable.push({ m, v });
  }
  if (!usable.length) return { bubbles: [], excluded };
  const vs = usable.map((u) => u.v);
  const min = Math.min(...vs), max = Math.max(...vs);
  const bubbles = usable.map(({ m, v }): Bubble => {
    const t = intensity(v, min, max);
    return { id: bubbleId(m), input: m, value: v, intensity: t, radius: radiusFor(t, range), color: intensityColor(t) };
  });
  return { bubbles, excluded };
}

/** Which label fits inside a bubble of radius r (px). */
export function labelMode(r: number): "symbol+value" | "symbol" | "none" {
  if (r >= 34) return "symbol+value";
  if (r >= 16) return "symbol";
  return "none";
}
