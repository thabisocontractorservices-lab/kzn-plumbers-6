import {requireAdmin,requireSameOrigin,privateJson,accessFailure} from "@/lib/server-access";
import {snapshot,brief} from "@/lib/growth";
export async function POST(request:Request){
  try{
    requireSameOrigin(request);
    const {admin}=await requireAdmin(request);
    const body=await request.json();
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
