-- PREVIEW DATABASE ONLY after 015. No external API calls. All fixture changes roll back.
begin;
do $$
declare
  sample uuid;
  launch timestamptz := now()-interval '2 days';
  token text := gen_random_uuid()::text;
  task text;
  claim uuid := gen_random_uuid();
  outcome boolean;
begin
  if has_table_privilege('anon','public.followup_log','select')
    or has_table_privilege('authenticated','public.followup_pauses','delete')
    or has_function_privilege('authenticated','public.answer_followup(text,text)','execute')
    or has_function_privilege('anon','public.claim_followup(timestamptz,text,uuid,text,text,text,text,uuid,timestamptz)','execute')
    then raise exception 'Unexpected public privileges'; end if;
  update public.followup_control set started_at=null where singleton;
  insert into public.leads(ref,first_name,phone,area_key,area_label,suburb,service_key,service_label,urgency,consent_share,created_at)
  values('TEST-'||gen_random_uuid(),'Test','0000000000','test','Test','Test','test','Test','today',true,now()-interval '1 day')
    returning id into sample;
  task := 'contact:'||sample;
  if public.claim_followup(launch,task,sample,'contact','homeowner','payload',token,claim,now()+interval '1 hour')
    then raise exception 'Paused programme claimed a job'; end if;
  update public.followup_control set started_at=now() where singleton;
  if public.claim_followup(now(),task,sample,'contact','homeowner','payload',token,claim,now()+interval '1 hour')
    then raise exception 'Old lead was enrolled'; end if;
  update public.followup_control set started_at=launch where singleton;
  outcome := public.claim_followup(launch,task,sample,'contact','homeowner','payload',token,claim,now()+interval '1 hour');
  if outcome is not true then raise exception 'Expected first claim'; end if;
  if public.claim_followup(launch,task,sample,'contact','homeowner','payload',token,gen_random_uuid(),now()+interval '1 hour')
    then raise exception 'Duplicate claim'; end if;
  update public.followup_log set next_at=now()-interval '1 second' where key=task;
  if public.claim_followup(launch,task,sample,'contact','homeowner','payload',token,gen_random_uuid(),now()+interval '1 hour') is not true
    then raise exception 'Expected lease retry'; end if;
  if (select attempts from public.followup_log where key=task)<>2 then raise exception 'Wrong attempt counter'; end if;
  update public.followup_log set state='sent' where key=task;
  if public.answer_followup('unknown','stop') or public.answer_followup(token,'finished') then raise exception 'Invalid capability or answer'; end if;
  if public.answer_followup(token,'waiting') is not true then raise exception 'Reply not saved'; end if;
  if public.answer_followup(token,'waiting') is not true or public.answer_followup(token,'contacted')
    then raise exception 'Repeated or contradictory response handled incorrectly'; end if;
  if (select status from public.leads where id=sample)<>'new' then raise exception 'Reply changed a job'; end if;
  insert into public.followup_pauses(lead_id,reason) values(sample,'admin');
  if public.answer_followup(token,'stop') is not true then raise exception 'STOP failed'; end if;
  if public.answer_followup(token,'stop') is not true then raise exception 'Duplicate STOP failed'; end if;
  delete from public.followup_pauses where lead_id=sample and reason='admin';
  if not exists(select 1 from public.followup_pauses where lead_id=sample and reason='stop')
    then raise exception 'Lost homeowner opt-out'; end if;
  if (select count(*) from public.lead_activity where lead_id=sample and event='followup_reply')<>2
    then raise exception 'Wrong activity count'; end if;
  if public.claim_followup(launch,'progress:'||sample,sample,'progress','homeowner','p2','t2',claim,now()+interval '1 hour')
    then raise exception 'STOP ignored'; end if;
  update public.followup_log set first_at=now()-interval '8 days' where key=task;
  if public.answer_followup(token,'stop') then raise exception 'Expired link accepted'; end if;
  raise notice 'All follow-up checks passed. Rolling back fixtures.';
end $$;
rollback;
