import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeSecret, verifyCronAuth } from "../src/lib/cron-auth.ts";

// Test-only values. Never real secrets.
const HEX = "0123456789abcdef".repeat(4);
const PHRASE = Array.from({ length: 32 }, (_, i) => `word${i}`).join(" ");

test("accepts the exact secret", () => {
  const r = verifyCronAuth(`Bearer ${HEX}`, HEX);
  assert.equal(r.ok, true);
  assert.equal(r.reason, "ok");
  assert.equal(r.diagnostics.expectedFormat, "hex64");
});

test("fails closed when the server secret is missing, empty or whitespace", () => {
  for (const s of [undefined, "", "   \n"]) {
    const r = verifyCronAuth(`Bearer ${HEX}`, s);
    assert.equal(r.ok, false);
    assert.equal(r.reason, "server_secret_missing");
  }
});

test("missing / malformed / empty headers are distinguished and rejected", () => {
  assert.equal(verifyCronAuth(null, HEX).reason, "missing_header");
  assert.equal(verifyCronAuth("", HEX).reason, "missing_header");
  assert.equal(verifyCronAuth(`Basic ${HEX}`, HEX).reason, "malformed_scheme");
  assert.equal(verifyCronAuth(HEX, HEX).reason, "malformed_scheme");
  assert.equal(verifyCronAuth("Bearer    ", HEX).ok, false);
});

test("wrong secrets are rejected, including prefixes, suffixes and different case", () => {
  for (const bad of [HEX.slice(1), HEX + "0", HEX.toUpperCase(), "x".repeat(64), HEX.replace("0", "1")]) {
    const r = verifyCronAuth(`Bearer ${bad}`, HEX);
    assert.equal(r.ok, false, bad);
    assert.equal(r.reason, "mismatch");
  }
});

test("normalises the transport mistakes that cause real 401s", () => {
  assert.equal(verifyCronAuth(`Bearer ${HEX}`, `${HEX}\n`).ok, true);
  assert.equal(verifyCronAuth(`Bearer ${HEX}`, ` ${HEX} `).ok, true);
  assert.equal(verifyCronAuth(`Bearer ${HEX}`, `"${HEX}"`).ok, true);
  assert.equal(verifyCronAuth(`bearer ${HEX}`, HEX).ok, true);
  assert.equal(verifyCronAuth(`Bearer   ${HEX}  `, HEX).ok, true);
  const r = verifyCronAuth(`Bearer ${HEX}`, `${HEX}\n`);
  assert.deepEqual(r.diagnostics.expectedNormalization, ["trimmed_whitespace"]);
  assert.deepEqual(normalizeSecret(`"${HEX}"`).steps, ["removed_wrapping_quotes"]);
});

test("a multi-word phrase secret works only when reproduced exactly", () => {
  assert.equal(verifyCronAuth(`Bearer ${PHRASE}`, PHRASE).ok, true);
  const collapsed = PHRASE.replace(/ /g, "");
  const r = verifyCronAuth(`Bearer ${collapsed}`, PHRASE);
  assert.equal(r.ok, false);
  assert.equal(r.diagnostics.expectedFormat, "has_inner_whitespace");
  assert.equal(r.diagnostics.suppliedMatchesExpectedLength, false);
  assert.equal(verifyCronAuth(`Bearer ${PHRASE.replace(" ", "  ")}`, PHRASE).ok, false);
});

test("diagnostics identify the common client mistakes", () => {
  assert.equal(verifyCronAuth(`Bearer Bearer ${HEX}`, HEX).diagnostics.doubleBearerPrefix, true);
  for (const t of ["<<CRON_SECRET>>", "{{CRON_SECRET}}", "${CRON_SECRET}"]) {
    assert.equal(verifyCronAuth(`Bearer ${t}`, HEX).diagnostics.unresolvedTemplate, true, t);
  }
  assert.equal(verifyCronAuth(`Bearer ${HEX}`, HEX).diagnostics.unresolvedTemplate, false);
});

test("results and diagnostics NEVER contain the secret or the supplied token", () => {
  const supplied = "supplied-token-value-that-must-not-leak";
  for (const [hdr, sec] of [[`Bearer ${supplied}`, HEX], [`Bearer ${HEX}`, HEX], [`Bearer ${PHRASE}`, PHRASE]] as const) {
    const json = JSON.stringify(verifyCronAuth(hdr, sec));
    assert.ok(!json.includes(sec), "secret leaked");
    assert.ok(!json.includes(supplied), "supplied token leaked");
  }
});
