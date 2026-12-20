import { z } from "zod";
import { requireSameOrigin, requireAdmin, privateJson, accessFailure, AccessError } from "@/lib/server-access";
import { readAuthFlowJson } from "@/lib/auth-flow-input";
import { agreementHistory } from "@/lib/referral-server";

export async function GET(request: Request) {
  try {
    const {admin} = await requireAdmin(request);
    const p = new URL(request.url).searchParams;
    if (p.has("history")) return await agreementHistory(request);
    if (p.has("id")) {
      const id=z.string().uuid().safeParse(p.get("id"));
      if(!id.success) return privateJson({error:"Select a business."},400);
      const {data,error}=await admin.from("referral_rates").select("rate_bps").eq("plumber_id",id.data).maybeSingle();
      if(error) throw error;
      return privateJson({bps:data?.rate_bps??1000});
    }
    const {data,error}=await admin.from("referral_program").select("enabled,operator_name,basis,changed_at").eq("singleton",true).single();
    if(error || !data) throw new AccessError("Referral settings unavailable. Check migration 014.",503);
    return privateJson(data);
  } catch(error) { return accessFailure(error); }
}
const change=z.discriminatedUnion("action",[
  z.object({action:z.literal("rate"),id:z.string().uuid(),bps:z.number().int().min(0).max(10000)}),
  z.object({action:z.literal("activate"),operator:z.string().trim().min(4).max(180).regex(/^[^\r\n]+$/),basis:z.enum(["labour","invoice"]),reviewed:z.literal(true),version:z.literal("3A.1"),previous:z.string().datetime({offset:true})}),
  z.object({action:z.literal("pause"),previous:z.string().datetime({offset:true})})
]);
export async function POST(request:Request) {
  try {
    requireSameOrigin(request);
    const {admin,user}=await requireAdmin(request);
    const parsed=change.safeParse(await readAuthFlowJson(request,2048));
    if(!parsed.success) return privateJson({error:"Check the details and confirm your selection."},400);
    const c=parsed.data;
    const audit={changed_at:new Date().toISOString(),changed_by:user.id};
    if(c.action==="rate"){
      const {data}=await admin.from("plumbers").select("id").eq("id",c.id).not("profile_id","is",null).maybeSingle();
      if(!data) return privateJson({error:"Choose a claimed business."},409);
      const {error}=await admin.from("referral_rates").upsert({...audit,plumber_id:c.id,rate_bps:c.bps});
      if(error) throw error;
    } else {
      const settings=c.action==="activate"?{enabled:true,operator_name:c.operator,basis:c.basis}:{enabled:false};
      const {data,error}=await admin.from("referral_program").update({...settings,...audit}).eq("singleton",true)
        .eq("enabled",c.action==="pause").eq("changed_at",c.previous).select("singleton").maybeSingle();
      if(error) throw error;
      if(!data) return privateJson({error:"Settings changed. Reload before continuing."},409);
    }
    return privateJson({ok:true});
  } catch(error){return accessFailure(error);}
}
