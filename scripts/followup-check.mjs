// Offline tests with a fake clock, service-role database adapter and Resend transport.
// Node 24, from the project root. No network credentials are read.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import {createHash,createHmac,randomUUID} from "node:crypto";
import * as rules from "../lib/followup-rules.ts";
const {MINUTE:m,HOUR:h,DAY:d,plan,ready,message}=rules;
const at=Date.parse("2026-12-21T08:00:00Z");
const iso=t=>new Date(t).toISOString();
const business={id:"a",plumber_id:"p",status:"notified",notified_at:iso(at),accepted_at:null,quoted_at:null};
const job={id:"one",ref:"KZN-9001",created_at:iso(at),urgency:"emergency",consent_share:true,duplicate_of:null,
  quality_tags:[],email:"customer@example.invalid",status:"sent",assignments:[business],hold:null,log:[]};
const accepted={...business,status:"accepted",accepted_at:iso(at+h)};
const won={...accepted,status:"won"};
const list=(t,over={},from=at-10)=>plan({...job,...over},at+t,from).filter(a=>ready(a,at+t)).map(a=>a.stage);
assert.deepEqual(list(14*m),[]);
assert.deepEqual(list(15*m),["urgent"]);
assert.deepEqual(list(30*m),["unclaimed"]);
assert.deepEqual(list(30*m,{assignments:[accepted]}),[]);
assert.deepEqual(list(15*m,{assignments:[business,{...business,id:"two"}]}),["urgent","urgent"]);
assert.deepEqual(list(15*m,{assignments:[business,accepted]}),[]);
assert.deepEqual(list(15*m,{assignments:[{...business,status:"offered"}]}),[]);
assert.deepEqual(list(15*m,{assignments:[{...business,status:"declined"}]}),[]);
assert.deepEqual(list(2*h,{urgency:"planning",assignments:[]}),["unclaimed"]);
assert.deepEqual(list(d),["contact"]);
assert.deepEqual(list(d,{status:"contacted"}),[]);
assert.deepEqual(list(2*d+59*m,{assignments:[accepted]}),[]);
assert.deepEqual(list(2*d+h,{assignments:[accepted]}),["quote"]);
assert.deepEqual(list(2*d+h,{assignments:[accepted,won]}),[]);
assert.deepEqual(list(2*d+h,{assignments:[accepted],status:"quoted"}),[]);
assert.deepEqual(list(5*d,{assignments:[won]}),["progress"]);
assert.deepEqual(list(5*d,{assignments:[]}),[]);
assert.deepEqual(plan(job,at,at+1),[]);
for(const status of ["lost","completed","invalid","duplicate","expired","no_plumber","other"])
  assert.deepEqual(plan({...job,status},at,at),[]);
for (const extra of [{consent_share:false},{duplicate_of:"other"},{hold:{reason:"admin"}},{hold:{reason:"stop"}},{quality_tags:["spam"]}])
  assert.deepEqual(plan({...job,...extra},at,at),[]);
const reply={key:"contact:one",state:"sent",answered_at:iso(at+d),answer:"waiting"};
assert.deepEqual(list(d,{log:[reply]}),["review"]);
assert.deepEqual(list(d,{log:[{...reply,reviewed_at:iso(at+d)}]}),[]);
assert.deepEqual(list(5*d,{status:"accepted",log:[{...reply,answer:"finished",reviewed_at:iso(at+d)}]}),[]);
const admin=plan({...job,email:null},at+d,at)[0];
assert.equal(admin.manual,true);assert.equal(admin.role,"admin");
const content=message(plan(job,at+15*m,at)[0],job.ref,"https://example.invalid","xyz");
assert.ok(!content.text.includes(job.email));assert.ok(content.text.includes("/dashboard/leads/a"));
assert.equal(rules.daytime(Date.parse("2026-12-20T16:00:00Z")),Date.parse("2026-12-21T06:00:00Z"));
assert.equal(rules.daytime(at),at);
assert.equal(rules.daytime(at-3*h),at-2*h);
console.log("Timing, status, quiet hours, opt-out, reply review, routing and privacy checks passed.");

const read=p=>stripTypeScriptTypes(readFileSync(p,"utf8")).replace(/^import .*$/gm,"").replaceAll("export ","");
const env={VERCEL_ENV:"production",KZN_FOLLOWUPS_LIVE:"true",LEADS_ADMIN_EMAIL:"team@example.invalid",
  CRON_SECRET:"unit-test-only-123456789",RESEND_API_KEY:"fake",FROM_EMAIL:"test@example.invalid"};
