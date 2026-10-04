-- Read-only pre-migration checks for the 23503 import failure.
select column_default from information_schema.columns
where table_schema='public' and table_name='clients' and column_name='advisor_id';
select tgname, pg_get_triggerdef(oid) from pg_trigger
where tgrelid='public.clients'::regclass and not tgisinternal;
select conname, pg_get_constraintdef(oid) from pg_constraint
where conrelid='public.clients'::regclass and contype='f';
select auth.uid() as authenticated_user, exists(select 1 from public.profiles where id=auth.uid()) as has_profile;
select policyname, cmd, qual, with_check from pg_policies where schemaname='public' and tablename='clients';
