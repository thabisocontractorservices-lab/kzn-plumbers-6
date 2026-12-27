import { randomBytes } from "node:crypto";
import { requireAdmin, accessFailure } from "@/lib/server-access";
export const dynamic="force-dynamic";
export async function GET(request:Request) {
  try { await requireAdmin(request); } catch(e) {return accessFailure(e);}
  const nonce=randomBytes(18).toString("base64");
  return new Response(view.replaceAll("__NONCE__",nonce),{headers:{
    "Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store",
    "X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer",
    "Content-Security-Policy":"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  }});
}

const view=String.raw`<!doctype html>
<html lang="en-ZA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Follow-ups | KZN Plumbers</title>
<style nonce="__NONCE__">
*{box-sizing:border-box}body{margin:0;background:#f1f7fc;color:#102f50;font:15px/1.5 system-ui,-apple-system,sans-serif}
header{background:#1558ae;color:white}header>div,main{max-width:1160px;margin:auto;padding:0 26px}
header>div,.row,nav,.actions,.line{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
header>div{padding-block:18px}header a{color:white}a{color:#115cb0;font-weight:650;text-underline-offset:3px}
.brand{font-size:17px;letter-spacing:.015em;font-weight:850;display:flex;align-items:center;gap:10px}
.brand svg{width:24px;height:30px}.brand span{border-left:1px solid #9ebee5;padding-left:12px;margin-left:4px;font-size:13px;letter-spacing:.06em;font-weight:550}
main{padding-block:34px 60px}h1{font-size:clamp(30px,4vw,40px);margin:0;letter-spacing:-.045em;line-height:1.16}
h2{font-size:19px;margin:0 0 8px;letter-spacing:-.02em}p{margin:6px 0;color:#46617c}small{font-size:13px;color:#526c85}
button,input{font:inherit;background:white;box-shadow:0 1px 2px #16385908;color:#114f90;border:1px solid #c5d8ea;padding:10px 15px;border-radius:9px}
button{font-weight:650;cursor:pointer}button:hover{background:#f4faff;border-color:#80a7cc}button:disabled{opacity:.58;cursor:default}
button.green{background:#08794f;border-color:#08794f;color:white}button.green:hover{background:#06603e}button.caution{color:#a14314}
button:focus-visible,a:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid #508de0;outline-offset:3px}
.line{justify-content:flex-start;gap:14px}.actions{gap:8px;justify-content:flex-start}
.panel,.count,dialog{border-radius:16px;background:white;border:1px solid #d5e5f3;padding:22px;box-shadow:0 3px 7px #143e6804}
.panel{margin:20px 0}#status{border-left:4px solid #2173cd}#status.active{border-left-color:#08794f}
#mode,.tag{display:inline-flex;border-radius:7px;font-weight:700;font-size:12px;background:#e9f2fe;color:#1556a4;padding:5px 10px;align-items:center;white-space:nowrap}
#mode.active,.tag.good{background:#e2f7ed;color:#076341}.tag.warn{background:#fff0d5;color:#8f4504}
#mode:before{content:"";width:7px;height:7px;background:currentColor;border-radius:50%;margin-right:7px}
#stats{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}.count{padding:16px 20px}.count span{display:block;color:#4c6680;font-size:14px;font-weight:550}.count b{font-size:32px;letter-spacing:-.04em}
#tabs{justify-content:flex-start;gap:4px;padding-bottom:14px;border-bottom:1px solid #e2edf5;margin-bottom:16px}
#tabs button{padding:9px 14px;background:transparent;border:1px solid transparent;color:#58708a;box-shadow:none}
#tabs [aria-pressed=true]{background:#eaf3ff;color:#154e9f;border-color:#d5e8ff}#tabs button:hover{color:#043b7b}
#search{width:200px;max-width:100%;color:#123351;padding:8px 11px;margin-left:auto}
.item{display:grid;grid-template-columns:1fr 1.9fr 1fr 1.35fr auto;align-items:center;gap:14px;border-top:1px solid #e4edf6;padding:17px 0;font-size:14px}
.item:last-child{padding-bottom:3px}.item button{padding:7px 11px;font-size:13px}.item b,.item small{display:block}.item strong{color:#1157a7}
.item .actions{justify-content:flex-end;min-width:128px}.item>div{min-width:0;overflow-wrap:anywhere}
#hint{margin:12px 0;color:#57708b;font-size:14px}.blank{text-align:center;padding:35px 12px}
summary{cursor:pointer;font-weight:680;color:#104e8e}details p{font-size:14px;margin-top:14px}
#msg{color:#854706;font-weight:550}#msg:empty{display:none}#msg:not(:empty){padding:12px 16px;background:#fff2d9;border-radius:10px}
dialog{width:min(92vw,530px);color:#153859;padding:26px}dialog::backdrop{background:#0b243c77}
#letter{white-space:pre-wrap;overflow-wrap:anywhere;background:#f3f8fc;border-radius:10px;padding:15px;font-size:14px;margin:15px 0}
#demo{background:#fff;border:1px dashed #84b1dc}#demo p{font-size:14px}
@media(max-width:850px){.item{grid-template-columns:1fr 1.6fr 1fr;gap:10px}.item .actions{grid-column:span 2;min-width:0}.item button{padding:9px 12px}#search{margin-left:0}#stats{grid-template-columns:1fr 1fr}}
@media(max-width:540px){main,header>div{padding-inline:15px}main{padding-top:22px}.brand span{display:none}.panel{padding:16px;margin:15px 0}#stats{gap:9px}.count{padding:11px 13px}.count b{font-size:26px}.count span{font-size:13px}.item{grid-template-columns:1fr 1fr}.item>div:nth-child(2){order:-1;grid-column:1/-1}.item .actions{grid-column:1/-1;justify-content:flex-start}.item>div:nth-child(4){grid-column:1/-1}#tabs button{padding:7px}#search{width:100%}button{font-size:14px}.line{gap:8px}}
</style></head><body>
<header><div><div class="brand"><svg viewBox="0 0 24 30" fill="none" aria-hidden="true"><path d="M12 1C9 6 2 13 2 19a10 10 0 0 0 20 0C22 13 15 6 12 1Z" fill="#fff"/><path d="M7 19a5 5 0 0 0 5 5" stroke="#1558ae" stroke-width="2.5" stroke-linecap="round"/></svg>KZN Plumbers<span>ADMIN</span></div><a id="back" href="/admin/leads">Back to leads</a></div></header>
<main>
<div class="row"><div><div class="line"><h1>Follow-ups</h1><span id="mode">Loading</span></div><p>Keep track of unanswered requests, quotes and homeowner replies.</p></div><button id="refresh">Refresh</button></div>
<section class="panel" id="demo" hidden></section>
<section class="panel" id="status"><div class="row"><div><h2 id="statusTitle">Checking settings…</h2><p id="desc"></p></div><button id="toggle" class="green" hidden></button></div><small id="run"></small></section>
<p id="msg" role="status"></p>
<div id="stats"></div>
<section class="panel">
<nav id="tabs" aria-label="Follow-up lists"><input id="search" aria-label="Search by request reference" placeholder="Find KZN reference"></nav>
<div id="hint"></div><div id="items"></div>
</section>
<details class="panel"><summary>When do reminders go out?</summary>
<p><b>Emergencies</b> · A plumber notified promptly gets one reminder after 15 minutes if nobody accepted. The admin gets an alert after 30 minutes if nobody has accepted.</p>
<p><b>Other requests</b> · After 2 hours without an acceptance the admin gets an alert. After 24 hours we check with the homeowner if contact is unconfirmed. A missing homeowner email becomes an admin task.</p>
<p><b>Quotes and progress</b> · After 48 hours from acceptance we ask for a quote update if none is recorded. On day 5 we check progress on active matched jobs. Ordinary messages run from 08:00 until 18:00 SAST. The worker checks every five minutes.</p>
<p><b>Stopping</b> · Closed, unconsented and duplicate requests are excluded. Homeowners can stop reminders for their request. Apply email replies asking to stop manually using Pause. Separate confirmation and assignment emails are unchanged.</p></details>
<small>All times are South African Standard Time. An accepted email is a provider receipt. Delivery and replies are separate events.</small>
</main>
<dialog id="dialog"><h2 id="subject"></h2><div id="letter"></div><div class="actions"><button id="yes" class="green">Confirm</button><button id="close">Close</button></div></dialog>
<script nonce="__NONCE__">
const by=id=>document.getElementById(id);
const api="/api/admin/follow-ups";
const demo=null;
let data,section="Schedule",busy=false;
const stamp=ms=>new Intl.DateTimeFormat("en-ZA",{timeZone:"Africa/Johannesburg",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date(ms));
function node(tag,label,cls=""){
  const e=document.createElement(tag);e.textContent=label;e.className=cls;return e;
}
function button(label,fn,cls=""){const e=node("button",label,cls);e.onclick=fn;return e}
function popup(title,body,action=null,name="Confirm"){
  by("subject").textContent=title;by("letter").textContent=body;
  by("yes").hidden=!action;by("yes").textContent=name;
  by("yes").onclick=()=>{by("dialog").close();if(action)action()};
  by("dialog").showModal();
}
by("close").onclick=()=>by("dialog").close();
async function call(change){
  if(demo)return demo.run(change);
  const response=await fetch(api,change?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(change)}:{cache:"no-store"});
  const result=await response.json();
  if(!response.ok)throw new Error(result.error||"Could not complete this request.");
  return result;
}
async function load(change){
  if(busy)return; busy=true;by("msg").textContent="";by("refresh").disabled=true;
  try{
    if(change)await call(change);
    data=await call();render();
  }catch(e){by("msg").textContent=(e.message||"Could not load.")+" Refresh to verify the current state."}
  finally{busy=false;by("refresh").disabled=false}
}
by("refresh").onclick=()=>load();
by("search").oninput=()=>renderList();
const sections=["Schedule","Needs review","Paused","History"];
const tabs=sections.map(s=>{const b=button(s,()=>{section=s;renderList()});by("tabs").insertBefore(b,by("search"));return b});
function render(){
  const {settings,live,issues,tasks,flags,holds,history}=data;
  const active=!!settings.started_at;
  by("mode").className=live?"active":"";by("status").className="panel"+(live?" active":"");
  by("mode").textContent=demo?"Offline demo":live?"Live":"Preview";
  by("statusTitle").textContent=demo?"Practice with sample requests":live?"Email follow-ups are active":"Sending is off";
  by("desc").textContent=demo?"Try a draft, pause a request or review a reply. Nothing leaves this page.":live?"Only requests created since "+stamp(settings.started_at)+" are enrolled.":"The schedule models the last seven days. Activating starts with new requests only.";
  by("run").textContent=demo?"Sample time · "+stamp(demo.time()):issues.length?issues.join(" "):live?"Last successful check · "+(settings.last_run?stamp(settings.last_run):"awaiting first run"):"Check that your old messaging workflows are paused before starting.";
  const toggle=by("toggle");
  toggle.hidden=!!demo||(!active&&issues.length>0);
  toggle.textContent=active?"Pause all":"Activate for new requests";toggle.className=active?"caution":"green";
  toggle.onclick=()=>popup(active?"Pause all reminders?":"Start sending live emails?",active?"Current requests will not restart automatically. A message already in transit may still arrive.":"Confirm you have paused previous GoHighLevel workflows, checked Resend and are ready to email real recipients. Only new requests will be enrolled.",
    ()=>load({type:active?"pause":"activate",confirmed:true,previous:settings.changed_at}),active?"Pause all":"Activate");
  by("stats").replaceChildren();
  for(const [name,n] of [["Due now",tasks.filter(t=>t.ready).length],["Upcoming",tasks.filter(t=>!t.ready).length],["Needs review",flags.length],["Recent failures",history.filter(e=>e.state==="failed").length]]){
    const c=node("div","","count");c.append(node("span",name),node("b",String(n)));by("stats").append(c);
  }
  if(live&&Date.now()-Date.parse(settings.last_run||settings.started_at)>15*60000)by("msg").textContent="The worker has not checked in recently. Check Vercel Cron Jobs and function logs.";
  renderList();
}
const responseLabel={waiting:"Still waiting",finished:"Work reported complete",help:"Help requested",cancel:"No longer needs service",contacted:"Contact confirmed",underway:"Work underway"};
function renderList(){
  if(!data)return;
  const i=sections.indexOf(section);
  tabs.forEach((b,j)=>b.setAttribute("aria-pressed",String(i===j)));
  const list=by("items");list.replaceChildren();
  by("hint").textContent=["Upcoming emails · drafts show example links only. Pausing affects the whole request.","Verify the outcome in Leads before clearing a reply. This leaves job and payment records unchanged.","Recent holds · only an admin pause can be resumed here.","Most recent 100 attempts or updates · accepted means Resend received the email."][i];
  const term=by("search").value.toLowerCase().trim();
  const rows=[data.tasks,data.flags,data.holds,data.history][i].filter(r=>r.ref.toLowerCase().includes(term));
  if(!rows.length)list.append(node("p",term?"No matching references.":["No reminders scheduled.","You’re up to date.","No paused requests in this window.","No recorded attempts yet."][i],"blank"));
  rows.forEach(r=>{
    const row=node("div","","item"),ref=node("div",""),desc=node("div",""),state=node("div",""),time=node("div",""),actions=node("div","","actions");
    const name=node(demo?"strong":"a",r.ref);if(!demo)name.href="/admin/leads?lead="+encodeURIComponent(r.ref);ref.append(name);
    function tag(t,cls=""){state.append(node("span",t,"tag "+cls))}
    const pause=()=>popup("Pause "+r.ref+"?","This stops all new timed reminders on this request. A message already in transit may still arrive.",()=>load({type:"hold",id:r.id}),"Pause request");
    if(i===0){
      desc.append(node("b",r.manual?"Manual check needed":r.title),node("small",r.manual?"Admin · missing homeowner email":"To "+r.recipient));
      tag(r.ready?"Due now":"Upcoming",r.ready?"warn":"");time.textContent=stamp(r.due);
      actions.append(button("Draft",()=>popup(r.ref+" · "+r.title,r.sample)),button("Pause",pause));
    } else if(i===1){
      desc.append(node("b",responseLabel[r.answer]),node("small","Homeowner response"));tag("Review","warn");time.textContent=stamp(r.at);
      actions.append(button("Review",()=>popup(r.ref+" · "+responseLabel[r.answer],"Confirm the outcome with the homeowner. Update Leads separately. Clearing this alert may resume future checks for open requests. Completion and cancellation reports suppress further reminders.",
        ()=>load({type:"review",key:r.key}),"Mark reviewed"),"green"));
    } else if(i===2){
      desc.append(node("b",r.reason==="stop"?"Homeowner opted out":"Paused by admin"));tag("Paused");
      if(r.reason==="admin")actions.append(button("Resume",()=>popup("Resume "+r.ref+"?","Eligible reminders still within their scheduled window may go out at the next check.",()=>load({type:"resume",id:r.id}),"Resume")));
    } else {
      desc.append(node("b",r.title),node("small",r.recipient+" · "+r.attempts+" attempt"+(r.attempts===1?"":"s")));
      tag(({sent:"Accepted",retry:"Retry",failed:"Failed",sending:"In progress"})[r.state],r.state==="sent"?"good":"warn");time.append(node("small",stamp(r.at)));
      if(r.answer)time.append(node("b",responseLabel[r.answer]));if(r.reason)time.append(node("small",r.reason));
      if(!data.holds.some(h=>h.id===r.id))actions.append(button("Pause",pause));
    }
    row.append(ref,desc,state,time,actions);list.append(row);
  });
}
if(demo)demo.start();
load();
</script></body></html>
`;
