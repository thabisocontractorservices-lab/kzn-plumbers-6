import type { NextRequest } from "next/server";
import { getLeadService, getLeadUrgency } from "@/lib/leads";
import { readLeadEstimate } from "@/lib/leads-server";
import { accessFailure, privateJson } from "@/lib/server-access";

export const dynamic = "force-dynamic";

// Read-only preview. No contact information, lead creation or notifications.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const service = getLeadService(params.get("service"));
  const urgency = getLeadUrgency(params.get("urgency"));
  if (!service || !urgency) return privateJson({ error: "Choose a job and timing." }, 400);
  try {
    return privateJson(await readLeadEstimate(service.key, urgency.key));
  } catch (error) {
    return accessFailure(error);
  }
}
