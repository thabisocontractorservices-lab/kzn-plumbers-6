begin;
create table if not exists public.growth_tests (
 id uuid primary key default gen_random_uuid(),
 plan text not null check(char_length(plan) between 1 and 6000),
 baseline text not null,
 created_at timestamptz default now(),
 approved_at timestamptz,
 started_at timestamptz,
 check(started_at is null or approved_at is not null)
);
create table if not exists public.growth_fees (
 lead_id uuid primary key references public.leads(id) on delete cascade,
 value numeric(12,2) not null check(value>0),
 rate numeric(5,2) not null check(rate between 0 and 100),
 collected numeric(12,2) not null check(collected between 0 and round(value*rate/100,2)),
 updated_at timestamptz default now()
);
alter table public.growth_tests enable row level security;
alter table public.growth_fees enable row level security;
revoke all on public.growth_tests, public.growth_fees from public, anon, authenticated;
grant select,insert,update on public.growth_tests, public.growth_fees to service_role;
commit;
