-- DRAFT ONLY — DO NOT APPLY UNTIL REVIEWED AGAINST LIVE PREFLIGHT RESULTS.
--
-- Money Mentor Financial CRM: additive normalized data model.
-- Preconditions:
--   1. Run sql/diagnostics/20261228_financial_crm_preflight.sql on production.
--   2. Review table/column differences and existing RLS policies.
--   3. Back up production before applying any schema migration.
--
-- This migration intentionally does NOT change existing roles, profile data,
-- auth users, existing RLS policies, or existing financial records. The role
-- model requires a separate approved migration with verified auth UUIDs.

begin;

-- Central client record: one-to-one identity/contact fields only. Repeating
-- bank, nominee, address, investment, insurance, tax, and document data live
-- in related tables below.
alter table public.clients
  add column if not exists company text,
  add column if not exists client_ucc text,
  add column if not exists joined_date date,
  add column if not exists phone_res text,
  add column if not exists occupation text,
  add column if not exists mode_of_holding text,
  add column if not exists guardian_dob date,
  add column if not exists import_source text,
  add column if not exists last_imported_at timestamptz;

-- Existing PAN is retained. The unique partial indexes preserve NULLs and
-- prevent duplicate verified identifiers without treating blank strings as IDs.
create unique index if not exists clients_client_ucc_unique_idx
  on public.clients (client_ucc)
  where client_ucc is not null and btrim(client_ucc) <> '';
create unique index if not exists clients_pan_normalized_unique_idx
  on public.clients (upper(btrim(pan)))
  where pan is not null and btrim(pan) <> '';
create index if not exists clients_company_idx on public.clients (company);
create index if not exists clients_joined_date_idx on public.clients (joined_date desc);

create table if not exists public.client_addresses (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  address_line text not null,
  city text,
  pin_code text,
  address_type text not null default 'RESIDENTIAL'
    check (address_type in ('RESIDENTIAL', 'OFFICE', 'OTHER')),
  is_primary boolean not null default true,
  source_import_record_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists client_addresses_one_primary_idx
  on public.client_addresses (client_id)
  where is_primary;
create index if not exists client_addresses_client_idx on public.client_addresses (client_id);

create table if not exists public.client_bank_accounts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  account_number text not null,
  bank_name text,
  branch_name text,
  bank_address text,
  account_type text,
  ifsc_code text,
  is_primary boolean not null default true,
  source_import_record_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_bank_accounts_ifsc_format
    check (ifsc_code is null or upper(btrim(ifsc_code)) ~ '^[A-Z]{4}0[A-Z0-9]{6}$')
);
create unique index if not exists client_bank_accounts_unique_idx
  on public.client_bank_accounts (client_id, account_number);
create unique index if not exists client_bank_accounts_one_primary_idx
  on public.client_bank_accounts (client_id)
  where is_primary;

create table if not exists public.client_nominees (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  full_name text not null,
  relationship_to_investor text,
  allocation_percent numeric(5,2),
  source_import_record_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_nominees_allocation_range
    check (allocation_percent is null or allocation_percent between 0 and 100)
);
create index if not exists client_nominees_client_idx on public.client_nominees (client_id);

-- This deliberately does not repurpose public.investments. Existing generic
-- records remain valid; imported folio holdings are traceable financial rows.
create table if not exists public.client_investments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete restrict,
  company text,
  client_ucc text,
  folio_number text,
  folio_status text,
  amc text,
  scheme text,
  scheme_option text,
  balance_units numeric(22,6),
  current_value numeric(18,2),
  equity_value numeric(18,2),
  debt_value numeric(18,2),
  hybrid_value numeric(18,2),
  total_value numeric(18,2),
  source_import_record_id uuid,
  import_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_investments_values_nonnegative check (
    coalesce(balance_units, 0) >= 0 and coalesce(current_value, 0) >= 0
    and coalesce(equity_value, 0) >= 0 and coalesce(debt_value, 0) >= 0
    and coalesce(hybrid_value, 0) >= 0 and coalesce(total_value, 0) >= 0
  )
);
create unique index if not exists client_investments_import_key_unique_idx
  on public.client_investments (import_key)
  where import_key is not null;
create index if not exists client_investments_client_idx on public.client_investments (client_id);
create index if not exists client_investments_lookup_idx
  on public.client_investments (amc, folio_status, company);

create table if not exists public.client_insurance (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete restrict,
  insurance_company text not null,
  policy_number text not null,
  policy_type text,
  sum_assured numeric(18,2),
  premium_amount numeric(18,2),
  premium_frequency text,
  start_date date,
  maturity_date date,
  renewal_date date,
  policy_status text not null default 'ACTIVE',
  nominee_id uuid references public.client_nominees(id) on delete set null,
  source_import_record_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_insurance_amounts_nonnegative check (
    coalesce(sum_assured, 0) >= 0 and coalesce(premium_amount, 0) >= 0
  )
);
create unique index if not exists client_insurance_policy_unique_idx
  on public.client_insurance (insurance_company, policy_number);
create index if not exists client_insurance_client_renewal_idx
  on public.client_insurance (client_id, renewal_date);

