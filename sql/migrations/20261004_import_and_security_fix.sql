-- Money Mentor production migration: run after the original schema/policies.
-- Diagnose the live project first with sql/diagnostics.sql. This migration does
-- not remove the clients.advisor_id foreign key.

alter table public.clients
  add column if not exists external_client_id text,
  add column if not exists source_type text not null default 'manual';
create unique index if not exists clients_external_client_id_key
  on public.clients (external_client_id) where external_client_id is not null;

-- The old clients_owner trigger changed an omitted advisor_id into auth.uid().
-- auth.uid() references auth.users, whereas the FK references public.profiles;
-- a user without a profile therefore caused PostgreSQL error 23503.
drop trigger if exists clients_owner on public.clients;

create table if not exists public.financial_profiles (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null unique references public.clients(id) on delete cascade,
  current_age integer check (current_age between 0 and 130), birth_year integer,
  birth_month integer check (birth_month between 1 and 12), gender text, address text,
  zip text, per_capita_income numeric(14,2), yearly_income numeric(14,2),
  total_debt numeric(14,2), credit_score integer check (credit_score between 0 and 1000),
  num_credit_cards integer check (num_credit_cards >= 0), source_type text not null default 'manual',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.client_cards (
  id uuid primary key default gen_random_uuid(), card_id text not null unique,
  client_id uuid not null references public.clients(id) on delete cascade,
  source_type text not null default 'manual', created_at timestamptz not null default now()
);
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(), transaction_id text not null unique,
  client_id uuid not null references public.clients(id) on delete cascade,
  card_id uuid references public.client_cards(id) on delete set null,
  transaction_date date, amount numeric(14,2), use_chip text, merchant_id text,
  merchant_city text, merchant_state text, zip text, source_type text not null default 'manual',
  created_at timestamptz not null default now()
);
create table if not exists public.import_jobs (
  id uuid primary key default gen_random_uuid(), filename text not null, source_type text not null,
  status text not null check (status in ('Running','Success','Failed','Cancelled')),
  total_rows integer not null default 0, successful_rows integer not null default 0,
  failed_rows integer not null default 0, created_by uuid references public.profiles(id),
  error_summary text, started_at timestamptz not null default now(), completed_at timestamptz
);
create index if not exists clients_advisor_id_idx on public.clients(advisor_id);
create index if not exists clients_status_idx on public.clients(status);
create index if not exists transactions_client_date_idx on public.transactions(client_id, transaction_date desc);
create index if not exists transactions_card_id_idx on public.transactions(card_id);
create index if not exists transactions_merchant_location_idx on public.transactions(merchant_state, merchant_city);

alter table public.financial_profiles enable row level security;
alter table public.client_cards enable row level security;
alter table public.transactions enable row level security;
alter table public.import_jobs enable row level security;

drop policy if exists "admin manages financial profiles" on public.financial_profiles;
drop policy if exists "advisor reads assigned financial profiles" on public.financial_profiles;
drop policy if exists "admin manages client cards" on public.client_cards;
drop policy if exists "advisor reads assigned cards" on public.client_cards;
drop policy if exists "admin manages transactions" on public.transactions;
drop policy if exists "advisor reads assigned transactions" on public.transactions;
drop policy if exists "admin manages import jobs" on public.import_jobs;
create policy "admin manages financial profiles" on public.financial_profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "advisor reads assigned financial profiles" on public.financial_profiles for select to authenticated
  using (exists (select 1 from public.clients c where c.id = client_id and c.advisor_id = auth.uid()));
create policy "admin manages client cards" on public.client_cards for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "advisor reads assigned cards" on public.client_cards for select to authenticated
  using (exists (select 1 from public.clients c where c.id = client_id and c.advisor_id = auth.uid()));
create policy "admin manages transactions" on public.transactions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "advisor reads assigned transactions" on public.transactions for select to authenticated
  using (exists (select 1 from public.clients c where c.id = client_id and c.advisor_id = auth.uid()));
create policy "admin manages import jobs" on public.import_jobs for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin audit inserts" on public.audit_logs;
create policy "admin audit inserts" on public.audit_logs for insert to authenticated
  with check (public.is_admin() and user_id = auth.uid());

-- Keep the FK. A profile is created automatically for new Auth users; existing
-- users need the one-time backfill in SUPABASE_SETUP.md before assigning them.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'User'), '@', 1)), 'STAFF')
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
