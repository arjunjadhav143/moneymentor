-- Google Calendar OAuth connections and task/event linkage.
-- Tokens are never exposed through RLS; only server-side Netlify functions
-- using the service-role key read or write them.

create table if not exists public.google_calendar_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  calendar_id text not null default 'primary',
  google_email text,
  access_token text,
  refresh_token text,
  token_expires_at timestamptz,
  oauth_state text unique,
  connected_at timestamptz,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.google_calendar_connections enable row level security;
-- Deliberately no authenticated-table policy: browser clients must never read tokens.

alter table public.tasks
  add column if not exists google_calendar_event_id text,
  add column if not exists google_calendar_synced_at timestamptz;
create unique index if not exists tasks_google_calendar_event_id_key
  on public.tasks (google_calendar_event_id) where google_calendar_event_id is not null;
