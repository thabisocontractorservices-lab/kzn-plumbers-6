import { z } from "zod";
import { requireSameOrigin, requireAdmin, privateJson, accessFailure, AccessError } from "@/lib/server-access";
import { readAuthFlowJson } from "@/lib/auth-flow-input";
import { blockers,board } from "@/lib/followups";

export const dynamic="force-dynamic";
export async function GET(request:Request) {
  try {
    await requireAdmin(request);
    return privateJson(await board());
  } catch (e) { return accessFailure(e); }
}

const action=z.discriminatedUnion("type",[
  z.object({type:z.literal("activate"),previous:z.string().datetime({offset:true}),confirmed:z.literal(true)}),
  z.object({type:z.literal("pause"),previous:z.string().datetime({offset:true})}),
  z.object({type:z.literal("hold"),id:z.string().uuid()}),
  z.object({type:z.literal("resume"),id:z.string().uuid()}),
  z.object({type:z.literal("review"),key:z.string().max(80).regex(/^(contact|progress):[a-f0-9-]{36}$/)}),
]);
export async function POST(request:Request) {
  try {
    requireSameOrigin(request);
    const {admin,user}=await requireAdmin(request);
    const parsed=action.safeParse(await readAuthFlowJson(request,2048));
    if(!parsed.success) return privateJson({error:"Check your selection."},400);
    const c=parsed.data,now=new Date().toISOString();
    const conflict=new AccessError("The record changed. Refresh the list and check again.",409);
    if(c.type==="activate"||c.type==="pause") {
      if(c.type==="activate" && blockers().length) throw new AccessError("Sending is disabled. Check the settings.",409);
      let edit=admin.from("followup_control").update({started_at:c.type==="activate"?now:null,
        changed_at:now,changed_by:user.id,last_run:null}).eq("singleton",true).eq("changed_at",c.previous);
      edit=c.type==="activate" ? edit.is("started_at",null) : edit.not("started_at","is",null);
      const result=await edit.select("singleton").maybeSingle();
      if(result.error||!result.data) throw conflict;
    } else if(c.type==="review") {
      const result=await admin.from("followup_log").update({reviewed_at:now,reviewed_by:user.id})
        .eq("key",c.key).in("answer",["waiting","finished","help","cancel"]).is("reviewed_at",null).select("key").maybeSingle();
      if(result.error||!result.data) throw conflict;
    } else {
      // A resume cannot remove a homeowner opt-out, even if STOP arrived concurrently.
      const table=admin.from("followup_pauses");
      const op=c.type==="hold" ? table.insert({lead_id:c.id,reason:"admin"}) :
        table.delete().eq("lead_id",c.id).eq("reason","admin");
      const result=await op.select("lead_id").maybeSingle();
      if(result.error||!result.data) throw conflict;
    }
    return privateJson({ok:true});
  } catch(e) { return accessFailure(e); }
}
