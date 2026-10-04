-- Idempotency keys for the two additional demo sources.
alter table public.leads add column if not exists external_lead_id text;
alter table public.leads add column if not exists source_type text not null default 'manual';
alter table public.investments add column if not exists import_key text;
alter table public.investments add column if not exists source_type text not null default 'manual';
-- PostgREST's on_conflict parameter requires an actual UNIQUE constraint. A
-- partial unique index is not a valid conflict arbiter for this endpoint.
do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.leads'::regclass and conname = 'leads_external_lead_id_key') then
    drop index if exists public.leads_external_lead_id_key;
    alter table public.leads add constraint leads_external_lead_id_key unique (external_lead_id);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.investments'::regclass and conname = 'investments_import_key_key') then
    drop index if exists public.investments_import_key_key;
    alter table public.investments add constraint investments_import_key_key unique (import_key);
  end if;
end $$;
