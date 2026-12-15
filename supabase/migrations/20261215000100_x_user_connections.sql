-- X OAuth credentials are encrypted by the application before reaching this table.
-- No client-side Supabase access is granted; service-role access is server-only.
create table if not exists public.x_user_connections (
  session_id uuid primary key,
  x_user_id text not null,
  username text not null,
  display_name text not null,
  access_token text not null,
  refresh_token text,
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.x_user_connections enable row level security;
revoke all on public.x_user_connections from anon, authenticated;\ngrant all on public.x_user_connections to service_role;
create index if not exists x_user_connections_x_user_id_idx on public.x_user_connections (x_user_id);
