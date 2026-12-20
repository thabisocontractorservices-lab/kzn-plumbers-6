import "server-only";
import { createHash } from "node:crypto";
import { AccessError, privateJson } from "@/lib/server-access";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { terms, validOffer, type Disclosure, type ReferralOffer } from "@/lib/referral";

export function disclose(raw: ReferralOffer, business: string, id: string, ref: string): Disclosure {
  if (!validOffer(raw)) throw new AccessError("This offer needs review. Contact KZN Plumbers.",409);
  const text = terms(raw);
  const revision = createHash("sha256").update(JSON.stringify([business,id,ref,text])).digest("hex");
  return { offer: raw, business, text, revision };
}

export async function agreementHistory(request: Request, owner?: { businessId: string; userId: string }) {
  const query = new URL(request.url).searchParams;
  const page = Number(query.get("page") || 0);
  const ref = query.get("ref")?.trim().toUpperCase();
  if (!Number.isSafeInteger(page) || page < 0 || page > 100000 || (ref && !/^KZN-\d{1,12}$/.test(ref)))
    return privateJson({error:"Use a job reference such as KZN-1022."},400);
  const admin = getSupabaseAdmin();
  let q = admin.from("referral_acceptances")
    .select("assignment_id,lead_ref,business,representative,accepted_at,offer,agreement")
    .order("accepted_at",{ascending:false}).order("assignment_id");
  if (owner) q=q.eq("plumber_id",owner.businessId).eq("signed_by",owner.userId);
  if (ref) q=q.eq("lead_ref",ref);
  const {data,error} = await q.range(page*20,page*20+20);
  if (error || !data) throw new AccessError("Agreement records unavailable. Check migration 014.",503);
  return privateJson({records:data.slice(0,20),more:data.length>20});
}
