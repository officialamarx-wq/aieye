-- Security: TRUNCATE skips row level security, so signed-in users and anonymous
-- visitors must never have it (Supabase grants it on new tables by default).
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;
