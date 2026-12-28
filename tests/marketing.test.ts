import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  due,
  end,
  externalLink,
  formatDraft,
  letter,
  ready,
  template,
  topics,
  type Business,
  type Topic,
} from "@/lib/marketing";
import { sendFirst, senderReady } from "@/lib/marketing-server";
import { GET as unsubscribePage } from "@/app/api/marketing/unsubscribe/route";
import { POST as action } from "@/app/api/admin/marketing/route";

vi.mock("server-only", () => ({}));
const business: Business = {
  id: "d9971339-c0cf-4ab0-9479-975313ded342",
  name: "Test Plumbing",
  area: "Durban",
  specialties: null,
  slug: null,
  phone: "27820000101",
  raw_phone: "0820000101",
  email: "demo@example.test",
  profile_email: "demo@example.test",
  revision: "2026-12-01T10:00:00Z",
  allowed: ["email", "whatsapp", "call"],
  evidence: "demo only",
  blocked: false,
  reviews: null,
  synced: null,
  last_channel: null,
  last_at: null,
  last_state: null,
  email_at: null,
  email_state: null,
};
const install = () => {
  vi.useFakeTimers();
  vi.setSystemTime(end - 86400000);
  vi.stubEnv("MARKETING_EMAIL_ENABLED", "true");
  vi.stubEnv("RESEND_API_KEY", "placeholder");
  vi.stubEnv("FROM_EMAIL", "admin@example.test");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.test");
};
function database(b = business, duplicate = false) {
  const update = vi.fn(() => ({ eq: async () => ({ error: null }) }));
  const insert = vi.fn(() => ({
    select: () => ({
      single: async () =>
        duplicate
          ? { error: { code: "23505" } }
          : { data: { id: "abc", unsubscribe_token: "4b09296a-529c-4684-b92a-e3982b44f55a" }, error: null },
    }),
  }));
  const client = {
    from: (table: string) =>
      table === "marketing_directory"
        ? { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: b, error: null }) }) }) }
        : { insert, update },
  };
  return { db: client as unknown as SupabaseClient, update, insert };
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});
describe("Marketing workspace", () => {
  it("personalises each message and protects untrusted business names", () => {
    for (const t of Object.keys(topics) as Topic[]) {
      const msg = formatDraft(template(t, "email"), { ...business, name: "<a> & Plumbing" });
      expect(msg.body).not.toMatch(/\{area\}|\{business\}/);
      expect(letter(msg.body, "#").html).toContain("&lt;a&gt; &amp; Plumbing");
    }
    expect(template("reviews", "email").message).toContain("Fewer than 30");
    expect(template("repeat", "email").message).not.toContain("email campaign");
  });
  it("uses a January checklist for every email and preserves follow-up channels", () => {
    for (const topic of Object.keys(topics) as Topic[]) {
      const draft = template(topic, "email");
      const formatted = formatDraft(draft, business);
      const email = letter(formatted.body, "https://example.test/unsubscribe");
      expect(draft.offer).toBe(false);
      expect(email.html).toContain("<ul");
      expect(email.html.match(/<a /g)).toHaveLength(3);
      expect(email.text).toContain("Unsubscribe from marketing");
      expect(formatted.subject + " " + email.html + email.text).not.toMatch(
        /June|book a|we can|we’ll|reply CALL|special|R2,490/i,
      );
      expect(template(topic, "whatsapp", true).message).toContain("Reply CALL");
      expect(template(topic, "call", true).message).toContain("quick chat");
    }
  });
  it("keeps channels separate, uses correct SA deep links and enforces opt-outs", () => {
    expect(externalLink(business, "call", "")).toBe("tel:+27820000101");
    const url = new URL(externalLink(business, "whatsapp", "A & B?"));
    expect(url.pathname).toBe("/27820000101");
    expect(url.searchParams.get("text")).toBe("A & B?\n\nReply STOP to opt out.");
    expect(externalLink({ ...business, phone: "27310000101" }, "whatsapp", "test")).toBe("");
    expect(ready({ ...business, allowed: ["email"] }, "call")).toBe(false);
    for (const channel of ["call", "email", "whatsapp"] as const)
      expect(ready({ ...business, blocked: true }, channel)).toBe(false);
  });
  it("begins follow-up after 48h, skips opt-outs and ends when marked done", () => {
    const b = { ...business, email_state: "accepted", email_at: "2027-01-01T08:00:00Z" };
    const time = Date.parse("2027-01-03T08:00:00Z");
    expect(due(b, time - 1)).toBe(false);
    expect(due(b, time)).toBe(true);
    expect(due({ ...b, last_state: "closed" }, time)).toBe(false);
    expect(due({ ...b, blocked: true }, time)).toBe(false);
    expect(due({ ...b, email_state: "unknown" }, time)).toBe(false);
  });
  it("requires explicit activation and rejects cross-origin posts", async () => {
    install();
    vi.stubEnv("MARKETING_EMAIL_ENABLED", "false");
    expect(senderReady()).toBe(false);
    const response = await action(
      new Request("https://example.test/api/admin/marketing", {
        method: "POST",
        headers: { origin: "https://other.test" },
      }),
    );
    expect(response.status).toBe(403);
  });
  it("sends one separate email with unsubscribe headers, text and an HTML checklist", async () => {
    install();
    const { db, update } = database();
    const fetcher = vi.fn<(url: string, opts: RequestInit) => Promise<Response>>(async () =>
      Response.json({ id: "demo-resend-id" }),
    );
    vi.stubGlobal("fetch", fetcher);
    expect(await sendFirst(db, "admin", business, template("audit", "email"))).toBe("accepted");
    expect(update).toHaveBeenCalledWith({ state: "accepted" });
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, opts] = fetcher.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    const data = JSON.parse(String(opts.body));
    expect(data.to).toEqual([business.email]);
    expect(data.html.match(/<li /g)).toHaveLength(5);
    expect(data.text.match(/^• /gm)).toHaveLength(5);
    expect(data.subject).toBe("January marketing campaign for 10 KZN plumbers");
    expect(data.html).toContain("tel:+27609922848");
    expect(data.html).toContain("https://wa.me/27609922848");
    expect(data.html).toContain("8 January 2027 at 5 pm (SAST)");
    expect(data.attachments[0].filename).toBe("KZN-Plumbers-January-2027-Offer.pdf");
    expect(Buffer.from(data.attachments[0].content, "base64").toString("ascii", 0, 4)).toBe("%PDF");
    expect(data.attachments[1].content_id).toBe("kzn-logo");
    expect(data.html + data.text).not.toMatch(/June|R2,490/i);
    expect(data.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(data.text).toContain(data.headers["List-Unsubscribe"].slice(1, -1));
    expect(await unsubscribePage().text()).toContain('method="post"');
  });
  it("skips changed, duplicate, unsubscribed, unapproved and expired sends", async () => {
    install();
    const send = vi.fn();
    vi.stubGlobal("fetch", send);
    const draft = template("audit", "email");
    for (const b of [
      { ...business, blocked: true },
      { ...business, email: "other@example.test" },
      { ...business, allowed: [] },
      { ...business, email_state: "requested" },
      { ...business, revision: null },
    ]) {
      expect(await sendFirst(database(b).db, "admin", business, draft)).toBe("skipped");
    }
    expect(await sendFirst(database(business, true).db, "admin", business, draft)).toBe("skipped");
    vi.useFakeTimers();
    vi.setSystemTime(end);
    expect(await sendFirst(database().db, "admin", business, draft)).toBe("skipped");
    expect(await sendFirst(database().db, "admin", business, { ...draft, offer: true })).toBe("skipped");
    expect(send).not.toHaveBeenCalled();
  });
  it("never treats a provider timeout as a successful send", async () => {
    install();
    const { db, update } = database();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    expect(await sendFirst(db, "admin", business, template("site", "email"))).toBe("unknown");
    expect(update).toHaveBeenCalledWith({ state: "unknown" });
  });
});
