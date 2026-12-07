const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Shape check only (base58, 32-44 chars). It does not prove the address exists on-chain. */
export function isSolanaAddress(value: unknown): value is string {
  return typeof value === "string" && BASE58.test(value);
}

export function assertSolanaAddress(value: unknown): string {
  if (!isSolanaAddress(value)) throw new Error("Invalid Solana address");
  return value;
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}
