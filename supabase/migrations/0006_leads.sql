-- Free-audit bookings from the public website. Anyone may send one;
-- only founders can read them.
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  company text not null check (length(company) between 1 and 200),
  name text check (length(name) <= 200),
  phone text check (length(phone) <= 40),
  email text check (length(email) <= 200),
  crm text check (length(crm) <= 60),
  preferred_date date,
  plan text check (length(plan) <= 40),
  team_size int check (team_size between 1 and 100000),
  message text check (length(message) <= 2000),
  status text not null default 'new',
  created_at timestamptz not null default now(),
  constraint contact_required check (coalesce(phone, '') <> '' or coalesce(email, '') <> '')
);
alter table public.leads enable row level security;
create policy leads_public_insert on public.leads for insert to anon, authenticated
  with check (status = 'new');
create policy leads_founder on public.leads for all to authenticated
  using (public.is_founder()) with check (public.is_founder());
grant insert on public.leads to anon, authenticated;
grant select, update, delete on public.leads to authenticated;
grant all on public.leads to service_role;
revoke truncate, references, trigger on public.leads from anon, authenticated;
