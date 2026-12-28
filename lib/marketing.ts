import logo from "@/assets/marketing/logo.json";
// Shared by the admin editor, the email preview and the server sender.
export const topics = {
  audit: "Full marketing audit",
  site: "Website design",
  reviews: "Under 30 reviews",
  google: "Google profile",
  repeat: "Repeat business",
  quotes: "Quote enquiries",
} as const;
export type Topic = keyof typeof topics;
export type Channel = "email" | "whatsapp" | "call";
export type Business = {
  id: string;
  name: string;
  area: string;
  slug: string | null;
  raw_phone: string;
  phone: string;
  email: string;
  profile_email: string;
  allowed: Channel[];
  evidence: string;
  revision: string | null;
  reviews: number | null;
  synced: string | null;
  specialties: string[] | null;
  blocked: boolean;
  last_at: string | null;
  last_channel: Channel | null;
  last_state: string | null;
  email_at: string | null;
  email_state: string | null;
};
export type Campaign = { subject: string; message: string; topic: Topic; offer: boolean };
export const end = Date.parse("2027-01-08T17:00:00+02:00");
export const offerCopy =
  "Our New Year Special is R2,490 once off for the first 10 KZN plumbers. It covers a website of up to five pages, Google Business Profile optimisation and a reactivation campaign for up to 100 eligible past customers. Domain and hosting cost extra. Book by 8 January 2027 at 17:00 SAST, subject to availability.";
export const signature = "Thabiso Ndlovu\nKZN Plumbers  ·  060 992 2848";
const pitches: Record<Topic, [string, string, string]> = {
  audit: [
    "Can homeowners in {area} reach {business} easily?",
    "When someone in {area} needs a plumber, can they find you on Google and request a quote on WhatsApp without having to call first?",
    "On a free marketing audit call, we’ll look at what a new or updated website could do for you, check your Google Business Profile for missing details and show you how to ask past customers for honest reviews and repeat work.",
  ],
  site: [
    "A mobile-friendly website for {business}",
    "If you don’t have a website yet, or yours is out of date, customers may struggle to see what you do and where you work.",
    "We can build or refresh your site with clear service areas, photos of your work and buttons to call or WhatsApp you from any page.",
  ],
  reviews: [
    "Turn past jobs into honest Google reviews",
    "If you have fewer than 30 Google reviews, your profile might tell only a small part of the story of your work.",
    "We can help you ask eligible past customers for honest feedback and make it easy to leave a Google review using a direct link.",
  ],
  google: [
    "Help customers in {area} find {business} on Google",
    "When people search for a plumber nearby, are your services, opening hours, photos and contact details easy to find?",
    "We can check your Google Business Profile and fill in missing details so customers know whether you cover their area and how to reach you.",
  ],
  repeat: [
    "When did your past customers last hear from you?",
    "Someone you helped with a blocked drain may need a plumber again. Would they still have your number?",
    "We can help {business} invite past customers to book new work. Together we’ll choose how to reach the customers who agreed to hear from you.",
  ],
  quotes: [
    "Make it easier to request a quote from {business}",
    "When you’re on a job and can’t answer the phone, can a new customer still request a quote?",
    "We can add a clear quote form and a WhatsApp button so customers can send their suburb, a photo and a short description of the problem.",
  ],
};
const emailChecklists: Record<Topic, [string, string[]]> = {
  audit: [
    "January marketing campaign for 10 KZN plumbers",
    [
      "No website or an outdated website.",
      "Fewer than 30 Google reviews.",
      "An incomplete Google Business Profile.",
      "An active business with past customers to reconnect with.",
      "No clear way to request a quote online or via WhatsApp.",
    ],
  ],
  site: ["Website checklist", ["No website.", "An outdated website."]],
  reviews: ["Google reviews", ["Fewer than 30 Google reviews."]],
  google: [
    "Google Business Profile",
    [
      "Missing services or service areas.",
      "Outdated hours or contact details.",
      "Missing photos of recent work.",
    ],
  ],
  repeat: [
    "Previous customers",
    ["An active business with past customers to reconnect with.", "No recent contact with past customers."],
  ],
  quotes: ["Quote requests", ["No online quote form.", "No clear way to request a quote via WhatsApp."]],
};

