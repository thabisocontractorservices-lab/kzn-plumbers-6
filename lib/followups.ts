import "server-only";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { ghlEnabled } from "@/lib/ghl";
import { SITE_URL } from "@/lib/site";
import { AccessError } from "@/lib/server-access";
import { DAY, HOUR, MINUTE, message, plan, ready, titles, validEmail, type Entry, type Lead, type Task } from "@/lib/followup-rules";

const db = getSupabaseAdmin;
const iso = (t:number) => new Date(t).toISOString();
export const digest = (s:string) => createHash("sha256").update(s).digest("hex");
const adminEmail = () => process.env.LEADS_ADMIN_EMAIL?.trim() ?? "";
const logFields = "key,lead_id,stage,recipient,state,attempts,next_at,first_at,updated_at,answer,answered_at,reviewed_at,reason";
const fields = "id,ref,status,urgency,email,consent_share,duplicate_of,created_at,quality_tags,"+
  "assignments:lead_assignments!lead_assignments_lead_id_fkey(id,plumber_id,status,notified_at,accepted_at,quoted_at),"+
  "hold:followup_pauses(reason),log:followup_log("+logFields+")";
type Control = {started_at:string|null; changed_at:string; last_run:string|null};

export function blockers() {
  const list:string[] = [];
  if (process.env.VERCEL_ENV!=="production") list.push("This is a preview environment.");
  if (process.env.KZN_FOLLOWUPS_LIVE!=="true") list.push("Sending is disabled in Vercel.");
  if (ghlEnabled()) list.push("Pause GoHighLevel sync before activating reminders.");
  if ((process.env.CRON_SECRET?.length ?? 0)<16) list.push("Check the cron secret.");
  if (!validEmail(adminEmail())) list.push("Set one monitored LEADS_ADMIN_EMAIL address.");
  if (!process.env.RESEND_API_KEY || !process.env.FROM_EMAIL) list.push("Check Resend and the verified sender.");
  if (!/^https:\/\/(?:www\.)?kznplumbers\.co\.za$/i.test(SITE_URL)) list.push("Check the KZN Plumbers site URL.");
  return list;
}
export async function control():Promise<Control> {
  const {data,error} = await db().from("followup_control").select("started_at,changed_at,last_run").eq("singleton",true).single();
  if (error || !data) throw new AccessError("Check the database connection and migration 015.",503);
  return data as Control;
}
function normalize(lead:Lead):Lead {
  if(Array.isArray(lead.hold)) lead.hold=lead.hold[0]??null;
  return lead;
}
async function recent(start:number, now:number) {
  const rows:Lead[]=[];
  for (let i=0; ;i+=200) {
    const {data,error} = await db().from("leads").select(fields)
      .gte("created_at",iso(Math.max(start,now-7*DAY))).lte("created_at",iso(now))
      .order("created_at",{ascending:false}).order("id").range(i,i+199);
    if(error || !data) throw new Error("Lead lookup failed");
    rows.push(...(data as unknown as Lead[]).map(normalize));
    if(data.length<200) return rows;
  }
}

function enabledTask(t:Task) {
  return t.stage!=="urgent" || process.env.LEADS_AUTO_NOTIFY!=="false";
}
export async function board() {
  const settings = await control(), issues=blockers(), now=Date.now();
  const live=!!settings.started_at && !issues.length;
  const start=live ? Date.parse(settings.started_at!) : now-7*DAY;
  const leads=await recent(start,now);
  const tasks=leads.flatMap(lead => plan(lead,now,start).filter(enabledTask).map(t => ({
    ref:lead.ref,id:lead.id,title:titles[t.stage],stage:t.stage,recipient:t.role,
    due:t.due,ready:ready(t,now),manual:t.manual,paused:false,
    sample:message(t,lead.ref,SITE_URL,"SAMPLE").text,
  })));
  const holds=leads.filter(l=>l.hold).map(l=>({id:l.id,ref:l.ref,reason:l.hold!.reason}));
  const query=()=>db().from("followup_log").select(logFields+",lead:leads!inner(ref)");
  const [history,flags]=await Promise.all([
    query().order("updated_at",{ascending:false}).limit(100),
    query().in("answer",["waiting","help","finished","cancel"]).is("reviewed_at",null)
      .order("answered_at").limit(200),
  ]);
  if(history.error||flags.error) throw new Error("History unavailable");
  function safe(rows:unknown) {
    return (rows as (Entry & {lead:{ref:string}})[]).map(e=>({
      ref:e.lead.ref,id:e.lead_id,key:e.key,title:titles[e.stage],recipient:e.recipient,
      state:e.state,attempts:e.attempts,at:e.updated_at,reason:e.reason,answer:e.answer,reviewed:!!e.reviewed_at,
    }));
  }
  return {settings,live,issues,tasks:tasks.sort((a,b)=>a.due-b.due),holds,history:safe(history.data),flags:safe(flags.data)};
}

