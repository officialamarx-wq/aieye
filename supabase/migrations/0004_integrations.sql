-- Integrations: LeadSquared, Exotel and other call sources.
-- Settings (host, account id, codes) are readable by the company's admins.
-- API keys live in a separate table that no signed-in user can read: only the
-- worker (service role) reads them. Admins save keys through save_integration().

create table if not exists public.integrations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  provider text not null check (provider in ('leadsquared', 'exotel')),
  settings jsonb not null default '{}'::jsonb,
  enabled boolean not null default true,
  keys_saved boolean not null default false,
  last_synced_at timestamptz,
  sync_cursor timestamptz,
  last_status text,
  last_error text,
  imported_total int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, provider)
);

create table if not exists public.integration_secrets (
  integration_id uuid primary key references public.integrations (id) on delete cascade,
  secrets jsonb not null default '{}'::jsonb
);

alter table public.integrations enable row level security;
alter table public.integration_secrets enable row level security;

drop policy if exists integrations_founder_read on public.integrations;
create policy integrations_founder_read on public.integrations for select using (public.is_founder());
drop policy if exists integrations_admin_read on public.integrations;
create policy integrations_admin_read on public.integrations for select using (public.is_company_admin(company_id));

-- Nobody signed in may touch the secrets table directly.
revoke all on public.integration_secrets from anon, authenticated;
revoke all on public.integrations from anon;
revoke truncate, references, trigger on public.integrations from authenticated;
grant select on public.integrations to authenticated;
grant all on public.integrations, public.integration_secrets to service_role;

-- Imported calls remember where they came from, so each one is imported once.
alter table public.calls add column if not exists source text;
alter table public.calls add column if not exists external_id text;
create unique index if not exists calls_external_uq
  on public.calls (company_id, source, external_id) where external_id is not null;

-- Saves settings and (optionally) keys. Blank key fields keep the saved value.
create or replace function public.save_integration(
  p_company uuid, p_provider text, p_settings jsonb, p_secrets jsonb, p_enabled boolean default true
) returns public.integrations
language plpgsql security definer set search_path = public as $$
declare
  v public.integrations;
  clean jsonb := '{}'::jsonb;
  k text; val text;
begin
  if not (public.is_founder() or public.is_company_admin(p_company)) then
    raise exception 'Only this company''s admin can change integrations';
  end if;
  if p_provider not in ('leadsquared', 'exotel') then
    raise exception 'Unknown integration';
  end if;
  insert into public.integrations (company_id, provider, settings, enabled)
  values (p_company, p_provider, coalesce(p_settings, '{}'::jsonb), coalesce(p_enabled, true))
  on conflict (company_id, provider) do update
    set settings = excluded.settings, enabled = excluded.enabled, updated_at = now(),
        sync_cursor = case when integrations.settings->>'start_from' is distinct from excluded.settings->>'start_from'
                           then null else integrations.sync_cursor end,
        last_status = case when integrations.enabled is distinct from excluded.enabled
                           or integrations.settings is distinct from excluded.settings
                           then 'Saved. Checking on the next sync (within 5 minutes).' else integrations.last_status end
  returning * into v;

  for k, val in select key, value from jsonb_each_text(coalesce(p_secrets, '{}'::jsonb)) loop
    if val is not null and length(trim(val)) > 0 then
      clean := clean || jsonb_build_object(k, trim(val));
    end if;
  end loop;
  if clean <> '{}'::jsonb then
    insert into public.integration_secrets (integration_id, secrets) values (v.id, clean)
    on conflict (integration_id) do update set secrets = integration_secrets.secrets || excluded.secrets;
    update public.integrations
       set keys_saved = true, last_error = null,
           last_status = 'Keys saved. Checking on the next sync (within 5 minutes).'
     where id = v.id returning * into v;
  end if;
  return v;
end $$;

create or replace function public.remove_integration(p_company uuid, p_provider text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_founder() or public.is_company_admin(p_company)) then
    raise exception 'Only this company''s admin can change integrations';
  end if;
  delete from public.integrations where company_id = p_company and provider = p_provider;
end $$;

revoke execute on function public.save_integration(uuid, text, jsonb, jsonb, boolean) from public, anon;
revoke execute on function public.remove_integration(uuid, text) from public, anon;
grant execute on function public.save_integration(uuid, text, jsonb, jsonb, boolean) to authenticated;
grant execute on function public.remove_integration(uuid, text) to authenticated;