let now=at+d,lead,control,calls,code,afterClaim,ghl;
const reset=()=>{
  lead=structuredClone(job);control={singleton:true,started_at:iso(at-20),last_run:null};
  calls=[];afterClaim=null;code=200;ghl=false;now=at+d;
};
const adminDb={
  from(table){
    const rows=({leads:[lead],followup_log:lead.log,followup_control:[control],
      plumbers:[{id:"p",is_verified:true,leads_enabled:true,profile_id:"prof",record_status:"published"}],
      profiles:[{id:"prof",email:"business@example.invalid"}]})[table];
    let set=rows,patch=null;
    return {
      select(){return this},order(){return this},range(){return this},
      eq(k,v){set=set.filter(a=>a[k]===v);return this},
      in(k,v){set=set.filter(a=>v.includes(a[k]));return this},
      gte(k,v){set=set.filter(a=>a[k]>=v);return this},lte(k,v){set=set.filter(a=>a[k]<=v);return this},
      or(){set=set.filter(a=>a.attempts>=3 || Date.parse(a.first_at)<now-23*h);return this},
      update(v){patch=v;return this},
      maybeSingle(){return {data:structuredClone(set[0])}},single(){return this.maybeSingle()},
      then(resolve){if(patch)set.forEach(r=>Object.assign(r,patch)); resolve({data:structuredClone(set)})},
    };
  },
  rpc(name,p){
    assert.equal(name,"claim_followup");
    const record=lead.log.find(e=>e.key===p.p_key);
    if(record&&(record.state==="sent"||Date.parse(record.next_at)>now||record.attempts>=3))return {data:false};
    const row=record||{key:p.p_key,attempts:0,first_at:iso(now)};
    Object.assign(row,{lease:p.p_lease,state:"sending",attempts:row.attempts+1,reply_hash:p.p_reply,next_at:iso(now+4*m)});
    if(!record) lead.log.push(row);
    if(afterClaim)afterClaim();
    return {data:true};
  }
};
const deps={...rules,createHash,createHmac,randomUUID,process:{env},Date:class extends Date {static now(){return now}},
  getSupabaseAdmin:()=>adminDb,ghlEnabled:()=>ghl,SITE_URL:"https://www.kznplumbers.co.za",
  fetch:async(url,req)=>{assert.equal(url,"https://api.resend.com/emails");calls.push(req);return new Response(JSON.stringify({id:"test"}),{status:code})}};
const {tick,digest}=new Function(...Object.keys(deps),read("lib/followups.ts")+";return {tick,digest} ")(...Object.values(deps));
reset();env.KZN_FOLLOWUPS_LIVE="false";await tick();assert.equal(calls.length,0);
env.KZN_FOLLOWUPS_LIVE="true";ghl=true;await tick();assert.equal(calls.length,0);
ghl=false;env.VERCEL_ENV="preview";await tick();assert.equal(calls.length,0);
env.VERCEL_ENV="production";control.started_at=null;await tick();assert.equal(calls.length,0);
reset();await Promise.all([tick(),tick()]);await tick();assert.equal(calls.length,1);
const mail=JSON.parse(calls[0].body);
assert.deepEqual(mail.to,[job.email]);assert.equal(mail.reply_to,env.LEADS_ADMIN_EMAIL);
const secret=mail.text.match(/#contact\/([0-9a-f]{64})/)[1];
assert.equal(digest(secret),lead.log[0].reply_hash);
assert.ok(!JSON.stringify(lead.log).includes(secret));
assert.equal(lead.log[0].state,"sent");
reset();lead.email=null;await tick();assert.deepEqual(JSON.parse(calls[0].body).to,[env.LEADS_ADMIN_EMAIL]);
reset();now=at+15*m;await tick();assert.deepEqual(JSON.parse(calls[0].body).to,["business@example.invalid"]);
reset();env.LEADS_AUTO_NOTIFY="false";now=at+15*m;await tick();assert.equal(calls.length,0);
delete env.LEADS_AUTO_NOTIFY;
reset();now=at+15*m;afterClaim=()=>{lead.assignments=[accepted]};await tick();assert.equal(calls.length,0);
reset();afterClaim=()=>{lead.hold={reason:"stop"}};await tick();assert.equal(calls.length,0);
reset();afterClaim=()=>{control.started_at=null};await tick();assert.equal(calls.length,0);
reset();afterClaim=()=>{lead.email="changed@example.invalid"};await tick();assert.equal(calls.length,0);
reset();code=429;await tick();await tick();assert.equal(calls.length,1);
now+=5*m;await tick();now+=10*m;await tick();now+=20*m;await tick();
assert.equal(calls.length,3);assert.equal(lead.log[0].state,"failed");
assert.equal(new Set(calls.map(x=>x.headers["Idempotency-Key"])).size,1);
assert.equal(new Set(calls.map(x=>x.body)).size,1);
reset();code=403;await tick();assert.equal(lead.log[0].state,"failed");
const cron=new Function("tick","process","privateJson",read("app/api/cron/follow-ups/route.ts")+";return GET")(tick,{env},(value,status)=>({value,status}));
assert.equal((await cron(new Request("https://example.invalid"))).status,401);
console.log("Mocked worker checks passed, including concurrent runs, pause and acceptance during a send, stable retries and cron authentication.");
