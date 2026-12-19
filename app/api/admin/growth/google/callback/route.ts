import { NextResponse,type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/server-access";
import { origin,callback,cookie,opts,open,seal,exchange } from "@/lib/growth-oauth";
export async function GET(request:NextRequest){
  let status="failed";
  try{
    const {user,admin}=await requireAdmin(request);
    const saved=JSON.parse(open(request.cookies.get(cookie)?.value||"","login"));
    const q=request.nextUrl.searchParams,code=q.get("code");
    if(!code||saved.id!==user.id||saved.until<Date.now()||saved.state!==q.get("state"))throw Error();
    const t=await exchange({grant_type:"authorization_code",redirect_uri:callback,code,code_verifier:saved.verifier});
    if(!t.refresh_token)throw Error();
    const check=await fetch("https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Akznplumbers.co.za",{headers:{Authorization:"Bearer "+t.access_token},cache:"no-store",signal:AbortSignal.timeout(12000)});
    if(!check.ok||(await check.json()).permissionLevel!=="siteOwner")throw Error();
    const {error}=await admin.from("growth_google").upsert({id:1,encrypted:seal(t.refresh_token,"refresh")});
    if(error)throw Error();
    status="connected";
  }catch{status="failed"}
  const r=NextResponse.redirect(origin+"/admin/growth?google="+status,303);
  r.cookies.set(cookie,"",{...opts,maxAge:0});
  r.headers.set("Cache-Control","no-store");
  r.headers.set("Referrer-Policy","no-referrer");
  return r;
}
