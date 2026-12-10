-- Impulze Phase 2: Row Level Security + least-privilege grants.
-- Model: market data = public read, service-role write. User data = owner only. Ops tables = admin read.
-- service_role bypasses RLS by design and must only ever be used server-side.

alter table public.tokens              enable row level security;
alter table public.market_snapshots    enable row level security;
alter table public.liquidity_pools     enable row level security;
alter table public.pool_snapshots      enable row level security;
alter table public.mint_observations   enable row level security;
alter table public.ingestion_runs      enable row level security;
alter table public.provider_health     enable row level security;
alter table public.profiles            enable row level security;
alter table public.watchlists          enable row level security;
alter table public.watchlist_items     enable row level security;
alter table public.alerts              enable row level security;
alter table public.reports             enable row level security;
alter table public.api_keys            enable row level security;

-- Start from nothing, then grant exactly what is needed.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;   -- needed by policies evaluated as the caller

-- Public market data: read-only for everyone. No insert/update/delete policy exists for clients.
grant select on public.tokens, public.market_snapshots, public.liquidity_pools, public.pool_snapshots,
                public.mint_observations, public.provider_health,
                public.latest_market_snapshots, public.latest_pool_snapshots
  to anon, authenticated;
create policy tokens_public_read            on public.tokens            for select to anon, authenticated using (true);
create policy market_snapshots_public_read  on public.market_snapshots  for select to anon, authenticated using (true);
create policy liquidity_pools_public_read   on public.liquidity_pools   for select to anon, authenticated using (true);
create policy pool_snapshots_public_read    on public.pool_snapshots    for select to anon, authenticated using (true);
create policy mint_observations_public_read on public.mint_observations for select to anon, authenticated using (true);
create policy provider_health_public_read   on public.provider_health   for select to anon, authenticated using (true);

-- Ingestion runs may contain error text: admins only.
grant select on public.ingestion_runs to authenticated;
create policy ingestion_runs_admin_read on public.ingestion_runs for select to authenticated using (public.is_admin());

-- Profiles: read own row; update only display_name (role changes are service-role/admin SQL only).
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
create policy profiles_select_own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Watchlists / items / alerts / reports: owner only.
grant select, insert, update, delete on public.watchlists to authenticated;
create policy watchlists_owner on public.watchlists for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.watchlist_items to authenticated;
create policy watchlist_items_owner on public.watchlist_items for all to authenticated
  using (exists (select 1 from public.watchlists w where w.id = watchlist_id and w.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.watchlists w where w.id = watchlist_id and w.owner_id = (select auth.uid())));

grant select, insert, update, delete on public.alerts to authenticated;
create policy alerts_owner on public.alerts for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.reports to authenticated;
create policy reports_owner on public.reports for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select on public.reports to anon;
create policy reports_public_read on public.reports for select to anon, authenticated using (is_public);

-- API keys: owners can read metadata and revoke. The hash is never readable by clients, and keys are
-- created server-side only (the raw key is shown once and never stored).
grant select (id, owner_id, name, key_prefix, scopes, created_at, last_used_at, revoked_at) on public.api_keys to authenticated;
grant update (revoked_at) on public.api_keys to authenticated;
create policy api_keys_owner_read   on public.api_keys for select to authenticated using (owner_id = (select auth.uid()));
create policy api_keys_owner_revoke on public.api_keys for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
