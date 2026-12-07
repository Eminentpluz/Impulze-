import { test } from "node:test";
import assert from "node:assert/strict";
import { createHttpClient, ProviderError } from "../src/lib/http.ts";

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
const id = (j: unknown) => j as { n: number };
const noSleep = async () => {};

function client(responses: (() => Response | Promise<Response>)[], extra: Record<string, unknown> = {}) {
  let calls = 0;
  let t = 1_000_000;
  const c = createHttpClient({
    source: "test",
    baseUrl: "https://example.test",
    fetchImpl: (async () => {
      const r = responses[Math.min(calls++, responses.length - 1)]!;
      return r();
    }) as typeof fetch,
    now: () => t,
    sleep: noSleep,
    ...extra,
  });
  return { c, calls: () => calls, tick: (ms: number) => (t += ms) };
}

test("returns validated data with provenance metadata", async () => {
  const { c } = client([() => json({ n: 1 })]);
  const r = await c.get("/x", { validate: id });
  assert.equal(r.data.n, 1);
  assert.equal(r.meta.source, "test");
  assert.equal(r.meta.cached, false);
  assert.equal(r.meta.stale, false);
});

test("retries 5xx then succeeds", async () => {
  const { c, calls } = client([() => json({}, 503), () => json({ n: 2 })]);
  const r = await c.get("/x", { validate: id });
  assert.equal(r.data.n, 2);
  assert.equal(calls(), 2);
});

test("honours 429 and gives up after retries with a retryable ProviderError", async () => {
  const { c, calls } = client([() => json({}, 429, { "retry-after": "1" })], { retries: 2 });
  await assert.rejects(c.get("/x", { validate: id }), (e: unknown) => e instanceof ProviderError && e.status === 429 && e.retryable);
  assert.equal(calls(), 3);
});

test("does not retry 4xx", async () => {
  const { c, calls } = client([() => json({}, 404)]);
  await assert.rejects(c.get("/x", { validate: id }), (e: unknown) => e instanceof ProviderError && !e.retryable);
  assert.equal(calls(), 1);
});

test("rejects malformed payloads instead of passing them on", async () => {
  const { c } = client([() => json({ nope: true })]);
  await assert.rejects(
    c.get("/x", { validate: (j) => { if (!(j as { n?: number }).n) throw new Error("missing n"); return j; } }),
    /unexpected response shape: missing n/,
  );
});

test("serves fresh cache, and de-duplicates concurrent requests", async () => {
  const { c, calls } = client([() => json({ n: 3 })]);
  const [a, b] = await Promise.all([c.get("/x", { validate: id }), c.get("/x", { validate: id })]);
  assert.equal(a.data.n, b.data.n);
  assert.equal(calls(), 1);
  const again = await c.get("/x", { validate: id });
  assert.equal(again.meta.cached, true);
  assert.equal(calls(), 1);
});

test("serves STALE data flagged as stale when provider fails after TTL", async () => {
  const { c, tick } = client([() => json({ n: 4 }), () => json({}, 500)], { retries: 0, cacheTtlMs: 1000 });
  await c.get("/x", { validate: id });
  tick(5000);
  const r = await c.get("/x", { validate: id });
  assert.equal(r.data.n, 4);
  assert.equal(r.meta.stale, true);
  assert.equal(c.health.snapshot().failures, 1);
});

test("throws when failing with nothing cached, and health reports it", async () => {
  const { c } = client([() => json({}, 500)], { retries: 0 });
  for (let i = 0; i < 3; i++) await assert.rejects(c.get(`/x${i}`, { validate: id }));
  assert.equal(c.health.snapshot().status, "down");
});

test("times out hung requests", async () => {
  const hang = () => new Promise<Response>(() => {});
  let calls = 0;
  const c = createHttpClient({
    source: "test", baseUrl: "https://example.test", timeoutMs: 20, retries: 0, sleep: noSleep,
    fetchImpl: ((_u: string, init: RequestInit) => { calls++; return new Promise((_r, rej) => init.signal!.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" })))); }) as unknown as typeof fetch,
  });
  void hang;
  await assert.rejects(c.get("/x", { validate: id }), /timeout after 20ms/);
  assert.equal(calls, 1);
});

test("client-side rate limiting spaces requests", async () => {
  const waits: number[] = [];
  let t = 0;
  const c = createHttpClient({
    source: "test", baseUrl: "https://example.test", minIntervalMs: 1000, cacheTtlMs: 0,
    now: () => t, sleep: async (ms) => { waits.push(ms); t += ms; },
    fetchImpl: (async () => json({ n: 1 })) as typeof fetch,
  });
  await c.get("/a", { validate: id });
  await c.get("/b", { validate: id });
  assert.deepEqual(waits, [1000]);
});
