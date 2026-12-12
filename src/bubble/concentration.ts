/**
 * Holder concentration from RPC getTokenLargestAccounts + token supply.
 * IMPORTANT: these are TOKEN ACCOUNTS, not unique owner wallets. One wallet can own several accounts, and
 * exchange/pool/program accounts can be among the largest. Shares are of total supply, exact integer maths.
 */
export interface RawTokenAccount { address: string; amount: string }
export interface HolderEntry { address: string; amountRaw: string; sharePct: number }
export interface ConcentrationReport {
  accounts: HolderEntry[];
  top1Pct: number; top5Pct: number; top10Pct: number; top20Pct: number;
  coveredAccounts: number;
  accountsAreNotOwners: true;
  note: string;
}
export type ConcentrationResult = { ok: true; report: ConcentrationReport } | { ok: false; error: "invalid_supply" | "invalid_account" | "inconsistent_totals" | "no_accounts" };

const DIGITS = /^\d+$/;
const pct = (part: bigint, whole: bigint) => Number((part * 1_000_000n) / whole) / 10_000; // percent, 4 decimals, no float drift

export function computeConcentration(rows: RawTokenAccount[], supplyRaw: string): ConcentrationResult {
  if (!DIGITS.test(supplyRaw) || BigInt(supplyRaw) === 0n) return { ok: false, error: "invalid_supply" };
  if (!rows.length) return { ok: false, error: "no_accounts" };
  const supply = BigInt(supplyRaw);
  const parsed: { address: string; amount: bigint }[] = [];
  for (const r of rows) {
    if (typeof r.address !== "string" || !r.address || typeof r.amount !== "string" || !DIGITS.test(r.amount)) return { ok: false, error: "invalid_account" };
    parsed.push({ address: r.address, amount: BigInt(r.amount) });
  }
  parsed.sort((a, b) => (a.amount === b.amount ? 0 : a.amount > b.amount ? -1 : 1));
  const total = parsed.reduce((s, p) => s + p.amount, 0n);
  if (total > supply) return { ok: false, error: "inconsistent_totals" }; // accounts cannot hold more than supply
  const topSum = (n: number) => pct(parsed.slice(0, n).reduce((s, p) => s + p.amount, 0n), supply);
  return {
    ok: true,
    report: {
      accounts: parsed.map((p) => ({ address: p.address, amountRaw: p.amount.toString(), sharePct: pct(p.amount, supply) })),
      top1Pct: topSum(1), top5Pct: topSum(5), top10Pct: topSum(10), top20Pct: topSum(20),
      coveredAccounts: parsed.length, accountsAreNotOwners: true,
      note: "Token accounts, not unique wallets. Pool, exchange and program accounts may appear. RPC returns at most the 20 largest accounts.",
    },
  };
}
