import { z } from "zod";

const Addr = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/);
export const TransferSchema = z.object({
  signature: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{60,90}$/),
  index: z.number().int().min(0).default(0),
  slot: z.number().int().nonnegative(),
  blockTime: z.number().int().positive(), // unix seconds
  mint: Addr, from: Addr, to: Addr,
  amountRaw: z.string().regex(/^\d+$/),
  decimals: z.number().int().min(0).max(255),
});
export type Transfer = z.infer<typeof TransferSchema>;
export interface Rejection { index: number; reason: string }

/** Validates untrusted indexer output. Invalid, duplicate or future-dated records are rejected and counted, never repaired. */
export function parseTransfers(input: unknown, nowSec: number = Math.floor(Date.now() / 1000)): { valid: Transfer[]; rejected: Rejection[] } {
  if (!Array.isArray(input)) return { valid: [], rejected: [{ index: -1, reason: "payload is not an array" }] };
  const seen = new Set<string>();
  const valid: Transfer[] = [];
  const rejected: Rejection[] = [];
  input.forEach((raw, i) => {
    const r = TransferSchema.safeParse(raw);
    if (!r.success) return void rejected.push({ index: i, reason: r.error.issues[0]?.path.join(".") || "invalid" });
    const t = r.data;
    if (t.blockTime > nowSec + 300) return void rejected.push({ index: i, reason: "blockTime in the future" });
    const key = `${t.signature}:${t.index}`;
    if (seen.has(key)) return void rejected.push({ index: i, reason: "duplicate" });
    seen.add(key);
    valid.push(t);
  });
  return { valid, rejected };
}

export const withinRange = (t: Transfer, sinceSec: number, untilSec: number) => t.blockTime >= sinceSec && t.blockTime <= untilSec;

export interface TransferSummary { count: number; totalRaw: string; topFlows: { from: string; to: string; count: number; totalRaw: string }[] }
export function summarizeTransfers(list: Transfer[], sinceSec: number, untilSec: number, topN = 10): TransferSummary {
  const flows = new Map<string, { from: string; to: string; count: number; total: bigint }>();
  let total = 0n, count = 0;
  for (const t of list) {
    if (!withinRange(t, sinceSec, untilSec)) continue;
    count++; total += BigInt(t.amountRaw);
    const k = `${t.from}>${t.to}`;
    const f = flows.get(k) ?? { from: t.from, to: t.to, count: 0, total: 0n };
    f.count++; f.total += BigInt(t.amountRaw); flows.set(k, f);
  }
  const topFlows = [...flows.values()].sort((a, b) => (a.total === b.total ? b.count - a.count : a.total > b.total ? -1 : 1)).slice(0, topN)
    .map((f) => ({ from: f.from, to: f.to, count: f.count, totalRaw: f.total.toString() }));
  return { count, totalRaw: total.toString(), topFlows };
}

export interface Connection { from: string; to: string; transferCount: number; totalRaw: string; evidence: string[] }
/**
 * Wallet connections come ONLY from validated transfers, and every edge lists its transaction signatures.
 * Holding the same token, or similar balances, never creates an edge.
 */
export function buildConnections(list: Transfer[], opts: { minTransfers?: number; maxEvidence?: number } = {}): Connection[] {
  const min = opts.minTransfers ?? 1, cap = opts.maxEvidence ?? 20;
  const edges = new Map<string, { from: string; to: string; n: number; total: bigint; sigs: string[] }>();
  for (const t of list) {
    if (t.from === t.to) continue;
    const k = `${t.from}>${t.to}`;
    const e = edges.get(k) ?? { from: t.from, to: t.to, n: 0, total: 0n, sigs: [] };
    e.n++; e.total += BigInt(t.amountRaw);
    if (e.sigs.length < cap && !e.sigs.includes(t.signature)) e.sigs.push(t.signature);
    edges.set(k, e);
  }
  return [...edges.values()].filter((e) => e.n >= min && e.sigs.length > 0)
    .map((e) => ({ from: e.from, to: e.to, transferCount: e.n, totalRaw: e.total.toString(), evidence: e.sigs }));
}
