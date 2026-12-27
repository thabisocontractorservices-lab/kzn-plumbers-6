import { z } from "zod";
import { randomBytes } from "node:crypto";
import { requireSameOrigin, privateJson, accessFailure } from "@/lib/server-access";
import { readAuthFlowJson } from "@/lib/auth-flow-input";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { digest } from "@/lib/followups";
export const dynamic="force-dynamic";
const input=z.object({
  token:z.string().regex(/^[a-f0-9]{64}$/),
  answer:z.enum(["contacted","waiting","underway","finished","help","cancel","stop"]),
}).strict();

export async function POST(request:Request) {
  try {
    requireSameOrigin(request);
    const parsed=input.safeParse(await readAuthFlowJson(request,512));
    if (!parsed.success) return privateJson({error:"Invalid response."},400);
    const {data,error}=await getSupabaseAdmin().rpc("answer_followup",{
      p_digest:digest(parsed.data.token),p_answer:parsed.data.answer,
    });
    if(error) throw error;
    return data===true ? privateJson({ok:true}) :
      privateJson({error:"This link has expired or a reply was already recorded. Please reply by email."},409);
  } catch(e) { return accessFailure(e); }
}

// No third-party assets or analytics. The capability stays out of URLs sent to the server.
export function GET() {
  const nonce=randomBytes(18).toString("base64");
  return new Response(html.replaceAll("__NONCE__",nonce),{headers:{
    "Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store",
    "X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer",
    "Content-Security-Policy":"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  }});
}

const html=String.raw`<!doctype html><html lang="en-ZA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Update your request | KZN Plumbers</title>
<style nonce="__NONCE__">
*{box-sizing:border-box}body{margin:0;background:#eff6fc;font:16px/1.55 system-ui;color:#133651}
header{background:#1459ac;color:white;font-weight:800;padding:19px 6%;letter-spacing:.05em}
main{width:min(92%,480px);margin:7vh auto;border:1px solid #d4e5f3;border-radius:22px;padding:clamp(20px,6vw,32px);background:white}
small{color:#087447;font-weight:750}h1{font-size:27px;line-height:1.2}p{color:#425d76}
button{display:block;padding:14px 15px;margin:10px auto;border-radius:11px;color:#135595;font:inherit;font-weight:650;background:white;border:1px solid #aac6df;width:100%;cursor:pointer}
button:hover{background:#edf7ff}button.primary{background:#08774e;color:white;border-color:#08774e}button:disabled{opacity:.65}button.stop{font-size:14px;text-decoration:underline;border:none;color:#4f6477}
#note{font-size:14px}#result{font-weight:600;color:#096045}
</style></head><body><header>KZN PLUMBERS</header>
<main><small>YOUR PLUMBING REQUEST</small><h1 id="title">Update your request</h1>
<p id="note">Open the link in your email to respond. You can also reply directly to our team.</p>
<div id="answers"></div><p id="result" role="status"></p><div id="stop"></div></main>
<script nonce="__NONCE__">
const by=id=>document.getElementById(id);
const match=location.hash.match(/^#(contact|progress)\/([0-9a-f]{64})$/);
if (match) {
  history.replaceState(null,"",location.pathname);
  const contact=match[1]==="contact";
  by("title").textContent=contact?"Has a plumber contacted you?":"How is the work going?";
  by("note").textContent="Choose an update for our team. This does not authorise any payments. For urgent help, contact the team directly.";
  const choices=contact?[["contacted","Yes, we’ve spoken"],["waiting","No, I’m still waiting"]]:
    [["underway","Work is underway"],["finished","The work is complete"],["help","I need help with this job"]];
  choices.push(["cancel","I no longer need a plumber"],["stop","Stop reminders for this request"]);
  function render(confirming,done) {
    by("answers").replaceChildren();by("stop").replaceChildren();
    function add(parent,text,cls,run) {
      const b=document.createElement("button");b.textContent=text;b.className=cls;b.onclick=run;by(parent).append(b);
    }
    if(confirming) {
      by("result").textContent="";
      by("note").textContent=confirming[1];
      add("answers",confirming[0]==="stop"?"Confirm stop":"Send this update","primary",async()=>{
        document.querySelectorAll("button").forEach(b=>b.disabled=true);
        try{
          const r=await fetch("/follow-up",{method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({token:match[2],answer:confirming[0]})});
          if(!r.ok) throw new Error(r.status===409?"This link has expired or was already used. Please reply by email.":"Please try again or reply by email.");
          by("title").textContent="Thank you";
          by("note").textContent=confirming[0]==="stop"?"Reminders for this request have stopped.":"Our team received your update.";
          render(null,true);
          if(confirming[0]==="stop") by("stop").replaceChildren();
        }catch(e){by("result").textContent=e.message;document.querySelectorAll("button").forEach(b=>b.disabled=false)}
      });
      add("answers","Go back","",()=>{by("note").textContent=done?"Our team received your update.":"Choose the update that fits your request.";render(null,done)});
    } else choices.forEach((choice,i)=>{
      const stop=choice[0]==="stop";
      if(!done || stop) add(stop?"stop":"answers",choice[1],stop?"stop":i?"":"primary",()=>render(choice,done));
    });
  }
  render(null,false);
}
</script></body></html>
`;
