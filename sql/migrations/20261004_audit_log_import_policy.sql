-- Import jobs are ADMIN-only, so allow only an ADMIN to create their audit row.
-- Existing audit-log read access remains ADMIN-only under policies.sql.
alter table public.audit_logs enable row level security;
drop policy if exists "admin audit inserts" on public.audit_logs;
create policy "admin audit inserts" on public.audit_logs
  for insert to authenticated
  with check (public.is_admin() and user_id = auth.uid());
