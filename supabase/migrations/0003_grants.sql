-- Newer Supabase projects no longer give table access to signed-in users by
-- default. Row level security (0001_init.sql) still decides which rows each
-- person sees; these grants only let the checks run. Anonymous visitors get nothing.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant execute on function public.auth_role(), public.auth_company(), public.is_founder(),
  public.is_company_admin(uuid) to authenticated, service_role;
