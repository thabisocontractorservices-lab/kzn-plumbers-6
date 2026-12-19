import { NextResponse } from "next/server";
import { createHash,randomBytes } from "node:crypto";
import { requireAdmin,requireSameOrigin,privateJson } from "@/lib/server-access";
import { origin,callback,cookie,opts,scope,seal } from "@/lib/growth-oauth";
export async function POST(request:Request){
  try{
    requireSameOrigin(request);
    const {user}=await requireAdmin(request);
    const client_id=process.env.GOOGLE_CLIENT_ID;
    if(request.headers.get("origin")!==origin||!client_id||!process.env.GOOGLE_CLIENT_SECRET)throw Error();
    const state=randomBytes(32).toString("base64url"),verifier=randomBytes(48).toString("base64url");
    const params=new URLSearchParams({client_id,redirect_uri:callback,scope,state,response_type:"code",access_type:"offline",prompt:"consent select_account",code_challenge_method:"S256",code_challenge:createHash("sha256").update(verifier).digest("base64url")});
    const r=NextResponse.redirect("https://accounts.google.com/o/oauth2/v2/auth?"+params,303);
    r.cookies.set(cookie,seal(JSON.stringify({state,verifier,id:user.id,until:Date.now()+600000}),"login"),opts);
    r.headers.set("Cache-Control","no-store");
    return r;
  }catch{return privateJson({error:"Check production domain, admin login, Google credentials and GROWTH_TOKEN_KEY."},403)}
}
