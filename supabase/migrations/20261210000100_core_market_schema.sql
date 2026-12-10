-- Impulze Phase 2: core market data schema.
-- Market data is public, server-written (service role only), and every row carries source + timing.

create table public.tokens (
  id            uuid primary key default gen_random_uuid(),
  coingecko_id  text unique,
  mint          text unique,
  symbol        text not null,
  name          text not null,
  decimals      smallint,
  token_program text,
  first_seen_at timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint tokens_has_identifier check (coingecko_id is not null or mint is not null),
  constraint tokens_mint_shape check (mint is null or mint ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  constraint tokens_decimals_range check (decimals is null or decimals between 0 and 255)
);

-- One row per (token, source, time bucket). The bucket is the deduplication key: re-running an
-- ingestion inside the same bucket is a no-op, never a duplicate.
create table public.market_snapshots (
  id               bigint generated always as identity primary key,
  token_id         uuid not null references public.tokens(id) on delete cascade,
  source           text not null check (source in ('coingecko')),
  bucket           timestamptz not null,
  captured_at      timestamptz not null,          -- when the provider data was fetched
  ingestion_run_id uuid,
  rank             integer check (rank is null or rank > 0),
  price_usd        numeric check (price_usd is null or price_usd >= 0),
  market_cap_usd   numeric check (market_cap_usd is null or market_cap_usd >= 0),
  volume_24h_usd   numeric check (volume_24h_usd is null or volume_24h_usd >= 0),
  change_24h_pct   numeric,
  created_at       timestamptz not null default now(),
  constraint market_snapshots_dedup unique (token_id, source, bucket)
);
create index market_snapshots_token_time_idx on public.market_snapshots (token_id, captured_at desc);
create index market_snapshots_captured_idx   on public.market_snapshots (captured_at desc);

create table public.liquidity_pools (
  address          text primary key,
  network          text not null default 'solana' check (network = 'solana'),
  name             text not null,
  dex              text,
  base_token_mint  text,
  pool_created_at  timestamptz,
  first_seen_at    timestamptz not null default now(),
  last_seen_at     timestamptz not null default now(),
  constraint pools_address_shape check (address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  constraint pools_base_mint_shape check (base_token_mint is null or base_token_mint ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$')
);
create index liquidity_pools_base_mint_idx on public.liquidity_pools (base_token_mint);

create table public.pool_snapshots (
  id               bigint generated always as identity primary key,
  pool_address     text not null references public.liquidity_pools(address) on delete cascade,
  source           text not null check (source in ('geckoterminal')),
  bucket           timestamptz not null,
  captured_at      timestamptz not null,
  ingestion_run_id uuid,
  price_usd        numeric check (price_usd is null or price_usd >= 0),
  liquidity_usd    numeric check (liquidity_usd is null or liquidity_usd >= 0),
  volume_24h_usd   numeric check (volume_24h_usd is null or volume_24h_usd >= 0),
  change_24h_pct   numeric,
  fdv_usd          numeric check (fdv_usd is null or fdv_usd >= 0),
  created_at       timestamptz not null default now(),
  constraint pool_snapshots_dedup unique (pool_address, source, bucket)
);
create index pool_snapshots_pool_time_idx on public.pool_snapshots (pool_address, captured_at desc);
create index pool_snapshots_captured_idx  on public.pool_snapshots (captured_at desc);

-- Raw on-chain mint facts, kept as history (authority changes matter for forensics later).
create table public.mint_observations (
  id               bigint generated always as identity primary key,
  mint             text not null check (mint ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  source           text not null check (source in ('solana-rpc')),
  bucket           timestamptz not null,
  observed_at      timestamptz not null,
  token_program    text not null,
  decimals         smallint not null check (decimals between 0 and 255),
  supply_raw       numeric not null check (supply_raw >= 0),
  mint_authority   text,
  freeze_authority text,
  created_at       timestamptz not null default now(),
  constraint mint_observations_dedup unique (mint, source, bucket)
);
create index mint_observations_mint_time_idx on public.mint_observations (mint, observed_at desc);

create table public.ingestion_runs (
  id            uuid primary key default gen_random_uuid(),
  provider      text not null check (provider in ('coingecko','geckoterminal','solana-rpc')),
  job           text not null,
  status        text not null default 'running' check (status in ('running','success','partial','failed')),
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  rows_written  integer not null default 0 check (rows_written >= 0),
  rows_skipped  integer not null default 0 check (rows_skipped >= 0),
  error         text,
  constraint ingestion_runs_finished_consistent check ((status = 'running') = (finished_at is null))
);
create index ingestion_runs_provider_time_idx on public.ingestion_runs (provider, started_at desc);

create table public.provider_health (
  provider              text primary key check (provider in ('coingecko','geckoterminal','solana-rpc')),
  status                text not null check (status in ('unknown','operational','degraded','down')),
  last_attempt_at       timestamptz,
  last_success_at       timestamptz,
  last_error_at         timestamptz,
  last_error            text,
  consecutive_failures  integer not null default 0 check (consecutive_failures >= 0),
  avg_latency_ms        integer check (avg_latency_ms is null or avg_latency_ms >= 0),
  updated_at            timestamptz not null default now()
);

-- Latest snapshot per token / pool. security_invoker: the caller's RLS applies, not the view owner's.
create view public.latest_market_snapshots with (security_invoker = true) as
select distinct on (s.token_id)
       t.id as token_id, t.coingecko_id, t.symbol, t.name, s.source, s.captured_at, s.rank,
       s.price_usd, s.market_cap_usd, s.volume_24h_usd, s.change_24h_pct
from public.market_snapshots s
join public.tokens t on t.id = s.token_id
order by s.token_id, s.captured_at desc;

create view public.latest_pool_snapshots with (security_invoker = true) as
select distinct on (s.pool_address)
       p.address, p.name, p.dex, p.base_token_mint, p.pool_created_at, s.source, s.captured_at,
       s.price_usd, s.liquidity_usd, s.volume_24h_usd, s.change_24h_pct, s.fdv_usd
from public.pool_snapshots s
join public.liquidity_pools p on p.address = s.pool_address
order by s.pool_address, s.captured_at desc;

create function public.set_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger tokens_updated_at before update on public.tokens
  for each row execute function public.set_updated_at();
create trigger provider_health_updated_at before update on public.provider_health
  for each row execute function public.set_updated_at();
