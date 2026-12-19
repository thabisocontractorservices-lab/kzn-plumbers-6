import {storeWeekly} from "@/lib/growth";
import {privateJson} from "@/lib/server-access";
export const dynamic="force-dynamic";
export async function GET(request:Request){
  const secret=process.env.CRON_SECRET;
  if(!secret||request.headers.get("authorization")!=="Bearer "+secret)return privateJson({error:"Unauthorized"},401);
  if(!process.env.GOOGLE_CLIENT_ID||!process.env.GOOGLE_CLIENT_SECRET)return privateJson({skipped:true});
  try{await storeWeekly();return privateJson({ok:true})}
  catch{return privateJson({error:"Weekly import failed"},503)}
}
