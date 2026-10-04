# Money Mentor CRM

A vanilla JavaScript, Supabase-backed CRM for financial advisory teams. It provides authenticated client, lead, investment, task and communication CRUD screens; a live dashboard; role-based database access; private document storage scaffolding; and deploy-safe integration endpoints.

## Start here

1. Create a Supabase project and enable Email/Password sign-in.
2. For a new project, run [schema.sql](sql/schema.sql), then [policies.sql](sql/policies.sql), then [20261004_import_and_security_fix.sql](sql/migrations/20261004_import_and_security_fix.sql). For an existing project, start with [diagnostics.sql](sql/diagnostics.sql) and run the migration only.
3. Backfill a `profiles` row for every existing Auth user and set one trusted user to `ADMIN`; see [SUPABASE_SETUP.md](SUPABASE_SETUP.md). New Auth users receive a `STAFF` profile automatically.
4. Create `js/runtime-config.js` locally (it is intentionally not committed) which sets `window.MONEY_MENTOR_CONFIG={supabaseUrl:'…',supabaseAnonKey:'…'}`, and load it before `js/app.js`/`js/login.js`; or inject that object through your deployment template.
5. Configure the values in [.env.example](.env.example) in Netlify for server-side integrations. Never put service-role, email, WhatsApp or Meta credentials in browser code.

## Deploy

Push this directory to GitHub and import it into Netlify. Publish directory is the repository root; server endpoints live in `netlify/functions`. Set `EMAIL_API_KEY`, WhatsApp credentials, and Meta verification token only in Netlify environment variables.

## Import and demo data

Only an `ADMIN` may import the included `Customer_financial_profiles.csv`. The browser validates required columns, previews unique entities and transaction totals, then imports in batches. It creates clearly labeled `Demo Client <external id>` records with `source_type = 'demo'`, no `advisor_id`, and uses unique external-client, card, and transaction identifiers to make re-imports idempotent. The client FK stays enabled: the former `clients_owner` trigger was the root cause of error `23503`, because it wrote `auth.uid()` even when no matching profile existed.

## Security model

RLS restricts advisors to their owned records and allows admins full access. The importer is admin-only, while advisors receive their own UUID explicitly for manual records. Documents belong in the private `client-documents` bucket, with access derived from their client assignment. Review policies with your compliance team before production use.

## Integration status

`send-email` deliberately returns an explicit configuration/adapter error until a provider is configured. `meta-webhook` only verifies Meta challenge requests and acknowledges signed webhook delivery; production lead processing must be added after Meta credentials and signature validation are configured. This avoids claiming external messages were sent when they were not.

## Quality checklist

- Test sign-in, reset-password and sign-out.
- Test CRUD and RLS using an admin and an advisor account.
- Test private document upload/download using signed URLs.
- Validate all production environment variables and integration webhook signatures.
