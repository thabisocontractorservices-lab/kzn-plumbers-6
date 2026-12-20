-- TEST PROJECT ONLY. Run after migration 014. Uses the first claimed fixture plumber.
-- This test rolls the transaction back and does not send messages.
begin;
do $$
declare
  biz public.plumbers%rowtype;
  legacy uuid;
  managed uuid;
  mine uuid;
  other uuid;
  snap jsonb;
  ok boolean;
begin
  select * into biz from public.plumbers where profile_id is not null and trading_name is not null limit 1;
  if not found then raise exception 'Create a claimed test plumber first'; end if;
  if has_function_privilege('authenticated','public.kzn_accept_offer(uuid,uuid,uuid,text,jsonb,text,text)','execute')
    or has_table_privilege('anon','public.referral_acceptances','select') then raise exception 'Public grant detected'; end if;
  update public.referral_program set enabled=false where singleton;
  insert into public.leads(ref,first_name,phone,area_key,area_label,suburb,service_key,service_label,urgency,consent_share)
    values('TEST-'||gen_random_uuid(),'Test','0000000000','test','Test','Test','test','Test','planning',true) returning id into legacy;
  update public.referral_program set enabled=true,operator_name='Preview Operator',basis='labour',changed_by=biz.profile_id where singleton;
  insert into public.lead_assignments(lead_id,plumber_id) values(legacy,biz.id) returning referral_offer into snap;
  if snap is not null then raise exception 'Retroactive fee'; end if;
  insert into public.referral_rates(plumber_id,rate_bps,changed_by) values(biz.id,750,biz.profile_id)
    on conflict(plumber_id) do update set rate_bps=750;
  insert into public.leads(ref,first_name,phone,area_key,area_label,suburb,service_key,service_label,urgency,consent_share)
    values('TEST-'||gen_random_uuid(),'Test','0000000000','test','Test','Test','test','Test','planning',true) returning id into managed;
  insert into public.lead_assignments(lead_id,plumber_id) values(managed,biz.id) returning id,referral_offer into mine,snap;
  if (snap->>'bps') is distinct from '750' or (snap->>'basis') is distinct from 'labour' then raise exception 'Wrong terms'; end if;
  update public.referral_rates set rate_bps=1000 where plumber_id=biz.id;
  update public.referral_program set enabled=false where singleton;
  begin
    update public.lead_assignments set status='accepted' where id=mine;
    raise exception 'Admin bypass succeeded';
  exception when raise_exception then
    if sqlerrm <> 'Plumber agreement required' then raise; end if;
  end;
  other:=gen_random_uuid();
  ok:=public.kzn_accept_offer(mine,biz.id,other,biz.trading_name,snap,'Test Rep',repeat('Sample only ',20));
  if ok then raise exception 'Wrong signer accepted'; end if;
  ok:=public.kzn_accept_offer(mine,biz.id,biz.profile_id,biz.trading_name,snap,'Test Rep',repeat('Sample only ',20));
  if not ok then raise exception 'Acceptance failed'; end if;
  ok:=public.kzn_accept_offer(mine,biz.id,biz.profile_id,biz.trading_name,snap,'Test Rep',repeat('Sample only ',20));
  if ok then raise exception 'Double acceptance succeeded'; end if;
  update public.leads set status='completed' where id=managed;
  insert into public.growth_fees(lead_id,value,rate,collected,agreement_id,invoice_ref,bank_ref,verified_by)
    values(managed,1000,7.5,75,mine,'TEST-INVOICE','TEST-EFT',biz.profile_id);
  begin
    update public.growth_fees set rate=10 where lead_id=managed;
    raise exception 'Changed accepted rate';
  exception when raise_exception then
    if sqlerrm <> 'Check signed offer and invoice' then raise; end if;
  end;
  raise notice 'Referral checks passed, rolling back.';
end $$;
rollback;
