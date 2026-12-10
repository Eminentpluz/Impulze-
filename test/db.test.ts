import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { as, migratedDb } from "./helpers/db.ts";

const U1 = "11111111-1111-1111-1111-111111111111";
const U2 = "22222222-2222-2222-2222-222222222222";
const ADMIN = "33333333-3333-3333-3333-333333333333";
const MINT = "So11111111111111111111111111111111111111112";
let db: PGlite;

before(async () => {
  db = await migratedDb();
  // Supabase creates profiles via the auth.users trigger; this exercises that trigger too.
  await db.exec(`insert into auth.users (id, email) values ('${U1}','a@x.test'),('${U2}','b@x.test'),('${ADMIN}','admin@x.test');
                 update public.profiles set role = 'admin' where id = '${ADMIN}';`);
});
after(async () => { await db.close(); });

const rejects = (p: Promise<unknown>, re: RegExp) => assert.rejects(p, re);

test("migrations apply cleanly and signup trigger creates a profile with role user", async () => {
  const r = await db.query<{ role: string }>(`select role from public.profiles where id = '${U1}'`);
  assert.equal(r.rows[0]?.role, "user");
});

test("tokens: needs an identifier; mint must be base58-shaped; coingecko_id unique", async () => {
  await rejects(db.exec(`insert into public.tokens (symbol, name) values ('X','x')`), /tokens_has_identifier/);
  await rejects(db.exec(`insert into public.tokens (mint, symbol, name) values ('bad!','X','x')`), /tokens_mint_shape/);
  await db.exec(`insert into public.tokens (coingecko_id, symbol, name) values ('solana','SOL','Solana')`);
  await rejects(db.exec(`insert into public.tokens (coingecko_id, symbol, name) values ('solana','SOL','dup')`), /unique/i);
});

test("market snapshots are deduplicated per (token, source, bucket) and reject nonsense values", async () => {
  const { rows: [t] } = await db.query<{ id: string }>(`select id from public.tokens where coingecko_id='solana'`);
  const ins = `insert into public.market_snapshots (token_id, source, bucket, captured_at, price_usd) values ($1,'coingecko',$2,$2,$3)`;
  await db.query(ins, [t!.id, "2026-12-10T10:00:00Z", 150]);
  await rejects(db.query(ins, [t!.id, "2026-12-10T10:00:00Z", 151]), /market_snapshots_dedup/);
  await db.query(ins, [t!.id, "2026-12-10T10:05:00Z", 152]);
  await rejects(db.query(ins, [t!.id, "2026-12-10T10:10:00Z", -1]), /price_usd/);
  await rejects(db.query(`insert into public.market_snapshots (token_id, source, bucket, captured_at) values ($1,'madeup',now(),now())`, [t!.id]), /source/);
});

test("latest_market_snapshots returns the newest snapshot per token", async () => {
  const { rows } = await db.query<{ price_usd: string }>(`select price_usd from public.latest_market_snapshots where coingecko_id='solana'`);
  assert.equal(rows.length, 1);
  assert.equal(Number(rows[0]!.price_usd), 152);
});

test("ingestion_runs: running <=> no finished_at", async () => {
  await rejects(db.exec(`insert into public.ingestion_runs (provider, job, status) values ('coingecko','m','success')`), /finished_consistent/);
  await db.exec(`insert into public.ingestion_runs (provider, job) values ('coingecko','market')`);
});

test("RLS: anon and users can READ market data but can never WRITE it", async () => {
  for (const actor of [{ role: "anon" }, { role: "authenticated", uid: U1 }] as const) {
    const rows = await as<{ symbol: string }>(db, actor, `select symbol from public.tokens`);
    assert.equal(rows.length, 1);
    await rejects(as(db, actor, `insert into public.tokens (coingecko_id, symbol, name) values ('evil','E','e')`), /permission denied/);
    await rejects(as(db, actor, `update public.tokens set name = 'hacked'`), /permission denied/);
    await rejects(as(db, actor, `delete from public.market_snapshots`), /permission denied/);
    await rejects(as(db, actor, `insert into public.provider_health (provider, status) values ('coingecko','operational')`), /permission denied/);
  }
  const ok = await as(db, { role: "service_role" }, `insert into public.tokens (coingecko_id, symbol, name) values ('bonk','BONK','Bonk') returning id`);
  assert.equal(ok.length, 1);
});

