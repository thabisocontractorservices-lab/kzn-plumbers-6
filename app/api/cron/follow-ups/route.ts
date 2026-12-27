import { privateJson } from "@/lib/server-access";
import { tick } from "@/lib/followups";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function GET(request:Request) {
  const secret=process.env.CRON_SECRET;
  if(!secret || secret.length<16 || request.headers.get("authorization")!=="Bearer "+secret)
    return privateJson({error:"Unauthorised"},401);
  try { return privateJson(await tick()); }
  catch { return privateJson({error:"Check follow-up settings and delivery history."},503); }
}
