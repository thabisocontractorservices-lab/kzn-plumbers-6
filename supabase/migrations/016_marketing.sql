-- Marketing is optional. No changes to listings, login details, leads or job alerts.
-- Apply after 007_growth_trust_seo.sql in a Supabase preview project first.
begin;
create table if not exists public.marketing_preferences (
  plumber_id uuid primary key references public.plumbers(id) on delete cascade,
  business_email text,
  allowed text[] not null default '{}' check (allowed <@ array['email','whatsapp','call']::text[]),
  for_phone text, for_email text, evidence text not null default '',
  updated_by uuid not null, updated_at timestamptz not null default now(),
  check (cardinality(allowed)=0 or length(trim(evidence))>=5)
);
-- Independent of the listing lifetime. Another listing for the same number or
-- email must not allow a previously recorded objection to be bypassed.
create table if not exists public.marketing_blocks (
  plumber_id uuid primary key, phone text, email text, recorded_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists marketing_blocks_phone on public.marketing_blocks(phone);
create index if not exists marketing_blocks_email on public.marketing_blocks(email);
create table if not exists public.marketing_activity (
  id uuid primary key default gen_random_uuid(),
  plumber_id uuid not null references public.plumbers(id) on delete cascade,
  actor uuid not null, channel text not null check(channel in ('email','whatsapp','call')),
  topic text not null, state text not null check(state in
    ('requested','accepted','unknown','rejected','closed','dialler','chat')),
  request_key text unique, recipient text, unsubscribe_token uuid unique default gen_random_uuid(), created_at timestamptz not null default now()
);
create index if not exists marketing_recent on public.marketing_activity(plumber_id,created_at desc);
create index if not exists marketing_email on public.marketing_activity(recipient) where channel='email';
alter table public.marketing_preferences enable row level security;
alter table public.marketing_blocks enable row level security;
alter table public.marketing_activity enable row level security;
revoke all on public.marketing_preferences,public.marketing_blocks,public.marketing_activity from public, anon, authenticated;
grant select,insert,update on public.marketing_preferences,public.marketing_activity to service_role;
grant select,insert on public.marketing_blocks to service_role;

create or replace view public.marketing_directory with (security_invoker=true) as
with listings as (
  select p.id,p.trading_name as name,p.area,p.slug,p.google_review_count as reviews,
    p.google_reviews_synced_at as synced,p.specialties,
    coalesce(nullif(trim(p.whatsapp_number),''),nullif(trim(a.whatsapp_number),''),trim(a.phone),'') as raw_phone,
    lower(coalesce(m.business_email,nullif(trim(a.email),''),'')) as email,
    lower(coalesce(nullif(trim(a.email),''),'')) as profile_email,
    m.for_phone,m.for_email,m.allowed,m.evidence,m.updated_at as revision
  from public.plumbers p
  left join public.profiles a on a.id=p.profile_id and a.role='plumber'
  left join public.marketing_preferences m on m.plumber_id=p.id
  where p.is_verified and p.record_status not in ('suspended','merged','rejected')
), digits as (
  select *,case when raw_phone ~ '^[+0-9() .-]+$' then regexp_replace(raw_phone,'[^0-9]','','g') else '' end as n
  from listings
), normalized as (
  select *,case
    when n ~ '^0[1-8][0-9]{8}$' then '27'||substr(n,2)
    when n ~ '^[1-8][0-9]{8}$' then '27'||n
    when n ~ '^27[1-8][0-9]{8}$' then n
    else '' end as phone
  from digits
)
select l.id,l.name,l.area,l.slug,l.reviews,l.synced,l.specialties,l.raw_phone,l.phone,l.email,l.profile_email,
  l.revision,coalesce(l.evidence,'') as evidence,
  array(select ch from unnest(l.allowed) as ch
    where (ch='email' and l.email<>'' and l.email=l.for_email)
    or (ch in ('whatsapp','call') and l.phone<>'' and l.phone=l.for_phone)
  ) as allowed,
  exists(select 1 from public.marketing_blocks b where b.plumber_id=l.id
    or (l.phone<>'' and b.phone=l.phone) or (l.email<>'' and b.email=l.email)) as blocked,
  mail.created_at as email_at,case when mail.plumber_id<>l.id then 'shared' else mail.state end as email_state,
  recent.channel as last_channel,recent.state as last_state,recent.created_at as last_at
from normalized l
left join lateral (select plumber_id,state,created_at from public.marketing_activity
  where channel='email' and (plumber_id=l.id or recipient=l.email)
    and state in ('accepted','requested','unknown') order by created_at desc limit 1) mail on true
left join lateral (select channel,state,created_at from public.marketing_activity
  where plumber_id=l.id order by created_at desc limit 1) recent on true;
revoke all on public.marketing_directory from public, anon, authenticated;
grant select on public.marketing_directory to service_role;
commit;
