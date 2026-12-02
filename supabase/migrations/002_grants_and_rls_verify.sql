-- Ensure authenticated users have schema, table, and RPC privileges
-- while keeping anonymous (unauthenticated) direct table access denied.
-- Safe and idempotent to run in Supabase SQL Editor.

grant usage on schema public to anon, authenticated;

revoke all on public.profiles from anon;
revoke all on public.rewrites from anon;
revoke all on public.usage from anon;

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.rewrites to authenticated;
grant select, insert, update, delete on public.usage to authenticated;

grant execute on function public.increment_daily_usage(integer) to authenticated;
