/**
 * Diameter scale for top-holder wallet bubbles.
 * Uses log-normalised token balances and interpolates visible circle area.
 * Null/invalid balances stay at the minimum instead of being treated as 1 token.
 */
export function walletBubbleSizes(
  values: Array<number | null | undefined>,
  minSize = 42,
  maxSize = 84,
): number[] {
  const valid = values.filter((value): value is number =>
    typeof value === "number" && Number.isFinite(value) && value > 0
  );
  if (valid.length === 0) return values.map(() => minSize);
  const logs = valid.map((value) => Math.log1p(value));
  const min = Math.min(...logs);
  const max = Math.max(...logs);
  let validIndex = 0;
  return values.map((value) => {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return minSize;
    const current = logs[validIndex++]!;
    const intensity = max === min ? 0.5 : Math.min(1, Math.max(0, (current - min) / (max - min)));
    return Math.sqrt(minSize * minSize + (maxSize * maxSize - minSize * minSize) * intensity);
  });
}