async function current(id:string) {
  const {data,error}=await db().from("leads").select(fields).eq("id",id).maybeSingle();
  if (error) throw new Error("Could not verify request");
  return data ? normalize(data as unknown as Lead) : null;
}
async function recipient(lead:Lead,t:Task) {
  if (t.role==="admin") return adminEmail();
  if (t.role==="homeowner") return lead.email;
  const {data:p,error}=await db().from("plumbers").select("profile_id,record_status,is_verified,leads_enabled")
    .eq("id",t.assignment!.plumber_id).maybeSingle();
  if(error) throw new Error("Business unavailable");
  if(!p?.profile_id||!p.is_verified||!p.leads_enabled||p.record_status!=="published") return null;
  const row=await db().from("profiles").select("email").eq("id",p.profile_id).maybeSingle();
  if(row.error) throw new Error("Profile unavailable");
  return row.data?.email as string | undefined;
}

type Result = { state:"failed"|"retry"|"sent"; reason:string|null; provider_id?:string };
async function dispatch(key:string,payload:string):Promise<Result> {
  try {
    const res=await fetch("https://api.resend.com/emails",{
      method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,
        "Content-Type":"application/json","Idempotency-Key":"kzn-followup/"+key},
      body:payload,signal:AbortSignal.timeout(8000),redirect:"error",cache:"no-store",
    });
    if (!res.ok) return {state:res.status===429||res.status===408||res.status>=500?"retry":"failed",reason:"Resend HTTP "+res.status};
    const id=(await res.json()).id;
    if(typeof id!=="string"||!id) return {state:"retry",reason:"Missing provider receipt"};
    return {state:"sent",provider_id:id,reason:null};
  } catch { return {state:"retry",reason:"Email receipt uncertain"}; }
}
async function deliver(id:string,key:string,started:string) {
  const lead=await current(id);
  const now=Date.now(), from=Date.parse(started);
  const t=lead && plan(lead,now,from).find(x=>x.key===key && ready(x,now));
  if(!lead || !t || blockers().length || !enabledTask(t)) return false;
  const to=await recipient(lead,t);
  const token=t.role==="homeowner" ? createHmac("sha256",process.env.CRON_SECRET!)
    .update("kzn-followup-v1|"+key+"|"+to).digest("hex") : "";
  const payload=JSON.stringify({from:process.env.FROM_EMAIL,to:[to],reply_to:adminEmail(),
    ...message(t,lead.ref,SITE_URL,token)});
  const lease=randomUUID();
  const claim=await db().rpc("claim_followup",{
    p_started:started,p_key:key,p_lead:id,p_stage:t.stage,p_role:t.role,p_hash:digest(payload),
    p_reply:token ? digest(token) : null,p_lease:lease,p_until:iso(t.until),
  });
  if (claim.error) throw new Error("Claim unavailable");
  if (claim.data!==true) return false;
  // Re-read after claiming. A new acceptance, stop or pause invalidates a planned message.
  const fresh=await current(id);
  const record=fresh?.log.find(e=>e.key===key);
  if (!fresh || !record || record.state!=="sending") return false;
  fresh.log=fresh.log.filter(e=>e.key!==key);
  const checkAt=Date.now();
  const same=plan(fresh,checkAt,from).find(a=>a.key===key && a.role===t.role && ready(a,checkAt));
  let result:Result;
  if(!validEmail(to)) result={state:"failed",reason:"No eligible recipient. Check the assignment."};
  else if (!same || lead.ref!==fresh.ref || await recipient(fresh,same)!==to || (await control()).started_at!==started || blockers().length)
    result={state:"failed",reason:"Suppressed after a change. No email sent."};
  else result=await dispatch(key,payload);
  const next=Date.now()+record.attempts*5*MINUTE;
  if(result.state==="retry" && (record.attempts>=3 || next >= Math.min(t.until,Date.parse(record.first_at)+23*HOUR))) result.state="failed";
  const write=await db().from("followup_log").update({...result,updated_at:iso(Date.now()),next_at:iso(next)})
    .eq("key",key).eq("lease",lease).eq("state","sending");
  if(write.error) throw new Error("Could not record provider result");
  return result.state==="sent";
}

export async function tick() {
  if(blockers().length) return {mode:"disabled"};
  const settings=await control();
  if(!settings.started_at) return {mode:"paused"};
  const start=Date.parse(settings.started_at), now=Date.now();
  // Old or ambiguous attempts never get fresh keys. Flag them for a human.
  const stale=await db().from("followup_log").update({state:"failed",updated_at:iso(now),reason:"Check Resend history manually."})
    .in("state",["sending","retry"]).lte("next_at",iso(now)).or("attempts.gte.3,first_at.lt."+iso(now-23*HOUR));
  if (stale.error) throw new Error("Could not check retries");
  const rows=await recent(start,now);
  const due=rows.flatMap(l=>plan(l,now,start).filter(t=>ready(t,now) && enabledTask(t)).map(t=>({id:l.id,...t})))
    .sort((a,b)=>Number(b.instant)-Number(a.instant)||a.due-b.due);
  let sent=0,errors=0;
  for (const t of due.slice(0,12)) {
    if(Date.now()-now>42000) break;
    try { if(await deliver(t.id,t.key,settings.started_at)) sent++; }
    catch { errors++; }
  }
  if(errors) throw new Error("Check follow-up connections");
  const beat=await db().from("followup_control").update({last_run:iso(Date.now())}).eq("started_at",settings.started_at);
  if(beat.error) throw new Error("Heartbeat unavailable");
  return {mode:"active",due:due.length,sent};
}
