-- Teach the AI: founders can write rules for ALL companies (company_id is null)
-- or for one company; company admins can write rules for their own company.
-- Rules may be written in Hindi, Hinglish or English.
alter table public.learned_rules alter column company_id drop not null;
create index if not exists learned_rules_company_idx on public.learned_rules (company_id, active);
-- Existing policies already fit: founders see and edit every rule (including global
-- ones); admins only rules of their own company, so they never see global rules.
