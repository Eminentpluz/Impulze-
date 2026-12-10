-- Impulze Phase 2: user-owned tables. Designed now so later phases (watchlists, alerts, reports,
-- API keys) extend the schema instead of reshaping it. No application feature uses them yet
-- except profiles.

create type public.app_role as enum ('user', 'admin');

create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) <= 80),
  role         public.app_role not null default 'user',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- SECURITY DEFINER so policies can ask "is this user an admin?" without recursive RLS on profiles.
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin');
$$;

create table public.watchlists (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name       text not null check (char_length(name) between 1 and 80),
  kind       text not null default 'token' check (kind in ('token','wallet')),
  created_at timestamptz not null default now(),
  constraint watchlists_owner_name unique (owner_id, name)
);
create index watchlists_owner_idx on public.watchlists (owner_id);

create table public.watchlist_items (
  id           uuid primary key default gen_random_uuid(),
  watchlist_id uuid not null references public.watchlists(id) on delete cascade,
  address      text not null check (address ~ '^[1-9A-HJ-NP-Za-km-z]{32,44}$'),
  note         text check (note is null or char_length(note) <= 280),
  created_at   timestamptz not null default now(),
  constraint watchlist_items_unique unique (watchlist_id, address)
);
create index watchlist_items_list_idx on public.watchlist_items (watchlist_id);

create table public.alerts (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name       text not null check (char_length(name) between 1 and 120),
  condition  jsonb not null,            -- validated in the application layer (zod) before insert
  channel    text not null default 'in_app' check (channel in ('in_app','telegram','discord','webhook')),
  enabled    boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index alerts_owner_idx on public.alerts (owner_id) where enabled;
create trigger alerts_updated_at before update on public.alerts
  for each row execute function public.set_updated_at();

create table public.reports (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references auth.users(id) on delete cascade default auth.uid(),
  kind       text not null check (kind in ('token_xray','investigation','pulse')),
  subject    text not null check (char_length(subject) <= 128),
  payload    jsonb not null,
  evidence   jsonb not null default '[]'::jsonb,  -- every finding must be traceable
  is_public  boolean not null default false,
  created_at timestamptz not null default now()
);
create index reports_owner_time_idx on public.reports (owner_id, created_at desc);

-- Raw API keys are NEVER stored. Only a SHA-256 hash and a short display prefix.
create table public.api_keys (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name         text not null check (char_length(name) between 1 and 80),
  key_prefix   text not null check (char_length(key_prefix) between 6 and 12),
  key_hash     text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  scopes       text[] not null default '{read}',
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at   timestamptz
);
create index api_keys_owner_idx on public.api_keys (owner_id);
