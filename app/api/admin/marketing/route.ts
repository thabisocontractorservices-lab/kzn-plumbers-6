import { z } from "zod";
import {
  requireAdmin,
  requireSameOrigin,
  accessFailure,
  AccessError,
  privateJson,
} from "@/lib/server-access";
import { readAuthFlowJson } from "@/lib/auth-flow-input";
import { ready } from "@/lib/marketing";
import {
  business,
  check,
  preference,
  recordOpen,
  savePreferences,
  senderReady,
  sendFirst,
  stopMarketing,
} from "@/lib/marketing-server";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const id = z.string().uuid();
const topic = z.enum(["audit", "site", "reviews", "google", "repeat", "quotes"]);
const action = z.discriminatedUnion("type", [
  preference.extend({ type: z.literal("save"), id, evidence: z.string().trim().max(240) }),
  z.object({ type: z.literal("block"), id }),
  z.object({ type: z.literal("close"), id }),
  z.object({ type: z.literal("open"), id, channel: z.enum(["whatsapp", "call"]), phone: z.string(), topic }),
  z.object({
    type: z.literal("send"),
    confirmed: z.literal(true),
    targets: z
      .array(
        z.object({
          id,
          email: z.string().email(),
          revision: z.string().nullable(),
          name: z.string(),
          area: z.string(),
        }),
      )
      .min(1)
      .max(10),
    draft: z.object({
      topic,
      subject: z
        .string()
        .trim()
        .min(1)
        .max(160)
        .regex(/^[^\r\n]+$/),
      message: z.string().trim().min(1).max(2400),
      offer: z.boolean(),
    }),
  }),
]);
export async function GET(request: Request) {
  try {
    const { admin } = await requireAdmin(request);
    const page = z.coerce
      .number()
      .int()
      .min(0)
      .max(99)
      .safeParse(new URL(request.url).searchParams.get("page") || 0);
    if (!page.success) return privateJson({ error: "Invalid page." }, 400);
    const start = page.data * 250;
    const { data, error } = await admin
      .from("marketing_directory")
      .select("*")
      .order("id")
      .range(start, start + 249);
    check(error);
    return privateJson({ businesses: data, more: data?.length === 250, enabled: senderReady() });
  } catch (e) {
    return accessFailure(e);
  }
}
export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const { admin, user } = await requireAdmin(request);
    const result = action.safeParse(await readAuthFlowJson(request, 24000));
    if (!result.success)
      return privateJson({ error: "Check your selection, contact details and message." }, 400);
    const a = result.data;
    if (a.type === "send") {
      if (!senderReady()) throw new AccessError("Resend marketing is not enabled.", 409);
      if (a.draft.offer) throw new AccessError("Refresh the email checklist before sending.", 409);
      const outcomes: { id: string; state: string }[] = [];
      const started = Date.now();
      for (const target of a.targets) {
        if (Date.now() - started > 41000) break;
        const state = await sendFirst(admin, user.id, target, a.draft);
        outcomes.push({ id: target.id, state });
        if (state === "unknown" || state === "rejected") break;
        if (state === "accepted" && outcomes.length < a.targets.length)
          await new Promise((resolve) => setTimeout(resolve, 750));
      }
      return privateJson({ outcomes });
    }
    const b = await business(admin, a.id);
    if (a.type === "save") await savePreferences(admin, user.id, b, a, a.evidence);
    if (a.type === "block") await stopMarketing(admin, b.id, b.phone, b.email, user.id);
    if (a.type === "close") await recordOpen(admin, b, user.id, b.last_channel || "email", "audit", true);
    if (a.type === "open") {
      if (!ready(b, a.channel) || b.phone !== a.phone)
        throw new AccessError("Check permission and phone number again.", 409);
      await recordOpen(admin, b, user.id, a.channel, a.topic);
    }
    return privateJson({ ok: true });
  } catch (e) {
    return accessFailure(e);
  }
}
