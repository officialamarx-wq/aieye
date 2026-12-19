-- AI EYE: core schema, access rules and storage policies.
-- Run once in Supabase: Dashboard > SQL Editor > New query > paste > Run.

-- ---------- Types ----------
create type public.app_role as enum ('founder', 'admin', 'executive');
create type public.call_status as enum ('uploaded', 'transcribing', 'scoring', 'done', 'failed');
create type public.dispute_status as enum ('open', 'accepted', 'rejected');

-- ---------- Tables ----------
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan text not null default 'trial',
  lsq_host text,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text,
  role public.app_role not null,
  company_id uuid references public.companies (id) on delete cascade,
  lsq_user_id text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint company_required check (role = 'founder' or company_id is not null)
);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  full_name text,
  role public.app_role not null,
  company_id uuid references public.companies (id) on delete cascade,
  invited_by uuid references auth.users (id) on delete set null,
  claimed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint invite_company_required check (role = 'founder' or company_id is not null)
);

create table public.scorecard_parameters (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  name text not null,
  description text not null default '',
  max_score int not null default 10 check (max_score between 1 and 100),
  position int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.calls (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  executive_id uuid references public.profiles (id) on delete set null,
  customer_name text,
  lead_ref text,
  recording_path text,
  duration_seconds int,
  status public.call_status not null default 'uploaded',
  error text,
  transcript text,
  summary text,
  outcome text,
  overall_score numeric(5,1),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  scored_at timestamptz
);
create index calls_company_idx on public.calls (company_id, created_at desc);
create index calls_exec_idx on public.calls (executive_id, created_at desc);

create table public.call_scores (
  id uuid primary key default gen_random_uuid(),
  call_id uuid not null references public.calls (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  parameter_id uuid references public.scorecard_parameters (id) on delete set null,
  parameter_name text not null,
  score numeric(5,1) not null,
  max_score int not null,
  original_score numeric(5,1),
  evidence text,
  comment text,
  position int not null default 0
);
create index call_scores_call_idx on public.call_scores (call_id);

create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  call_id uuid not null references public.calls (id) on delete cascade,
  call_score_id uuid not null references public.call_scores (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  executive_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (length(reason) between 5 and 2000),
  status public.dispute_status not null default 'open',
  admin_note text,
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index one_open_dispute_per_score on public.disputes (call_score_id) where status = 'open';

create table public.learned_rules (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  parameter_id uuid references public.scorecard_parameters (id) on delete set null,
  rule text not null,
  dispute_id uuid references public.disputes (id) on delete set null,
  active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- Helper functions (bypass RLS safely, read only the caller's row) ----------
create or replace function public.auth_role() returns public.app_role
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active
$$;

create or replace function public.auth_company() returns uuid
language sql stable security definer set search_path = public as $$
  select company_id from public.profiles where id = auth.uid() and active
$$;

create or replace function public.is_founder() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'founder' from public.profiles where id = auth.uid() and active), false)
$$;

create or replace function public.is_company_admin(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' and company_id = cid from public.profiles where id = auth.uid() and active), false)
$$;

-- Called by the app after every sign-in: turns a pending invite into a profile.
create or replace function public.claim_invite() returns public.profiles
language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_inv public.invites;
  v_prof public.profiles;
begin
  if auth.uid() is null then return null; end if;
  select * into v_prof from public.profiles where id = auth.uid();
  if found then return v_prof; end if;
  select * into v_inv from public.invites where email = v_email and claimed_at is null;
  if not found then return null; end if;
  insert into public.profiles (id, email, full_name, role, company_id)
  values (auth.uid(), v_email,
          coalesce(v_inv.full_name, auth.jwt() -> 'user_metadata' ->> 'full_name'),
          v_inv.role, v_inv.company_id)
  returning * into v_prof;
  update public.invites set claimed_at = now() where id = v_inv.id;
  return v_prof;
end $$;

-- Admin or founder accepts or rejects a dispute. Accepting can change the score
-- and save a rule that the AI reads on every future audit for that company.
create or replace function public.resolve_dispute(
  p_dispute uuid, p_accept boolean, p_new_score numeric, p_note text, p_rule text
) returns void
language plpgsql security definer set search_path = public as $$
declare
  d public.disputes;
  s public.call_scores;
begin
  select * into d from public.disputes where id = p_dispute for update;
  if not found then raise exception 'Dispute not found'; end if;
  if not (public.is_founder() or public.is_company_admin(d.company_id)) then
    raise exception 'Not allowed';
  end if;
  if d.status <> 'open' then raise exception 'Dispute already resolved'; end if;

  update public.disputes
     set status = case when p_accept then 'accepted'::public.dispute_status else 'rejected'::public.dispute_status end,
         admin_note = p_note, resolved_by = auth.uid(), resolved_at = now()
   where id = p_dispute;

  if p_accept then
    select * into s from public.call_scores where id = d.call_score_id;
    if p_new_score is not null then
      if p_new_score < 0 or p_new_score > s.max_score then raise exception 'Score out of range'; end if;
      update public.call_scores
         set original_score = coalesce(original_score, score), score = p_new_score
       where id = s.id;
      update public.calls c
         set overall_score = (select round(100.0 * sum(score) / nullif(sum(max_score), 0), 1)
                                from public.call_scores where call_id = c.id)
       where c.id = d.call_id;
    end if;
    if coalesce(trim(p_rule), '') <> '' then
      insert into public.learned_rules (company_id, parameter_id, rule, dispute_id, created_by)
      values (d.company_id, s.parameter_id, trim(p_rule), d.id, auth.uid());
    end if;
  end if;
end $$;

-- Every new company starts with a standard sales scorecard it can edit.
create or replace function public.seed_scorecard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.scorecard_parameters (company_id, name, description, max_score, position) values
    (new.id, 'Opening and rapport', 'Greets warmly, introduces self and company, states the reason for the call, builds rapport early.', 10, 1),
    (new.id, 'Need discovery', 'Asks open questions to understand the customer''s situation, goals, budget and timeline before pitching.', 15, 2),
    (new.id, 'Product pitch', 'Links product benefits to the needs the customer shared. Clear, accurate, no overpromising.', 15, 3),
    (new.id, 'Objection handling', 'Acknowledges concerns, asks why, answers with facts or proof, checks the concern is resolved.', 15, 4),
    (new.id, 'Pricing and value', 'Explains price with confidence and ties it to value. No unapproved discounts.', 10, 5),
    (new.id, 'Closing and next step', 'Asks for the sale or a firm next step with a date and time. Confirms what happens next.', 20, 6),
    (new.id, 'Tone and compliance', 'Polite, professional, no false claims, no pressure tactics, follows required disclosures.', 15, 7);
  return new;
end $$;
create trigger companies_seed_scorecard after insert on public.companies
  for each row execute function public.seed_scorecard();

-- Admins may not turn anyone into a founder or move people between companies.
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_founder() or auth.uid() is null then return new; end if;
  if new.role <> old.role or new.company_id is distinct from old.company_id
     or new.id <> old.id or new.email <> old.email then
    raise exception 'Only a founder can change role, company or email';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ---------- Row level security ----------
alter table public.companies enable row level security;
alter table public.profiles enable row level security;
alter table public.invites enable row level security;
alter table public.scorecard_parameters enable row level security;
alter table public.calls enable row level security;
alter table public.call_scores enable row level security;
alter table public.disputes enable row level security;
alter table public.learned_rules enable row level security;

-- companies
create policy companies_founder on public.companies for all
  using (public.is_founder()) with check (public.is_founder());
create policy companies_member_read on public.companies for select
  using (id = public.auth_company());
create policy companies_admin_update on public.companies for update
  using (public.is_company_admin(id)) with check (public.is_company_admin(id));

-- profiles
create policy profiles_self_read on public.profiles for select using (id = auth.uid());
create policy profiles_founder on public.profiles for all
  using (public.is_founder()) with check (public.is_founder());
create policy profiles_admin_read on public.profiles for select
  using (public.is_company_admin(company_id));
create policy profiles_admin_update on public.profiles for update
  using (public.is_company_admin(company_id) and role <> 'founder')
  with check (public.is_company_admin(company_id) and role <> 'founder');

-- invites
create policy invites_founder on public.invites for all
  using (public.is_founder()) with check (public.is_founder());
create policy invites_admin on public.invites for all
  using (public.is_company_admin(company_id))
  with check (public.is_company_admin(company_id) and role in ('admin', 'executive'));

-- scorecard
create policy params_founder on public.scorecard_parameters for all
  using (public.is_founder()) with check (public.is_founder());
create policy params_member_read on public.scorecard_parameters for select
  using (company_id = public.auth_company());
create policy params_admin_write on public.scorecard_parameters for all
  using (public.is_company_admin(company_id)) with check (public.is_company_admin(company_id));

-- calls
create policy calls_founder on public.calls for all
  using (public.is_founder()) with check (public.is_founder());
create policy calls_admin on public.calls for all
  using (public.is_company_admin(company_id))
  with check (
    public.is_company_admin(company_id)
    and (executive_id is null or exists (
      select 1 from public.profiles p where p.id = executive_id and p.company_id = calls.company_id))
  );
create policy calls_exec_read on public.calls for select
  using (executive_id = auth.uid() and public.auth_role() = 'executive');

-- call scores (written by the server's scoring job, which bypasses RLS)
create policy scores_founder on public.call_scores for all
  using (public.is_founder()) with check (public.is_founder());
create policy scores_admin_read on public.call_scores for select
  using (public.is_company_admin(company_id));
create policy scores_exec_read on public.call_scores for select
  using (exists (select 1 from public.calls c
                 where c.id = call_id and c.executive_id = auth.uid())
         and public.auth_role() = 'executive');

-- disputes
create policy disputes_founder on public.disputes for all
  using (public.is_founder()) with check (public.is_founder());
create policy disputes_admin_read on public.disputes for select
  using (public.is_company_admin(company_id));
create policy disputes_exec_read on public.disputes for select
  using (executive_id = auth.uid());
create policy disputes_exec_insert on public.disputes for insert
  with check (
    executive_id = auth.uid() and status = 'open'
    and public.auth_role() = 'executive'
    and exists (select 1 from public.call_scores s join public.calls c on c.id = s.call_id
                where s.id = call_score_id and c.id = call_id
                  and c.executive_id = auth.uid() and c.company_id = disputes.company_id)
  );

-- learned rules
create policy rules_founder on public.learned_rules for all
  using (public.is_founder()) with check (public.is_founder());
create policy rules_admin on public.learned_rules for all
  using (public.is_company_admin(company_id)) with check (public.is_company_admin(company_id));

-- Lock down function execution to signed-in users.
revoke execute on function public.claim_invite() from public, anon;
revoke execute on function public.resolve_dispute(uuid, boolean, numeric, text, text) from public, anon;
grant execute on function public.claim_invite() to authenticated;
grant execute on function public.resolve_dispute(uuid, boolean, numeric, text, text) to authenticated;

-- ---------- Recording storage ----------
insert into storage.buckets (id, name, public)
values ('recordings', 'recordings', false)
on conflict (id) do nothing;

-- Files live at <company_id>/<call_id>/<file name>.
create policy recordings_read on storage.objects for select to authenticated
  using (
    bucket_id = 'recordings' and (
      public.is_founder()
      or (public.auth_role() = 'admin' and (storage.foldername(name))[1] = public.auth_company()::text)
      or exists (select 1 from public.calls c
                 where c.recording_path = storage.objects.name and c.executive_id = auth.uid())
    )
  );
create policy recordings_upload on storage.objects for insert to authenticated
  with check (
    bucket_id = 'recordings' and (
      public.is_founder()
      or (public.auth_role() = 'admin' and (storage.foldername(name))[1] = public.auth_company()::text)
    )
  );
create policy recordings_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'recordings' and (
      public.is_founder()
      or (public.auth_role() = 'admin' and (storage.foldername(name))[1] = public.auth_company()::text)
    )
  );
