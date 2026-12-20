import {requireAdmin,requireSameOrigin,privateJson,accessFailure} from "@/lib/server-access";
import {snapshot,brief} from "@/lib/growth";
export async function POST(request:Request){
  try{
    requireSameOrigin(request);
    const {admin}=await requireAdmin(request);
    const body=await request.json();
    const fail=()=>privateJson({error:"Tracking unavailable. Check migration 013 and reload."},503);
    const bad=()=>privateJson({error:"Check the values and reload the current status."},400);
    if(body.action==="history"){
      const {data,error}=await admin.from("growth_weekly").select("payload").order("week",{ascending:false}).limit(8);
      return error?privateJson({error:"Weekly history unavailable"},503):privateJson(data);
    }
    if(body.action==="board"){
      const [jobs,tests]=await Promise.all([
        admin.from("leads").select("id,ref,status,service_label,area_label,created_at,growth_fees(value,rate,collected)").not("status","in","(invalid,duplicate)").order("created_at",{ascending:false}).limit(200),
        admin.from("growth_tests").select("*").order("created_at",{ascending:false}).limit(50)
      ]);
      return jobs.error||tests.error?fail():privateJson({jobs:jobs.data,tests:tests.data});
    }
    if(body.action==="propose"){
      if(typeof body.plan!=="string"||!body.plan.trim()||body.plan.length>6000||typeof body.baseline!=="string"||body.baseline.length>4000)return bad();
      const {error}=await admin.from("growth_tests").insert({plan:body.plan.trim(),baseline:body.baseline});
      return error?fail():privateJson({ok:true});
    }
    if(["approve","start","fee"].includes(body.action)){
      if(typeof body.id!=="string"||!/^[a-f0-9-]{36}$/i.test(body.id))return bad();
      const now=new Date().toISOString();
      if(body.action==="fee"){
        const {value,rate,collected}=body;
        if(![value,rate,collected].every(n=>Number.isFinite(n)&&n>=0&&n<=99999999&&Number(n.toFixed(2))===n)||!value||rate>100||
          Math.round(collected*100)>Math.round(Math.round(value*100)*Math.round(rate*100)/10000))return bad();
        const {data}=await admin.from("leads").select("id").eq("id",body.id).eq("status","completed").maybeSingle();
        if(!data)return bad();
        const {error}=await admin.from("growth_fees").upsert({lead_id:body.id,value,rate,collected,updated_at:now});
        return error?fail():privateJson({ok:true});
      }
      const t=admin.from("growth_tests");
      const q=body.action==="approve"?t.update({approved_at:now}).is("approved_at",null):t.update({started_at:now}).not("approved_at","is",null).is("started_at",null);
      const {data,error}=await q.eq("id",body.id).select("id").maybeSingle();
      return error?fail():data?privateJson({ok:true}):bad();
    }
    if(body.action==="leads"){
      const since=new Date(Date.now()-28*86400000).toISOString();
      const base=()=>admin.from("leads").select("id",{count:"exact",head:true}).gte("created_at",since);
      const [valid,completed]=await Promise.all([base().not("status","in","(invalid,duplicate)"),base().eq("status","completed")]);
      if(valid.error||completed.error)return privateJson({error:"Lead counts unavailable"},503);
      return privateJson({valid:valid.count,completed:completed.count});
    }
    if(body.action==="saved"){
      const {data,error}=await admin.from("growth_weekly").select("payload,week").order("week",{ascending:false}).limit(1).maybeSingle();
      return error||!data?privateJson({error:"No snapshot available. Check migration 011 and the weekly schedule."},404):privateJson(data.payload);
    }
    if(body.action==="sync")return syncResponse();
    if(body.action==="draft"){
      try{return privateJson({brief:await brief(body.rows)})}
      catch{return privateJson({error:"Draft unavailable. Check OpenAI settings, usage limits and row lengths."},503)}
    }
    return privateJson({error:"Unknown action"},400);
  }catch(e){return accessFailure(e)}
}
async function syncResponse(){
  try{return privateJson(await snapshot())}
  catch{return privateJson({error:"Could not read Google data. Check Search Console permissions, OAuth connection and API settings."},503)}
}
