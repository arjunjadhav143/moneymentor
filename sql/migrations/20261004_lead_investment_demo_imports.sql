-- Idempotency keys for the two additional demo sources.
alter table public.leads add column if not exists external_lead_id text;
alter table public.leads add column if not exists source_type text not null default 'manual';
alter table public.investments add column if not exists import_key text;
alter table public.investments add column if not exists source_type text not null default 'manual';
create unique index if not exists leads_external_lead_id_key on public.leads(external_lead_id) where external_lead_id is not null;
create unique index if not exists investments_import_key_key on public.investments(import_key) where import_key is not null;
