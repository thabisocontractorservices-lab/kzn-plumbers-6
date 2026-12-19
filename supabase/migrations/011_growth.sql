create table if not exists public.growth_weekly (
 week date primary key,
 payload jsonb not null
);
alter table public.growth_weekly enable row level security;
revoke all on public.growth_weekly from public, anon, authenticated;
grant select,insert,update on public.growth_weekly to service_role;
