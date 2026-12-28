import {
  requireUser,
  requireSameOrigin,
  accessFailure,
  AccessError,
  privateJson,
} from "@/lib/server-access";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { business, check, preference, savePreferences } from "@/lib/marketing-server";
import { readAuthFlowJson } from "@/lib/auth-flow-input";
import { possible } from "@/lib/marketing";
export const dynamic = "force-dynamic";
async function owner(request: Request) {
  const user = await requireUser(request);
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.from("plumbers").select("id").eq("profile_id", user.id).maybeSingle();
  check(error);
  if (!data) throw new AccessError("No linked listing.", 404);
  const b = await business(admin, data.id);
  // The owner can only grant access for their own confirmed email. Never return
  // a separate private contact, staff evidence, or the contact activity log.
  if (!user.email || b.email !== user.email.trim().toLowerCase() || b.email !== b.profile_email || b.blocked)
    throw new AccessError("Preferences unavailable for this address.", 403);
  return { admin, user, b };
}
export async function GET(request: Request) {
  try {
    const { b } = await owner(request);
    return privateJson({
      email: b.email,
      phone: b.phone,
      allowed: b.allowed,
      revision: b.revision,
      mobile: possible(b, "whatsapp"),
    });
  } catch (e) {
    return accessFailure(e);
  }
}
export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const { admin, user, b } = await owner(request);
    const p = preference.safeParse(await readAuthFlowJson(request, 2048));
    if (!p.success || p.data.email !== b.email || p.data.phone !== b.phone)
      return privateJson({ error: "Refresh and check your contact details." }, 409);
    await savePreferences(
      admin,
      user.id,
      b,
      p.data,
      "Plumber dashboard · marketing preferences · " + new Date().toISOString(),
    );
    return privateJson({ ok: true });
  } catch (e) {
    return accessFailure(e);
  }
}
