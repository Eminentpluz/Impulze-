export interface Circle { id: string; r: number }
export interface Placed extends Circle { x: number; y: number }

/**
 * Deterministic circle packing: largest first, each placed on an outward spiral at the first non-overlapping spot,
 * then uniformly scaled (radii too) to fit width x height. Same input -> same layout, so bubbles do not jump on refresh.
 */
export function packCircles(circles: Circle[], width: number, height: number, padding = 3): Placed[] {
  if (!circles.length) return [];
  const sorted = [...circles].sort((a, b) => b.r - a.r || a.id.localeCompare(b.id));
  const placed: Placed[] = [];
  for (const c of sorted) {
    if (!placed.length) { placed.push({ ...c, x: 0, y: 0 }); continue; }
    let angle = 0, dist = 0;
    for (;;) {
      const x = Math.cos(angle) * dist, y = Math.sin(angle) * dist * 0.8; // slightly flattened to suit landscape viewports
      if (placed.every((p) => Math.hypot(p.x - x, p.y - y) >= p.r + c.r + padding)) { placed.push({ ...c, x, y }); break; }
      angle += 0.35; dist += 0.45;
    }
  }
  const minX = Math.min(...placed.map((p) => p.x - p.r)), maxX = Math.max(...placed.map((p) => p.x + p.r));
  const minY = Math.min(...placed.map((p) => p.y - p.r)), maxY = Math.max(...placed.map((p) => p.y + p.r));
  const k = Math.min(width / (maxX - minX), height / (maxY - minY));
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  return placed.map((p) => ({ id: p.id, r: p.r * k, x: (p.x - cx) * k + width / 2, y: (p.y - cy) * k + height / 2 }));
}