export function template(topic: Topic, channel: Channel, follow = false): Campaign {
  if (channel === "email") {
    const [subject, lines] = emailChecklists[topic];
    const question =
      lines.length === 1 ? "Does this apply to your business?" : "Which of these apply to your business?";
    const message = [
      "Hi {business},",
      "We’re running a marketing campaign for up to 10 KZN plumbers.\nBookings close on Friday, 8 January 2027 at 5 pm (SAST).",
      question,
      lines.map((line) => "• " + line).join("\n"),
    ].join("\n\n");
    return { topic, subject, message, offer: false };
  }
  const [subject, question, benefit] = pitches[topic];
  const intro = follow ? "I’m following up on my email about a free marketing audit for {business}. " : "";
  const body =
    channel === "call"
      ? "Hi, it’s Thabiso from KZN Plumbers. " +
        intro +
        "Is now a good time for a quick chat?\n\n" +
        question +
        "\n\n" +
        benefit +
        "\n\nWhich jobs would you like more of in {area}? Would you like to book a free marketing audit call?"
      : "Hi {business} team, it’s Thabiso from KZN Plumbers. " +
        intro +
        "\n\n" +
        question +
        " " +
        benefit +
        "\n\nWould a free audit call help? Reply CALL with a good time.";
  return { topic, subject, message: body, offer: false };
}
export function fill(s: string, b: Business) {
  return s.replace(/\{(business|area)\}/g, (_, key) =>
    key === "business" ? b.name.trim() || "your business" : b.area.trim() || "KwaZulu-Natal",
  );
}
export function formatDraft(d: Campaign, b: Business) {
  return {
    subject: fill(d.subject, b)
      .replace(/[\r\n]+/g, " ")
      .trim(),
    body: fill(d.message.trim(), b) + (d.offer ? "\n\n" + offerCopy : ""),
  };
}
export function possible(b: Business, c: Channel) {
  if (c === "email") return /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(b.email);
  return (c === "whatsapp" ? /^27[6-8]\d{8}$/ : /^27[1-8]\d{8}$/).test(b.phone);
}
export function ready(b: Business, c: Channel) {
  return !b.blocked && possible(b, c) && b.allowed.includes(c) && (c !== "email" || !b.email_state);
}
export function due(b: Business, now = Date.now()) {
  return (
    !b.blocked &&
    b.email_state === "accepted" &&
    b.email_at &&
    b.last_state !== "closed" &&
    now - Date.parse(b.email_at) >= 48 * 3600000
  );
}
export function externalLink(b: Business, c: "call" | "whatsapp", body: string) {
  if (!ready(b, c)) return "";
  return c === "call"
    ? "tel:+" + b.phone
    : "https://wa.me/" + b.phone + "?text=" + encodeURIComponent(body + "\n\nReply STOP to opt out.");
}
function escape(s: string) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
export const pdfName = "KZN-Plumbers-January-2027-Offer.pdf";
export const logoContent = logo.png;
export function letter(body: string, unsubscribe: string) {
  const preview = unsubscribe === "#";
  const chat =
    "https://wa.me/27609922848?text=Hi%20Thabiso%2C%20I%27d%20like%20a%20free%20marketing%20audit.";
  const [greeting, introduction, ...rest] = body.split(/\r?\n\s*\r?\n/);
  const safe = (v: string) => escape(v).replaceAll("\n", "<br>");
  const intro = safe(introduction || "")
    .replace("up to 10 KZN plumbers.", "<strong>up to 10 KZN plumbers.</strong>")
    .replace("8 January 2027 at 5 pm (SAST).", "<strong>8 January 2027 at 5 pm (SAST).</strong>");
  const content = rest
    .map((t) =>
      t.startsWith("• ")
        ? '<ul style="list-style:none;padding:0;margin:0">' +
          t
            .split("\n")
            .map(
              (line) =>
                '<li style="padding:8px 0;border-bottom:1px solid #dae6f1"><span style="color:#00794a;font-weight:bold">✓ &nbsp;</span>' +
                escape(line.replace(/^• /, "")) +
                "</li>",
            )
            .join("") +
          "</ul>"
        : "<p><strong>" + safe(t) + "</strong></p>",
    )
    .join("");
  const note = "The attached PDF covers the services and pricing.";
  const cta = "For a free marketing audit, call or WhatsApp me.";
  const button = (link: string, label: string, color: string) =>
    '<a style="display:block;padding:12px 3px;background:' +
    color +
    ';border-radius:8px;color:#fff;text-decoration:none;text-align:center;font-weight:bold" href="' +
    (preview ? "#" : link) +
    '">' +
    label +
    "</a>";
  const html = `<div style="max-width:590px;margin:auto;font:16px/1.5 Arial,sans-serif;color:#09294a;background:#fff">
  <div style="background:#1a5fbe;color:#fff;padding:16px 5%;border-radius:12px 12px 0 0"><span style="float:right;font:bold 12px/36px Arial">JANUARY 2027</span><img src="${preview ? "data:image/png;base64," + logoContent : "cid:kzn-logo"}" width="140" alt="KZN Plumbers" style="vertical-align:middle;max-width:53%"></div>
  <div style="background:#e9f3ff;padding:21px 5%"><strong style="font-size:23px">${safe(greeting)}</strong><div style="margin-top:12px">${intro}</div></div>
  <div style="padding:4px 5% 20px">${content}<p>${note}<br><strong>${cta}</strong></p>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font:14px Arial,sans-serif"><tr><td width="49%">${button("tel:+27609922848", "Call Thabiso", "#1a5fbe")}</td><td width="2%"></td><td width="49%">${button(chat, "WhatsApp Thabiso", "#00794a")}</td></tr></table>
  <p><strong>Thabiso Ndlovu</strong><br>KZN Plumbers · 060 992 2848</p><a style="font-size:12px;color:#4b6379" href="${escape(unsubscribe)}">Unsubscribe from marketing</a></div></div>`;
  return {
    html,
    text: [
      body,
      note,
      cta,
      "Call 060 992 2848 or WhatsApp " + chat,
      signature,
      "Unsubscribe from marketing: " + unsubscribe,
    ].join("\n\n"),
  };
}
