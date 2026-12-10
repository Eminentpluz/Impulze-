import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";

const DIR = new URL("../../supabase/migrations/", import.meta.url);

/**
 * Real Postgres (WASM) with the real migrations applied.
 * The `auth` schema and Supabase roles below are a MINIMAL STAND-IN for a Supabase project, so RLS,
 * constraints and grants are exercised for real; GoTrue itself is not.
 */
export async function migratedDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
  `);
  for (const f of readdirSync(DIR).filter((n) => n.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(new URL(f, DIR), "utf8"));
  }
  await db.exec(`grant all on all tables in schema public to service_role; grant all on all sequences in schema public to service_role;`);
  return db;
}

export type Actor = { role: "anon" } | { role: "authenticated"; uid: string } | { role: "service_role" };

/** Run SQL as a given Supabase role/user. Always restores the superuser session. */
export async function as<T>(db: PGlite, actor: Actor, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.exec(`set role ${actor.role}; select set_config('request.jwt.claim.sub', '${actor.role === "authenticated" ? actor.uid : ""}', false);`);
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  }
}

export function insertSql(table: string, row: Record<string, unknown>): { sql: string; params: unknown[] } {
  const cols = Object.keys(row);
  return { sql: `insert into public.${table} (${cols.join(",")}) values (${cols.map((_, i) => `$${i + 1}`).join(",")})`, params: cols.map((c) => row[c]) };
}
