create table if not exists public.growth_google (
 id integer primary key check(id=1),
 encrypted text not null
);
alter table public.growth_google enable row level security;
revoke all on public.growth_google from public, anon, authenticated;
grant select,insert,update,delete on public.growth_google to service_role;
