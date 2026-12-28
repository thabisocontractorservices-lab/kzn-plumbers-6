import { readFile } from "node:fs/promises";
import path from "node:path";
import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AccessError, isMissingSchema } from "@/lib/server-access";
import {
  end,
  formatDraft,
  letter,
  pdfName,
  logoContent,
  possible,
  ready,
  type Business,
  type Campaign,
  type Channel,
} from "@/lib/marketing";
import { SUPPORT_EMAIL } from "@/lib/site";

export const preference = z.object({
  revision: z.string().nullable(),
  phone: z.string().max(16),
  email: z.string().trim().toLowerCase().max(254),
  allowed: z.array(z.enum(["email", "whatsapp", "call"])).max(3),
});
export function check(error: { code?: string; message?: string } | null) {
  if (!error) return;
  if (isMissingSchema(error))
    throw new AccessError("Set up the private marketing tables with migration 016 first.", 503);
  if (error.code === "23505")
    throw new AccessError("This record already exists. Refresh before continuing.", 409);
  throw new AccessError("Marketing records are unavailable. Refresh to check the latest status.", 503);
}
export async function business(db: SupabaseClient, id: string): Promise<Business> {
  const { data, error } = await db.from("marketing_directory").select("*").eq("id", id).maybeSingle();
  check(error);
  if (!data) throw new AccessError("Published business not found.", 404);
  return data;
}
export async function savePreferences(
  db: SupabaseClient,
  actor: string,
  b: Business,
  p: z.infer<typeof preference>,
  source: string,
) {
  const email = p.email || b.profile_email;
  if (b.blocked) throw new AccessError("Marketing is blocked for this contact.", 409);
  if (p.revision !== b.revision || p.phone !== b.phone)
    throw new AccessError("Details changed. Please refresh.", 409);
  if (
    (email && !z.string().email().safeParse(email).success) ||
    p.allowed.some((c) => !possible({ ...b, email }, c))
  )
    throw new AccessError("Check the contact details for each selected channel.", 400);
  if (p.allowed.length && source.trim().length < 5)
    throw new AccessError("Record when and how the plumber opted in.", 400);
  const values = {
    plumber_id: b.id,
    business_email: email === b.profile_email ? null : email || null,
    allowed: [...new Set(p.allowed)],
    for_phone: b.phone,
    for_email: email,
    evidence: source.trim(),
    updated_by: actor,
    updated_at: new Date().toISOString(),
  };
  const table = db.from("marketing_preferences");
  const q = b.revision
    ? table.update(values).eq("plumber_id", b.id).eq("updated_at", b.revision)
    : table.insert(values);
  const { data, error } = await q.select("plumber_id").maybeSingle();
  check(error);
  if (!data) throw new AccessError("Another change was saved first. Refresh and review.", 409);
}
export function senderReady() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "";
  return Boolean(
    process.env.MARKETING_EMAIL_ENABLED === "true" &&
    process.env.RESEND_API_KEY &&
    process.env.FROM_EMAIL &&
    /^https:\/\/[a-z0-9.-]+\/?$/i.test(base),
  );
}
export async function stopMarketing(
  db: SupabaseClient,
  id: string,
  phone: string | null,
  email: string | null,
  actor: string | null,
) {
  const { error } = await db
    .from("marketing_blocks")
    .insert({ plumber_id: id, phone: phone || null, email: email || null, recorded_by: actor });
  if (error?.code !== "23505") check(error);
}
export async function recordOpen(
  db: SupabaseClient,
  b: Business,
  actor: string,
  channel: Channel,
  topic: string,
  closed = false,
) {
  const { error } = await db.from("marketing_activity").insert({
    plumber_id: b.id,
    actor,
    channel,
    topic,
    state: closed ? "closed" : channel === "call" ? "dialler" : "chat",
  });
  check(error);
}
export async function sendFirst(
  db: SupabaseClient,
  actor: string,
  target: { id: string; email: string; revision: string | null; name: string; area: string },
  draft: Campaign,
) {
  if (!senderReady()) throw new AccessError("Resend marketing is switched off or not configured.", 409);
  const b = await business(db, target.id);
  if (
    !ready(b, "email") ||
    b.email !== target.email ||
    b.name !== target.name ||
    b.area !== target.area ||
    b.revision !== target.revision ||
    !z.string().email().safeParse(b.email).success
  )
    return "skipped";
  const { subject, body } = formatDraft(draft, b);
  if (!subject || subject.length > 350 || !body || draft.offer || Date.now() >= end) return "skipped";
  const pdf = await readFile(
    path.join(process.cwd(), "assets/marketing/KZN-Plumbers-January-2027-Offer.pdf"),
  );
  // One introduction per recipient for this campaign, even across duplicate listings and simultaneous admins.
  const key = "audit-2027-" + createHash("sha256").update(b.email).digest("hex");
  const log = db.from("marketing_activity");
  const { data: row, error } = await log
    .insert({
      plumber_id: b.id,
      actor,
      channel: "email",
      topic: draft.topic,
      state: "requested",
      request_key: key,
      recipient: b.email,
    })
    .select("id,unsubscribe_token")
    .single();
  if (error?.code === "23505") return "skipped";
  check(error);
  if (!row) throw new AccessError("Could not reserve this send.", 503);
  const unsubscribe =
    process.env.NEXT_PUBLIC_SITE_URL!.replace(/\/$/, "") +
    "/api/marketing/unsubscribe?token=" +
    row.unsubscribe_token;
  let state = "unknown";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(6000),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + process.env.RESEND_API_KEY,
        "Idempotency-Key": key,
      },
      body: JSON.stringify({
        from: process.env.FROM_EMAIL,
        to: [b.email],
        reply_to: SUPPORT_EMAIL,
        subject,
        ...letter(body, unsubscribe),
        attachments: [
          { filename: pdfName, content: pdf.toString("base64"), content_type: "application/pdf" },
          {
            filename: "KZNLogo.png",
            content: logoContent,
            content_type: "image/png",
            content_id: "kzn-logo",
          },
        ],
        headers: {
          "List-Unsubscribe": "<" + unsubscribe + ">",
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      }),
    });
    if (response.ok && (await response.json()).id) state = "accepted";
    else if (response.status >= 400 && response.status < 500 && ![408, 409].includes(response.status))
      state = "rejected";
  } catch {
    /* A transport failure may have occurred after acceptance. Never auto-retry. */
  }
  const result = await db
    .from("marketing_activity")
    .update({ state, ...(state === "rejected" ? { request_key: null } : {}) })
    .eq("id", row.id);
  if (result.error) return "unknown";
  return state;
}
