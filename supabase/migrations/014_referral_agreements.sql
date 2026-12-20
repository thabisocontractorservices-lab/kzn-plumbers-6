-- Additive. Run as migration owner after 013, before releasing the new app.
-- Installing or re-running this migration never enrols an existing lead.
begin;
create table if not exists public.referral_program (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  operator_name text not null default '',
  basis text not null default 'invoice' check (basis in ('invoice','labour')),
  changed_at timestamptz not null default now(),
  changed_by uuid,
  check (not enabled or (length(trim(operator_name)) between 4 and 180 and changed_by is not null))
);
insert into public.referral_program(singleton) values(true) on conflict do nothing;
create table if not exists public.referral_rates (
  plumber_id uuid primary key references public.plumbers(id) on delete cascade,
  rate_bps integer not null check (rate_bps between 0 and 10000),
  changed_at timestamptz not null default now(),
  changed_by uuid not null
);
-- The business and version at request creation survive a pause or later edits.
alter table public.leads add column if not exists referral_policy jsonb;
alter table public.lead_assignments add column if not exists referral_offer jsonb;

create table if not exists public.referral_acceptances (
  assignment_id uuid primary key,
  lead_id uuid not null,
  lead_ref text not null,
  plumber_id uuid not null,
  business text not null,
  signed_by uuid not null,
  representative text not null check (char_length(trim(representative)) between 2 and 100),
  accepted_at timestamptz not null default now(),
  offer jsonb not null,
  agreement text not null check (char_length(agreement) between 100 and 12000)
);
create index if not exists referral_by_plumber on public.referral_acceptances(plumber_id,accepted_at desc);
create index if not exists referral_by_job on public.referral_acceptances(lead_id);
create index if not exists referral_latest on public.referral_acceptances(accepted_at desc);
alter table public.referral_program enable row level security;
alter table public.referral_rates enable row level security;
alter table public.referral_acceptances enable row level security;
revoke all on public.referral_program, public.referral_rates, public.referral_acceptances from public,anon,authenticated,service_role;
grant select, update on public.referral_program to service_role;
grant select, insert, update on public.referral_rates to service_role;
grant select on public.referral_acceptances to service_role;

create or replace function public.kzn_stamp_policy() returns trigger
language plpgsql set search_path='' as $$
begin
  if tg_op='UPDATE' then
    if new.referral_policy is distinct from old.referral_policy then raise exception 'Existing policy cannot change'; end if;
  else
    select case when p.enabled then jsonb_build_object('version','3A.1','operator',p.operator_name,'basis',p.basis) end
    into new.referral_policy from public.referral_program p where p.singleton;
    if not found then raise exception 'Missing referral settings'; end if;
  end if;
  return new;
end $$;
drop trigger if exists kzn_stamp_policy on public.leads;
create trigger kzn_stamp_policy before insert or update of referral_policy on public.leads
for each row execute function public.kzn_stamp_policy();

create or replace function public.kzn_guard_offer() returns trigger
language plpgsql set search_path='' as $$
declare policy_snapshot jsonb;
begin
  if tg_op='INSERT' then
    select l.referral_policy into policy_snapshot from public.leads l where l.id=new.lead_id;
    new.referral_offer := policy_snapshot || jsonb_build_object('bps',coalesce(
      (select r.rate_bps from public.referral_rates r where r.plumber_id=new.plumber_id),1000));
  elsif new.referral_offer is distinct from old.referral_offer or new.lead_id<>old.lead_id or new.plumber_id<>old.plumber_id or new.id<>old.id then
    raise exception 'Assignment identity and terms are fixed';
  end if;
  if new.referral_offer is not null then
    if new.status in ('accepted','contacted','quoted','won','lost') and not exists (
      select 1 from public.referral_acceptances a where a.assignment_id=new.id and a.offer=new.referral_offer
    ) then raise exception 'Plumber agreement required'; end if;
    if new.status in ('offered','notified','viewed') and exists (
      select 1 from public.referral_acceptances a where a.assignment_id=new.id
    ) then raise exception 'This assignment was already accepted'; end if;
  end if;
  return new;
end $$;
drop trigger if exists kzn_guard_offer on public.lead_assignments;
create trigger kzn_guard_offer before insert or update on public.lead_assignments
for each row execute function public.kzn_guard_offer();

-- The trusted application supplies the authenticated identity and canonical terms.
-- A failed update rolls back the evidence record too. No client-side direct writes.
create or replace function public.kzn_accept_offer(
  p_assignment uuid, p_plumber uuid, p_user uuid, p_business text, p_offer jsonb,
  p_representative text, p_agreement text
) returns boolean language plpgsql security definer set search_path='' as $$
declare
  a public.lead_assignments%rowtype;
  l public.leads%rowtype;
begin
  select * into a from public.lead_assignments
    where id=p_assignment and plumber_id=p_plumber and status in ('offered','notified','viewed') for update;
  if not found or a.referral_offer is null or a.referral_offer is distinct from p_offer
    or (p_offer->>'version') is distinct from '3A.1' then return false; end if;
  select * into l from public.leads where id=a.lead_id and consent_share
    and status not in ('invalid','duplicate','expired','completed','lost','won') for update;
  if not found then return false; end if;
  perform 1 from public.plumbers where id=p_plumber and profile_id=p_user and trading_name=p_business for share;
  if not found then return false; end if;
  insert into public.referral_acceptances(assignment_id,lead_id,lead_ref,plumber_id,business,signed_by,representative,offer,agreement)
    values(a.id,l.id,l.ref,p_plumber,p_business,p_user,p_representative,a.referral_offer,p_agreement);
  update public.lead_assignments set status='accepted',accepted_at=now() where id=a.id;
  update public.leads set status='accepted' where id=l.id and status in ('new','qualified','matched','sent','no_plumber');
  return true;
end $$;
revoke execute on function public.kzn_stamp_policy(),public.kzn_guard_offer(),public.kzn_accept_offer(uuid,uuid,uuid,text,jsonb,text,text)
  from public,anon,authenticated;
grant execute on function public.kzn_accept_offer(uuid,uuid,uuid,text,jsonb,text,text) to service_role;
-- Connect the manual Phase 2 tracker to a signed referral. Historical amounts remain untouched.
alter table public.growth_fees
  add column if not exists agreement_id uuid references public.referral_acceptances(assignment_id),
  add column if not exists invoice_ref text,
  add column if not exists bank_ref text,
  add column if not exists verified_by uuid;
create or replace function public.kzn_guard_fee() returns trigger
language plpgsql set search_path='' as $$
declare covered boolean;
begin
  select l.referral_policy is not null into covered from public.leads l where l.id=new.lead_id;
  if covered then
    if not exists(select 1 from public.referral_acceptances a where a.assignment_id=new.agreement_id
       and a.lead_id=new.lead_id and (a.offer->>'bps')::integer=new.rate*100)
       or nullif(trim(new.invoice_ref),'') is null then raise exception 'Check signed offer and invoice'; end if;
    if tg_op='UPDATE' and old.agreement_id is distinct from new.agreement_id then raise exception 'Agreement cannot change'; end if;
  elsif new.agreement_id is not null then raise exception 'No agreement on this request'; end if;
  if new.collected>0 and (new.verified_by is null or nullif(trim(new.bank_ref),'') is null)
    then raise exception 'Record the verified bank reference'; end if;
  return new;
end $$;
revoke execute on function public.kzn_guard_fee() from public,anon,authenticated;
drop trigger if exists kzn_guard_fee on public.growth_fees;
create trigger kzn_guard_fee before insert or update on public.growth_fees
for each row execute function public.kzn_guard_fee();
commit;
