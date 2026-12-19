import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export const origin="https://www.kznplumbers.co.za";
export const callback=origin+"/api/admin/growth/google/callback";
export const scope="https://www.googleapis.com/auth/webmasters.readonly";
export const cookie="__Host-growth";
export const opts={httpOnly:true,secure:true,sameSite:"lax" as const,path:"/",maxAge:600};

function key(){
  const k=process.env.GROWTH_TOKEN_KEY||"";
  if(!/^[a-f0-9]{64}$/i.test(k))throw Error("Missing token key");
  return Buffer.from(k,"hex");
}
export function seal(value:string,purpose:string){
  const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",key(),iv);
  cipher.setAAD(Buffer.from(purpose));
  const body=Buffer.concat([cipher.update(value,"utf8"),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),body]).toString("base64url");
}
export function open(value:string,purpose:string){
  const b=Buffer.from(value,"base64url");
  const d=createDecipheriv("aes-256-gcm",key(),b.subarray(0,12));
  d.setAAD(Buffer.from(purpose));
  d.setAuthTag(b.subarray(12,28));
  return Buffer.concat([d.update(b.subarray(28)),d.final()]).toString("utf8");
}
export async function exchange(fields:Record<string,string>){
  const client_id=process.env.GOOGLE_CLIENT_ID,client_secret=process.env.GOOGLE_CLIENT_SECRET;
  if(!client_id||!client_secret)throw Error("Missing client");
  const r=await fetch("https://oauth2.googleapis.com/token",{method:"POST",cache:"no-store",signal:AbortSignal.timeout(15000),
    body:new URLSearchParams({...fields,client_id,client_secret})});
  if(!r.ok)throw Error("Reconnect Google");
  const t=await r.json();
  if(!t.access_token||(t.scope&&t.scope!==scope))throw Error("Check consent");
  return t;
}
export async function accessToken(){
  const {data,error}=await getSupabaseAdmin().from("growth_google").select("encrypted").eq("id",1).single();
  if(error||!data)throw Error("Connect Google");
  const result=await exchange({grant_type:"refresh_token",refresh_token:open(data.encrypted,"refresh")});
  if(result.refresh_token){
    const {error:failure}=await getSupabaseAdmin().from("growth_google").update({encrypted:seal(result.refresh_token,"refresh")}).eq("id",1).eq("encrypted",data.encrypted);
    if(failure)throw Error("Refresh failed");
  }
  return result.access_token as string;
}
