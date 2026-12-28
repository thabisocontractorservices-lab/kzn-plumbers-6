import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { stopMarketing } from "@/lib/marketing-server";
export const dynamic = "force-dynamic";
function page(content: string, status = 200) {
  return new Response(
    '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Marketing preferences</title><main><h1>KZN Plumbers</h1>' +
      content +
      "</main></html>",
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        "X-Robots-Tag": "noindex",
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; form-action 'self'",
      },
    },
  );
}
// A mail scanner opening the visible link must not change preferences.
export function GET() {
  return page(
    '<form method="post"><p>Stop marketing messages from KZN Plumbers? Your free listing and job alerts stay unchanged.</p><button type="submit">Unsubscribe from marketing</button></form>',
  );
}
export async function POST(request: Request) {
  const token = z.string().uuid().safeParse(new URL(request.url).searchParams.get("token"));
  if (!token.success) return page("Invalid link.", 400);
  try {
    const db = getSupabaseAdmin();
    const { data, error } = await db
      .from("marketing_activity")
      .select("plumber_id,recipient")
      .eq("channel", "email")
      .eq("unsubscribe_token", token.data)
      .maybeSingle();
    if (error) throw error;
    if (!data?.recipient) return page("Link unavailable. Contact thabiso@kznplumbers.co.za.", 404);
    const current = await db
      .from("marketing_directory")
      .select("phone")
      .eq("id", data.plumber_id)
      .maybeSingle();
    if (current.error) throw current.error;
    await stopMarketing(db, data.plumber_id, current.data?.phone, data.recipient, null);
    return page(
      "<p>You have unsubscribed from KZN Plumbers marketing. Your listing and job alerts are unchanged.</p>",
    );
  } catch {
    return page("<p>Please try again or contact thabiso@kznplumbers.co.za.</p>", 503);
  }
}
