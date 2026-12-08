import type { Meta } from "../../lib/http.ts";
import { isSolanaAddress } from "../../lib/validate.ts";
import { SPL_TOKEN, TOKEN_2022, type SolanaRpc } from "../../lib/providers/solana-rpc.ts";
import type { Check, MintAccount } from "../../lib/providers/types.ts";

export interface XRayReport {
  account: MintAccount;
  checks: Check[];
  limitations: string[];
}
export type XRayOutcome =
  | { ok: true; report: XRayReport; meta: Meta }
  | { ok: false; kind: "invalid-input" | "provider-unavailable"; message: string };

const LIMITATIONS = [
  "Authority checks cover only mint and freeze authority and the token program.",
  "Holder concentration, liquidity lock/burn, honeypot/sellability and creator history are NOT assessed by this report.",
  "A clean result is not a safety guarantee.",
];

/** Pure: on-chain facts in, explainable checks out. Every check carries its evidence and source. */
export function evaluateMint(m: MintAccount, source = "solana-rpc:getAccountInfo"): Check[] {
  const authCheck = (id: string, label: string, holder: string | null, revoked: string, held: string): Check => ({
    id, label, source,
    status: holder === null ? "pass" : "warn",
    evidence: holder === null ? revoked : `${held} ${holder}.`,
  });
  return [
    authCheck("mint-authority", "Mint authority", m.mintAuthority, "Mint authority is revoked (null); supply cannot be increased.", "Mint authority is held by"),
    authCheck("freeze-authority", "Freeze authority", m.freezeAuthority, "Freeze authority is revoked (null); token accounts cannot be frozen.", "Freeze authority is held by"),
    {
      id: "token-program", label: "Token program", source,
      status: m.program === SPL_TOKEN ? "pass" : m.program === TOKEN_2022 ? "warn" : "unknown",
      evidence:
        m.program === SPL_TOKEN ? "Classic SPL Token program."
        : m.program === TOKEN_2022 ? "Token-2022 program: extensions (transfer fees, hooks) may apply and are NOT inspected yet."
        : `Unrecognised owner program ${m.program}.`,
    },
  ];
}

export async function runTokenXRay(rpc: SolanaRpc, mint: string): Promise<XRayOutcome> {
  if (!isSolanaAddress(mint)) return { ok: false, kind: "invalid-input", message: "Not a valid Solana address (expected 32-44 base58 characters)." };
  try {
    const res = await rpc.getMint(mint);
    return { ok: true, meta: res.meta, report: { account: res.data, checks: evaluateMint(res.data), limitations: LIMITATIONS } };
  } catch (e) {
    return { ok: false, kind: "provider-unavailable", message: e instanceof Error ? e.message : "Unknown error" };
  }
}
