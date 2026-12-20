-- Job queue for the GitHub Actions worker that transcribes and scores calls.
-- A call is waiting when status = 'uploaded' and it has a recording.
-- Admins re-score a call by setting status back to 'uploaded'.

alter table public.calls add column if not exists claimed_at timestamptz;
create index if not exists calls_queue_idx on public.calls (created_at) where status = 'uploaded';

-- Takes the oldest waiting call (or one stuck for 30+ minutes) and marks it as being worked on.
create or replace function public.claim_next_call() returns public.calls
language plpgsql security definer set search_path = public as $$
declare
  c public.calls;
begin
  select * into c from public.calls
   where recording_path is not null
     and (status = 'uploaded'
          or (status in ('transcribing', 'scoring') and claimed_at < now() - interval '30 minutes'))
   order by created_at
   limit 1
   for update skip locked;
  if not found then return null; end if;
  update public.calls set status = 'transcribing', claimed_at = now(), error = null
   where id = c.id returning * into c;
  return c;
end $$;

revoke execute on function public.claim_next_call() from public, anon, authenticated;
grant execute on function public.claim_next_call() to service_role;

-- How many calls are waiting (lets the worker exit fast when there is nothing to do).
create or replace function public.pending_call_count() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.calls
   where recording_path is not null
     and (status = 'uploaded'
          or (status in ('transcribing', 'scoring') and claimed_at < now() - interval '30 minutes'))
$$;
revoke execute on function public.pending_call_count() from public, anon, authenticated;
grant execute on function public.pending_call_count() to service_role;
