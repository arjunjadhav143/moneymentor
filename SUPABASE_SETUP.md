# Supabase setup

1. For an existing Money Mentor schema, run `sql/diagnostics.sql`, then `sql/migrations/20261004_import_and_security_fix.sql`. For the marketplace schema supplied by the owner, run only `sql/migrations/20261004_crm_bootstrap_from_marketplace.sql`; it creates the missing CRM tables without changing marketplace data. Do not run both migrations.
2. Backfill profiles for existing Auth users before assigning records:

```sql
insert into public.profiles (id, full_name, role)
select id, coalesce(raw_user_meta_data ->> 'full_name', split_part(coalesce(email, 'User'), '@', 1)), 'STAFF'::public.app_role
from auth.users on conflict (id) do nothing;
```

3. Promote exactly the approved user(s) to `ADMIN` with `update public.profiles set role='ADMIN' where id='…';`.
4. Enable Email/Password Auth and configure site/redirect URLs for the Netlify domain. Keep the `client-documents` bucket private.

## Financial CRM upgrade — Phase 2 draft

Do not run the financial CRM schema draft yet. First run the read-only
[`20261228_financial_crm_preflight.sql`](sql/diagnostics/20261228_financial_crm_preflight.sql)
in the live Supabase SQL editor and retain its results for review. The draft
[`20261228_financial_crm_schema_draft.sql`](sql/migrations/20261228_financial_crm_schema_draft.sql)
is additive and deliberately enables RLS without creating browser policies for
the new financial tables. That fail-closed state is temporary; the approved
role/security phase must add policies before the UI uses those tables.

Role conversion is intentionally separate. The checked-in schema has
`ADMIN`, `ADVISOR`, and `STAFF`, while the target CRM requires `SUPER_ADMIN`
and `ADMIN`. Do not assign elevated roles based on a display name or username;
use verified `auth.users.id` values and preserve at least one Super Admin.

The migration removes only the faulty `clients_owner` trigger. It retains `clients_advisor_id_fkey`, and imported demo clients deliberately have `advisor_id = NULL`.
