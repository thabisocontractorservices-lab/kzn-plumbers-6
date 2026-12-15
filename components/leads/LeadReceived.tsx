"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Copy, Loader2, MessageCircle, Users } from "lucide-react";
import { formatEstimate, getLeadUrgency, leadWhatsAppMessage, leadWhatsAppUrl } from "@/lib/leads";
import { trackOutcome } from "@/lib/outcome-events";

type Received = {
  ref: string; first_name: string; service_label: string; suburb: string; area_label: string; urgency: string;
  estimate_low: number | null; estimate_high: number | null; estimate_note: string | null;
  lead_type: string; plumbers: { name: string; accepted: boolean }[];
};

export function LeadReceived() {
  const search = useSearchParams();
  const ref = search.get("ref") || "";
  const token = search.get("t") || "";
  const duplicate = search.get("dup") === "1";
  const [lead, setLead] = useState<Received | null>(null);
  const [error, setError] = useState<string | null>(null);
  const viewed = useRef(false);
  const [copyStatus, setCopyStatus] = useState("");

  useEffect(() => {
    if (!ref || !token) { setError("We couldn't find that request."); return; }
    fetch(`/api/leads/${encodeURIComponent(ref)}?t=${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (r) => { const b = await r.json(); if (!r.ok) throw new Error(b.error || "We couldn't load your request."); return b.lead as Received; })
      .then((l) => {
        setLead(l);
        if (!viewed.current) {
          viewed.current = true;
          track("confirmation_viewed");
        }
      })
      .catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, token]);

  function track(event: "whatsapp_cta_clicked" | "confirmation_viewed") {
    const body = JSON.stringify({ t: token, event });
    // keepalive lets the request finish even though WhatsApp opens immediately.
    fetch(`/api/leads/${encodeURIComponent(ref)}/event`, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-xl">
        <p className="text-gray-700">{error}</p>
        <Link href="/get-estimate" className="btn mt-4 bg-[#087a45] text-white hover:bg-[#065e37]">Start a new request</Link>
      </div>
    );
  }
  if (!lead) return <div className="flex h-96 items-center justify-center rounded-2xl bg-white shadow-xl"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>;

  const estimate = formatEstimate(lead.estimate_low, lead.estimate_high);
  const draft = leadWhatsAppMessage(lead);
  const waUrl = leadWhatsAppUrl(draft);

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(draft);
      setCopyStatus("Message copied.");
    } catch {
      setCopyStatus("Select the message above and copy it manually.");
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl">
      <div className="bg-brand-light px-5 py-5 text-center text-brand-dark sm:px-10">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-dark">Your estimated cost</p>
        {estimate ? (
          <p className="mt-2 font-display text-4xl font-bold sm:text-5xl">{estimate}</p>
        ) : (
          <p className="mt-2 font-display text-2xl font-bold">Ask the plumber to confirm pricing</p>
        )}
        <p className="mt-2 text-sm text-brand-dark">
          For {lead.service_label.toLowerCase()} in {lead.suburb} · {getLeadUrgency(lead.urgency)?.label}
        </p>
        {lead.estimate_note && estimate && <p className="mx-auto mt-3 max-w-md text-xs text-slate-700">{lead.estimate_note}</p>}
      </div>

      <div className="space-y-5 px-4 py-6 sm:px-8">
        <div className="flex gap-3">
          <CheckCircle2 className="h-7 w-7 shrink-0 text-green-600" />
          <div>
            <h1 className="text-xl font-bold text-gray-900">{duplicate ? "We already have your request" : "Your request has been received"}</h1>
            <p className="mt-1 text-sm text-gray-600">
              {duplicate
                ? "You sent us this job recently, so we've kept your original request instead of creating a new one."
                : "We've received your plumbing request and are reviewing it so we can connect you with a suitable plumber."}
            </p>
            <p className="mt-3 inline-block rounded-lg bg-gray-100 px-3 py-1.5 text-sm">Reference: <strong className="font-mono">{lead.ref}</strong></p>
          </div>
        </div>

        <section className="rounded-xl border border-green-200 bg-green-50 p-4 sm:p-5">
          <h2 className="font-bold text-emerald-950">Let us know on WhatsApp <span className="text-sm font-normal text-emerald-800">(optional)</span></h2>
          <p className="mt-1 text-sm text-emerald-950">We already have your request. To follow up, review the message and tap Send in WhatsApp.</p>
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => { track("whatsapp_cta_clicked"); trackOutcome("kzn_whatsapp_click", { page: "estimate" }); }}
            className="btn mt-4 min-h-[52px] w-full rounded-xl bg-whatsapp px-2 text-center text-base font-bold text-[#063526] hover:bg-whatsapp-dark"
          >
            <MessageCircle aria-hidden className="h-6 w-6 shrink-0" /> WhatsApp KZN Plumbers
          </a>
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer rounded-lg border border-green-200 p-3 font-bold text-emerald-800">Preview or copy the message</summary>
            <p className="mt-2 whitespace-pre-line break-words rounded-lg bg-white p-3 text-slate-800">{draft}</p>
            <button type="button" className="mt-2 inline-flex items-center gap-2 py-2 font-bold text-brand" onClick={copyMessage}><Copy size={16} aria-hidden /> Copy message</button>
            <p role="status" className="text-emerald-900">{copyStatus}</p>
          </details>
        </section>

        {lead.plumbers.length > 0 && (
          <div className="flex gap-3 rounded-xl bg-gray-50 p-4">
            <Users className="h-5 w-5 shrink-0 text-brand" />
            <div className="text-sm text-gray-700">
              <p className="font-semibold text-gray-900">Your request lists {lead.plumbers.length === 1 ? "your chosen plumber" : `your ${lead.plumbers.length} chosen plumbers`}</p>
              <ul className="mt-1 space-y-0.5">
                {lead.plumbers.map((p) => <li key={p.name}>{p.name}{p.accepted && <span className="ml-2 font-semibold text-green-700">✓ accepted</span>}</li>)}
              </ul>
              <p className="mt-1 text-xs text-gray-500">A plumber can contact you after accepting. Please confirm timing and pricing directly.</p>
            </div>
          </div>
        )}

        <p className="text-xs italic leading-relaxed text-gray-500">
          This is an indicative estimate. Final pricing may change after the plumber assesses the job.
        </p>
        <div className="flex flex-wrap gap-3 border-t border-gray-100 pt-5 text-sm">
          <Link href="/directory#directory" className="font-semibold text-brand hover:underline">Back to the directory</Link>
          <span className="text-gray-300">·</span>
          <Link href="/get-estimate" className="font-semibold text-brand hover:underline">Request another job</Link>
        </div>
      </div>
    </div>
  );
}
