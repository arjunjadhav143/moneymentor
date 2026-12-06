-- Smart Daily Alerts & Notification Center.
-- Run after the existing schema and policies. This extends the existing
-- notifications table rather than creating a second alert store.

alter table public.notifications
  add column if not exists client_id uuid references public.clients(id) on delete cascade,
  add column if not exists task_id uuid references public.tasks(id) on delete cascade,
  add column if not exists title text,
  add column if not exists description text,
  add column if not exists category text not null default 'Important Notifications',
  add column if not exists priority text not null default 'Medium' check (priority in ('Critical','High','Medium','Low')),
  add column if not exists scheduled_at timestamptz,
  add column if not exists is_dismissed boolean not null default false,
  add column if not exists snoozed_until timestamptz,
  add column if not exists unique_key text;

-- Preserve old notifications: type/message stay supported by the application.
update public.notifications
set title = coalesce(title, type, 'Notification'),
    description = coalesce(description, message, '')
where title is null or description is null;

create unique index if not exists notifications_user_unique_key_idx
  on public.notifications (user_id, unique_key) where unique_key is not null;
create index if not exists notifications_user_inbox_idx
  on public.notifications (user_id, is_dismissed, read_at, scheduled_at desc);
create index if not exists notifications_task_idx on public.notifications (task_id) where task_id is not null;
create index if not exists notifications_client_idx on public.notifications (client_id) where client_id is not null;

-- Holidays are imported from a configured, current calendar source by the
-- scheduled generator. Keeping source and region makes dates auditable and
-- avoids hard-coding a year in browser code.
create table if not exists public.holiday_events (
  id uuid primary key default gen_random_uuid(),
  region text not null default 'IN-MH',
  event_date date not null,
  name text not null,
  event_type text not null default 'Holiday',
  greeting text,
  source text not null,
  source_event_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (region, event_date, name)
);
create index if not exists holiday_events_region_date_idx on public.holiday_events(region, event_date);
alter table public.holiday_events enable row level security;
drop policy if exists "holiday events readable" on public.holiday_events;
create policy "holiday events readable" on public.holiday_events for select to authenticated using (true);

-- Existing notification policy is user-scoped. Recreate it explicitly so new
-- alert fields retain the same authorization boundary.
drop policy if exists "own notifications" on public.notifications;
create policy "own notifications" on public.notifications for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
