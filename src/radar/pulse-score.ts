export interface PulseInputs {
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  change24hPct: number | null;
}
export interface PulseResult {
  score: number | null;
  coverage: number;
  components: { liquidity: number | null; turnover: number | null; momentum: number | null };
}

/** Transparent 0–100 heuristic. Missing provider fields are excluded and weights renormalised. */
export function calculatePulse(input: PulseInputs): PulseResult {
  const liquidity = input.liquidityUsd !== null && Number.isFinite(input.liquidityUsd) && input.liquidityUsd >= 0
    ? Math.min(30, (input.liquidityUsd / 100_000) * 5) : null;
  const turnover = input.liquidityUsd !== null && input.volume24hUsd !== null &&
    Number.isFinite(input.liquidityUsd) && Number.isFinite(input.volume24hUsd) &&
    input.liquidityUsd > 0 && input.volume24hUsd >= 0
    ? Math.min(20, (input.volume24hUsd / input.liquidityUsd) * 2) : null;
  const momentum = input.change24hPct !== null && Number.isFinite(input.change24hPct)
    ? Math.min(30, Math.max(0, input.change24hPct) / 10) : null;
  const available = [
    { value: liquidity, weight: 30 },
    { value: turnover, weight: 20 },
    { value: momentum, weight: 30 },
  ].filter((part): part is { value: number; weight: number } => part.value !== null);
  const weight = available.reduce((sum, part) => sum + part.weight, 0);
  const score = weight === 0 ? null : Math.round(
    available.reduce((sum, part) => sum + (part.value / part.weight) * part.weight, 0) / weight * 100
  );
  return { score, coverage: Math.round(weight / 80 * 100), components: { liquidity, turnover, momentum } };
}