test("RLS: ingestion_runs readable by admins only", async () => {
  assert.equal((await as(db, { role: "authenticated", uid: ADMIN }, `select 1 from public.ingestion_runs`)).length, 1);
  assert.equal((await as(db, { role: "authenticated", uid: U1 }, `select 1 from public.ingestion_runs`)).length, 0);
  await rejects(as(db, { role: "anon" }, `select 1 from public.ingestion_runs`), /permission denied/);
});

test("RLS: watchlists are private to their owner, including items", async () => {
  const [w] = await as<{ id: string }>(db, { role: "authenticated", uid: U1 }, `insert into public.watchlists (name) values ('mine') returning id`);
  await as(db, { role: "authenticated", uid: U1 }, `insert into public.watchlist_items (watchlist_id, address) values ($1,$2)`, [w!.id, MINT]);
  assert.equal((await as(db, { role: "authenticated", uid: U1 }, `select 1 from public.watchlists`)).length, 1);
  assert.equal((await as(db, { role: "authenticated", uid: U2 }, `select 1 from public.watchlists`)).length, 0);
  assert.equal((await as(db, { role: "authenticated", uid: U2 }, `select 1 from public.watchlist_items`)).length, 0);
  // U2 cannot insert into U1's list, cannot spoof owner, cannot delete/update U1's rows
  await rejects(as(db, { role: "authenticated", uid: U2 }, `insert into public.watchlist_items (watchlist_id, address) values ($1,$2)`, [w!.id, MINT]), /row-level security/);
  await rejects(as(db, { role: "authenticated", uid: U2 }, `insert into public.watchlists (owner_id, name) values ($1,'spoof')`, [U1]), /row-level security/);
  await as(db, { role: "authenticated", uid: U2 }, `delete from public.watchlists`);
  assert.equal((await as(db, { role: "authenticated", uid: U1 }, `select 1 from public.watchlists`)).length, 1);
  await rejects(as(db, { role: "anon" }, `select 1 from public.watchlists`), /permission denied/);
});

test("RLS: reports are private unless explicitly public", async () => {
  await as(db, { role: "authenticated", uid: U1 }, `insert into public.reports (kind, subject, payload) values ('token_xray','a','{}'), ('token_xray','b','{}')`);
  await as(db, { role: "authenticated", uid: U1 }, `update public.reports set is_public = true where subject = 'b'`);
  assert.deepEqual((await as<{ subject: string }>(db, { role: "anon" }, `select subject from public.reports`)).map((r) => r.subject), ["b"]);
  assert.equal((await as(db, { role: "authenticated", uid: U2 }, `select 1 from public.reports where subject = 'a'`)).length, 0);
});

test("RLS: api_keys hash is never readable by clients, only revocable by owner", async () => {
  const hash = "a".repeat(64);
  await db.query(`insert into public.api_keys (owner_id, name, key_prefix, key_hash) values ($1,'k','imp_abc',$2)`, [U1, hash]);
  await rejects(as(db, { role: "authenticated", uid: U1 }, `select key_hash from public.api_keys`), /permission denied/);
  await rejects(as(db, { role: "authenticated", uid: U1 }, `select * from public.api_keys`), /permission denied/);
  assert.equal((await as(db, { role: "authenticated", uid: U1 }, `select id, key_prefix from public.api_keys`)).length, 1);
  assert.equal((await as(db, { role: "authenticated", uid: U2 }, `select id from public.api_keys`)).length, 0);
  await rejects(as(db, { role: "authenticated", uid: U1 }, `insert into public.api_keys (name, key_prefix, key_hash) values ('x','imp_zzz','${"b".repeat(64)}')`), /permission denied/);
  await as(db, { role: "authenticated", uid: U1 }, `update public.api_keys set revoked_at = now()`);
  await rejects(as(db, { role: "authenticated", uid: U1 }, `update public.api_keys set scopes = '{admin}'`), /permission denied/);
});

test("RLS: users cannot escalate their own role", async () => {
  await rejects(as(db, { role: "authenticated", uid: U1 }, `update public.profiles set role = 'admin' where id = '${U1}'`), /permission denied/);
  await as(db, { role: "authenticated", uid: U1 }, `update public.profiles set display_name = 'Eminent' where id = '${U1}'`);
  assert.equal((await as(db, { role: "authenticated", uid: U2 }, `select 1 from public.profiles where id = '${U1}'`)).length, 0);
});
