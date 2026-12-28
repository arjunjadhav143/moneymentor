-- Money Mentor Financial CRM preflight (READ ONLY)
-- Run this in the Supabase SQL editor before reviewing or applying the
-- accompanying migration. It does not create, alter, update, or delete data.

-- 1) Confirm the baseline CRM objects that this additive migration expects.
select
  expected.object_name,
  expected.object_type,
  case when found.object_name is null then 'MISSING' else 'PRESENT' end as status
from (
  values
    ('clients', 'BASE TABLE'),
    ('profiles', 'BASE TABLE'),
    ('investments', 'BASE TABLE'),
    ('leads', 'BASE TABLE'),
    ('tasks', 'BASE TABLE'),
    ('communications', 'BASE TABLE'),
    ('documents', 'BASE TABLE'),
    ('import_jobs', 'BASE TABLE'),
    ('audit_logs', 'BASE TABLE'),
    ('is_admin', 'FUNCTION')
) as expected(object_name, object_type)
left join (
  select table_name as object_name, table_type as object_type
  from information_schema.tables
  where table_schema = 'public'
  union all
  select routine_name, 'FUNCTION'
  from information_schema.routines
  where routine_schema = 'public'
) as found using (object_name, object_type)
order by expected.object_type, expected.object_name;

-- 2) Inspect current client and investment columns before adding new fields.
select table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in ('clients', 'investments', 'documents', 'import_jobs', 'profiles')
order by table_name, ordinal_position;

-- 3) Inventory current RLS policies. Review this output; do not weaken a
-- policy merely to make a migration succeed.
select schemaname, tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, policyname;

-- 4) Aggregate data health only: this intentionally does not display client PII.
select
  (select count(*) from public.clients) as clients,
  (select count(*) from public.investments) as investments,
  (select count(*) from public.documents) as documents,
  (select count(*) from public.import_jobs) as import_jobs,
  (select count(*) from public.profiles) as profiles;

select role::text as current_role, count(*) as profile_count
from public.profiles
group by role
order by role;

-- 5) Role blocker: the planned role migration needs a verified UUID-to-role
-- mapping. Do not infer identities from display names, emails, or usernames.
select
  count(*) filter (where role::text not in ('ADMIN', 'SUPER_ADMIN')) as profiles_needing_explicit_role_decision,
  count(*) filter (where role::text = 'ADMIN') as current_admins,
  count(*) filter (where role::text = 'SUPER_ADMIN') as current_super_admins
from public.profiles;

-- 5b) A normalized PAN uniqueness index is planned. This must return zero rows
-- before applying it; resolve only through an audited manual client review.
select upper(btrim(pan)) as normalized_pan, count(*) as client_count
from public.clients
where pan is not null and btrim(pan) <> ''
group by upper(btrim(pan))
having count(*) > 1
order by client_count desc, normalized_pan;

-- 6) Check existing relationships and constraints that could affect imports.
select conrelid::regclass::text as table_name, conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where connamespace = 'public'::regnamespace
  and conrelid in ('public.clients'::regclass, 'public.investments'::regclass, 'public.documents'::regclass)
order by table_name, conname;