create table if not exists public.client_income_tax (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete restrict,
  financial_year text not null,
  assessment_year text,
  pan_snapshot text,
  itr_filing_status text,
  filing_date date,
  tax_regime text,
  taxable_income numeric(18,2),
  tax_paid numeric(18,2),
  refund_status text,
  refund_amount numeric(18,2),
  source_import_record_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_income_tax_amounts_nonnegative check (
    coalesce(taxable_income, 0) >= 0 and coalesce(tax_paid, 0) >= 0
    and coalesce(refund_amount, 0) >= 0
  )
);
create unique index if not exists client_income_tax_year_unique_idx
  on public.client_income_tax (client_id, financial_year);
create index if not exists client_income_tax_filing_idx
  on public.client_income_tax (itr_filing_status, filing_date);

-- Adapt the existing documents table rather than creating a duplicate document
-- store. Client association and private Storage path remain intact.
alter table public.documents
  add column if not exists category text not null default 'OTHER',
  add column if not exists status text not null default 'ACTIVE',
  add column if not exists replaces_document_id uuid references public.documents(id) on delete set null,
  add column if not exists archived_at timestamptz,
  add column if not exists archived_by uuid references public.profiles(id) on delete set null,
  add column if not exists source_import_job_id uuid;
create index if not exists documents_client_category_idx
  on public.documents (client_id, category, created_at desc);

-- Upgrade the existing import job audit record for multi-file batches. No file
-- bytes are stored in Postgres; source_storage_path points to private Storage.
alter table public.import_jobs
  add column if not exists batch_id uuid,
  add column if not exists original_filename text,
  add column if not exists source_storage_path text,
  add column if not exists source_mime_type text,
  add column if not exists source_size_bytes bigint,
  add column if not exists source_checksum text,
  add column if not exists worksheet_name text,
  add column if not exists mapping jsonb not null default '{}'::jsonb,
  add column if not exists validation_summary jsonb not null default '{}'::jsonb,
  add column if not exists confirmed_at timestamptz,
  add column if not exists retry_of_job_id uuid references public.import_jobs(id) on delete set null;
create index if not exists import_jobs_batch_idx on public.import_jobs (batch_id, started_at desc);
create unique index if not exists import_jobs_checksum_unique_idx
  on public.import_jobs (source_checksum)
  where source_checksum is not null;

create table if not exists public.import_records (
  id uuid primary key default gen_random_uuid(),
  import_job_id uuid not null references public.import_jobs(id) on delete cascade,
  source_row_number integer not null check (source_row_number > 0),
  source_table_name text,
  raw_data jsonb not null,
  normalized_data jsonb,
  validation_errors jsonb not null default '[]'::jsonb,
  validation_warnings jsonb not null default '[]'::jsonb,
  match_status text not null default 'PENDING'
    check (match_status in ('PENDING', 'NEW_CLIENT', 'MATCHED_CLIENT', 'AMBIGUOUS', 'INVALID', 'DUPLICATE', 'IMPORTED', 'FAILED')),
  matched_client_id uuid references public.clients(id) on delete set null,
  imported_entity_type text,
  imported_entity_id uuid,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (import_job_id, source_row_number, source_table_name)
);
create index if not exists import_records_job_status_idx
  on public.import_records (import_job_id, match_status);
create index if not exists import_records_matched_client_idx
  on public.import_records (matched_client_id);

-- Add traceability after import_records exists. Foreign keys use SET NULL so
-- retaining the business record never depends on retaining raw staging rows.
alter table public.client_addresses
  add constraint client_addresses_source_import_record_fkey
  foreign key (source_import_record_id) references public.import_records(id) on delete set null;
alter table public.client_bank_accounts
  add constraint client_bank_accounts_source_import_record_fkey
  foreign key (source_import_record_id) references public.import_records(id) on delete set null;
alter table public.client_nominees
  add constraint client_nominees_source_import_record_fkey
  foreign key (source_import_record_id) references public.import_records(id) on delete set null;
alter table public.client_investments
  add constraint client_investments_source_import_record_fkey
  foreign key (source_import_record_id) references public.import_records(id) on delete set null;
alter table public.client_insurance
  add constraint client_insurance_source_import_record_fkey
  foreign key (source_import_record_id) references public.import_records(id) on delete set null;
alter table public.client_income_tax
  add constraint client_income_tax_source_import_record_fkey
  foreign key (source_import_record_id) references public.import_records(id) on delete set null;
alter table public.documents
  add constraint documents_source_import_job_fkey
  foreign key (source_import_job_id) references public.import_jobs(id) on delete set null;

-- This stage creates no RLS policies automatically. New tables are therefore
-- inaccessible to browser roles once RLS is enabled below, until the separate
-- security/role migration has been approved. This is intentional fail-closed
-- behavior; it prevents accidental financial-data exposure.
alter table public.client_addresses enable row level security;
alter table public.client_bank_accounts enable row level security;
alter table public.client_nominees enable row level security;
alter table public.client_investments enable row level security;
alter table public.client_insurance enable row level security;
alter table public.client_income_tax enable row level security;
alter table public.import_records enable row level security;

commit;
