import { normaliseAreaKey } from "./directory";
import { getLeadService, getLeadUrgency, MAX_PLUMBERS_PER_LEAD, type LeadServiceKey } from "./leads";

const serviceLinks: Partial<Record<string, LeadServiceKey>> = {
  "burst-pipes": "burst_pipe", "blocked-drains": "blocked_drain", "geyser-repair": "geyser_repair",
  "bathroom-plumbing": "bathroom", "leak-detection": "leak", "solar-geyser": "solar_geyser", "gas-fitting": "gas_fitting",
};

export function initialJob(area = "", service = "", urgency = "") {
  const key = normaliseAreaKey(area);
  return {
    area: key === "durban" ? "" : key,
    service: getLeadService(service)?.key ?? getLeadService(serviceLinks[service])?.key ?? "",
    urgency: getLeadUrgency(urgency)?.key ?? "",
  };
}

export function toggleChoice(selected: string[], id: string) {
  if (selected.includes(id)) return selected.filter((item) => item !== id);
  return selected.length < MAX_PLUMBERS_PER_LEAD ? [...selected, id] : selected;
}

export type Preview = { range: { low: number; high: number } | null; note: string | null };
export type MatchCard = {
  id: string; trading_name: string; slug: string | null; area: string; photo_url: string | null;
  rating: number | null; review_count: number; verified: boolean; emergency: boolean;
  taking_work: boolean; hourly_rate: number | null;
};
export type Matches = { preferred: boolean; plumbers: MatchCard[]; serviceMatched: boolean };

async function read<T>(path: string, params: URLSearchParams, signal: AbortSignal): Promise<T> {
  const request = new AbortController();
  const abort = () => request.abort();
  if (signal.aborted) throw new Error("Lookup cancelled");
  signal.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(abort, 15000);
  try {
    const response = await fetch("/api/leads/" + path + "?" + params, { cache: "no-store", signal: request.signal });
    if (!response.ok) throw new Error("Lookup failed");
    return await response.json();
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
}

export function previewPrice(service: string, urgency: string, signal: AbortSignal) {
  return read<Preview>("estimate", new URLSearchParams({ service, urgency }), signal);
}

export async function lookupMatches(
  job: { service: string; area: string; suburb: string; urgency: string },
  requestedId: string | undefined, signal: AbortSignal,
): Promise<Matches> {
  if (requestedId) {
    const query = new URLSearchParams({ id: requestedId, service: job.service, urgency: job.urgency });
    const { plumber } = await read<{ plumber: MatchCard | null }>("plumbers", query, signal);
    if (plumber) return { preferred: true, plumbers: [plumber], serviceMatched: true };
    // A failed request must never silently redirect a profile enquiry.
    if (plumber !== null) throw new Error("Missing profile result");
  }
  const result = await read<Omit<Matches, "preferred">>("plumbers", new URLSearchParams(job), signal);
  if (!Array.isArray(result.plumbers)) throw new Error("Missing matches");
  return { preferred: false, plumbers: result.plumbers, serviceMatched: result.serviceMatched };
}
