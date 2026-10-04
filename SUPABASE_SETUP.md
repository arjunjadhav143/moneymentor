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

The migration removes only the faulty `clients_owner` trigger. It retains `clients_advisor_id_fkey`, and imported demo clients deliberately have `advisor_id = NULL`.
