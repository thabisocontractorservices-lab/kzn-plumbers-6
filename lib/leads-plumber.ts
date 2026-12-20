import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { AccessError, requireUser } from "@/lib/server-access";
import { isLeadSchemaMissing } from "@/lib/leads-server";

export const OPEN_ASSIGNMENT = ["offered", "notified", "viewed"];
export const ACCEPTED_ASSIGNMENT = ["accepted", "contacted", "quoted", "won", "lost"];

export async function requireLeadPlumber(request: Request) {
  const user = await requireUser(request);
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.from("plumbers").select("id, trading_name").eq("profile_id", user.id).maybeSingle();
  if (error) throw new AccessError("Could not load your business. Please try again.", 503);
  if (!data) throw new AccessError("Only plumbers with a claimed business can see job leads.", 403);
  return { user, plumber: data as { id: string; trading_name: string }, admin };
}

const SUMMARY = "id,ref,lead_type,status,service_label,area_label,urgency,estimate_low,estimate_high,created_at";
const CONTACT = "suburb,postcode,description,photo_paths,first_name,last_name,phone,whatsapp,email";

export async function loadPlumberAssignment(assignmentId: string, plumberId: string, userId: string) {
  const admin = getSupabaseAdmin();
  const { data: a, error } = await admin.from("lead_assignments")
    .select("id,lead_id,status,job_value,accepted_at,referral_offer")
    .eq("id", assignmentId).eq("plumber_id", plumberId).maybeSingle();
  if (error) { if (isLeadSchemaMissing(error)) throw new AccessError("Lead access unavailable. Check migration 014.",503); throw new AccessError("Could not load this job.",503); }
  if (!a || a.status === "removed") throw new AccessError("Job not found.", 404);
  const accepted = ACCEPTED_ASSIGNMENT.includes(a.status);
  if (accepted && a.referral_offer !== null) {
    const signed = await admin.from("referral_acceptances").select("assignment_id")
      .eq("assignment_id",a.id).eq("plumber_id",plumberId).eq("signed_by",userId).maybeSingle();
    if(signed.error || !signed.data) throw new AccessError("A matching agreement is required. Contact KZN Plumbers.",403);
  }
  const reveal = accepted && a.status !== "lost";
  const {data: lead,error: failed} = await admin.from("leads")
    .select(reveal ? SUMMARY+","+CONTACT : SUMMARY).eq("id",a.lead_id)
    .eq("consent_share",true).not("status","in","(invalid,duplicate)").maybeSingle();
  if(failed || !lead) throw new AccessError("This request is unavailable.",404);
  return { assignment:a, lead:lead as unknown as Record<string,unknown> & {id:string;ref:string;status:string;photo_paths?:string[]},accepted };
}
