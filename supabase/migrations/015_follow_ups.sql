-- Phase 3A.1. Additive, no lead triggers, no backfill. Run after migration 014.
begin;
create table if not exists public.followup_control (
  singleton boolean primary key default true check (singleton),
  started_at timestamptz,
  changed_at timestamptz not null default now(),
  changed_by uuid,
  last_run timestamptz
);
insert into public.followup_control(singleton) values(true) on conflict do nothing;
create table if not exists public.followup_pauses (
  lead_id uuid primary key references public.leads(id) on delete cascade,
  reason text not null check(reason in ('admin','stop')),
  paused_at timestamptz not null default now()
);
create table if not exists public.followup_log (
  key text primary key,
  lead_id uuid not null references public.leads(id) on delete cascade,
  stage text not null check(stage in ('urgent','unclaimed','contact','quote','progress','review')),
  recipient text not null check(recipient in ('admin','homeowner','plumber')),
  payload_hash text not null,
  state text not null check(state in ('sending','sent','failed','retry')),
  attempts integer not null check(attempts between 1 and 3),
  lease uuid not null,
  first_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  next_at timestamptz not null,
  reason text,
  provider_id text,
  reply_hash text unique,
  answer text check(answer in ('contacted','waiting','underway','finished','help','cancel')),
  answered_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid
);
create index if not exists followup_log_lead_idx on public.followup_log(lead_id);
create index if not exists followup_log_updated_idx on public.followup_log(updated_at desc);
alter table public.followup_control enable row level security;
alter table public.followup_pauses enable row level security;
alter table public.followup_log enable row level security;
revoke all on public.followup_control,public.followup_pauses,public.followup_log from public,anon,authenticated;
grant select,insert,update on public.followup_control,public.followup_pauses,public.followup_log to service_role;
grant delete on public.followup_pauses to service_role;

-- A single insert wins. A crashed request can be retried only with the same
-- envelope and provider key. Never switch recipients during an uncertain retry.
create or replace function public.claim_followup(
  p_started timestamptz,p_key text,p_lead uuid,p_stage text,p_role text,
  p_hash text,p_reply text,p_lease uuid,p_until timestamptz
) returns boolean language plpgsql security invoker set search_path='' as $$
declare claimed boolean;
begin
  if p_started is null or p_until<=now() or
    not exists(select 1 from public.followup_control where singleton and started_at=p_started) or
    not exists(select 1 from public.leads where id=p_lead and created_at>=p_started and
      created_at>now()-interval '7 days' and consent_share and duplicate_of is null and
      status in ('new','qualified','matched','sent','accepted','contacted','quoted','won')) or
    exists(select 1 from public.followup_pauses where lead_id=p_lead) then return false; end if;
  insert into public.followup_log as f
    (key,lead_id,stage,recipient,payload_hash,reply_hash,state,attempts,lease,next_at)
  values(p_key,p_lead,p_stage,p_role,p_hash,p_reply,'sending',1,p_lease,now()+interval '4 minutes')
  on conflict(key) do update set
    attempts=f.attempts+1, lease=p_lease, updated_at=now(), next_at=now()+interval '4 minutes',
    state='sending', reason=null
  where f.state in ('sending','retry') and f.lead_id=p_lead and f.next_at<=now()
    and f.attempts<3 and f.first_at>now()-interval '23 hours'
    and f.payload_hash=p_hash and f.answer is null
  returning true into claimed;
  if claimed is not true then
    update public.followup_log set state='failed',reason='Message changed. Check the earlier attempt.',updated_at=now()
      where key=p_key and state in ('sending','retry') and next_at<=now() and payload_hash<>p_hash;
  end if;
  return coalesce(claimed,false);
end $$;
revoke execute on function public.claim_followup(timestamptz,text,uuid,text,text,text,text,uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.claim_followup(timestamptz,text,uuid,text,text,text,text,uuid,timestamptz) to service_role;

-- The browser holds a high entropy capability. Only its digest reaches storage.
-- GETs never record replies. STOP is durable, even following an earlier answer.
create or replace function public.answer_followup(p_digest text,p_answer text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare item public.followup_log%rowtype;
begin
  select * into item from public.followup_log where reply_hash=p_digest
    and recipient='homeowner' and stage in ('contact','progress')
    and first_at>now()-interval '7 days' for update;
  if not found or p_answer is null then return false; end if;
  if p_answer='stop' then
    insert into public.followup_pauses as hold_row(lead_id,reason) values(item.lead_id,'stop')
      on conflict(lead_id) do update set reason='stop',paused_at=now()
      where hold_row.reason<>'stop';
    if not found then return true; end if;
  else
    if item.answer is not null then return item.answer=p_answer; end if;
    if not ((item.stage='contact' and p_answer in ('contacted','waiting','cancel')) or
            (item.stage='progress' and p_answer in ('underway','finished','help','cancel'))) then return false; end if;
    if exists(select 1 from public.followup_pauses where lead_id=item.lead_id and reason='stop')
      then return false; end if;
    update public.followup_log set answer=p_answer,answered_at=now(),updated_at=now(),state='sent',reason=null
      where key=item.key;
  end if;
  insert into public.lead_activity(lead_id,actor,event,detail)
    values(item.lead_id,'homeowner','followup_reply',jsonb_build_object('stage',item.stage,'answer',p_answer));
  return true;
end $$;
revoke execute on function public.answer_followup(text,text) from public,anon,authenticated;
grant execute on function public.answer_followup(text,text) to service_role;
commit;
