import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Bearer-secret check for /api/cron/ingest.
 * Compares fixed-length SHA-256 digests and emits diagnostics without credentials.
 */
export type CronAuthReason = "ok" | "server_secret_missing" | "missing_header" | "malformed_scheme" | "empty_token" | "mismatch";

export interface CronAuthDiagnostics {
  headerPresent: boolean;
  scheme: "bearer" | "other" | "none";
  suppliedLength: number | null;
  expectedLength: number | null;
  expectedFormat: "hex64" | "has_inner_whitespace" | "too_short" | "other" | "missing";
  expectedNormalization: string[];
  suppliedHadOuterWhitespace: boolean;
  doubleBearerPrefix: boolean;
  unresolvedTemplate: boolean;
  suppliedMatchesExpectedLength: boolean | null;
}
export interface CronAuthResult { ok: boolean; reason: CronAuthReason; diagnostics: CronAuthDiagnostics }

const sha256 = (s: string) => createHash("sha256").update(s, "utf8").digest();

export function normalizeSecret(raw: string | undefined): { value: string | null; steps: string[] } {
  if (raw === undefined) return { value: null, steps: [] };
  const steps: string[] = [];
  let v = raw.replace(/^\uFEFF/, "");
  const trimmed = v.trim();
  if (trimmed !== v) steps.push("trimmed_whitespace");
  v = trimmed;
  if (v.length >= 2 && ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))) {
    v = v.slice(1, -1).trim();
    steps.push("removed_wrapping_quotes");
  }
  return { value: v.length ? v : null, steps };
}

function secretFormat(v: string | null): CronAuthDiagnostics["expectedFormat"] {
  if (!v) return "missing";
  if (/^[0-9a-f]{64}$/.test(v)) return "hex64";
  if (/\s/.test(v)) return "has_inner_whitespace";
  if (v.length < 32) return "too_short";
  return "other";
}

export function verifyCronAuth(authorizationHeader: string | null, rawSecret: string | undefined): CronAuthResult {
  const { value: expected, steps } = normalizeSecret(rawSecret);
  const d: CronAuthDiagnostics = {
    headerPresent: authorizationHeader !== null && authorizationHeader !== "",
    scheme: "none", suppliedLength: null, expectedLength: expected ? expected.length : null,
    expectedFormat: secretFormat(expected), expectedNormalization: steps,
    suppliedHadOuterWhitespace: false, doubleBearerPrefix: false, unresolvedTemplate: false, suppliedMatchesExpectedLength: null,
  };
  if (!expected) return { ok: false, reason: "server_secret_missing", diagnostics: d };
  if (!d.headerPresent) return { ok: false, reason: "missing_header", diagnostics: d };

  const m = /^\s*(\S+)\s+([\s\S]*)$/.exec(authorizationHeader as string);
  if (!m || m[1]!.toLowerCase() !== "bearer") {
    d.scheme = "other";
    return { ok: false, reason: "malformed_scheme", diagnostics: d };
  }
  d.scheme = "bearer";
  const rawToken = m[2]!;
  const token = rawToken.trim();
  d.suppliedHadOuterWhitespace = token !== rawToken;
  d.suppliedLength = token.length;
  if (!token) return { ok: false, reason: "empty_token", diagnostics: d };
  d.doubleBearerPrefix = /^bearer\s/i.test(token);
  d.unresolvedTemplate = /^(<<.*>>|\{\{.*\}\}|\$\{.*\}|%.*%)$/.test(token);
  d.suppliedMatchesExpectedLength = token.length === expected.length;

  const ok = timingSafeEqual(sha256(token), sha256(expected));
  return { ok, reason: ok ? "ok" : "mismatch", diagnostics: d };
}
