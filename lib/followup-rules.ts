// Pure scheduling rules shared by the preview, production worker and tests.
export const MINUTE = 60000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
export const titles = {
  urgent: "Emergency offer unanswered", unclaimed: "No plumber has accepted",
  contact: "Has a plumber been in touch?", quote: "Quote update needed",
  progress: "How is the job going?", review: "Homeowner needs a review",
};
export type Stage = keyof typeof titles;
export type Role = "admin" | "plumber" | "homeowner";
export type Assignment = {
  id: string; plumber_id: string; status: string; notified_at: string | null;
  accepted_at: string | null; quoted_at: string | null;
};
export type Entry = {
  key: string; lead_id: string; stage: Stage; recipient: Role; state: "sending"|"retry"|"sent"|"failed";
  attempts: number; next_at: string; first_at: string; updated_at: string; reason: string | null;
  answer: string | null; answered_at: string | null; reviewed_at: string | null;
};
export type Lead = {
  id: string; ref: string; status: string; urgency: string; created_at: string;
  consent_share: boolean; duplicate_of: string | null; email: string | null; quality_tags: string[];
  assignments: Assignment[]; hold: {reason: "admin" | "stop"} | null; log: Entry[];
};
export type Task = {
  key: string; stage: Stage; role: Role; due: number; until: number;
  assignment?: Assignment; review?: Entry; manual: boolean; instant: boolean;
};

const here = (ms:number) => new Date(ms + 2 * HOUR); // SAST, UTC+2 all year
export function daytime(ms:number) {
  const hour = here(ms).getUTCHours();
  if (hour >= 8 && hour < 18) return ms;
  const next = here(ms + (hour >= 18 ? DAY : 0));
  return next.setUTCHours(8,0,0,0) - 2 * HOUR;
}
export function validEmail(value?:string|null): value is string {
  return !!value && value.length <= 254 && /^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:"]+$/.test(value);
}
export function eligible(lead: Lead) {
  return lead.consent_share === true && !lead.duplicate_of &&
    !lead.quality_tags.some(t => ["spam","suspected_spam","spam_suspected","invalid","duplicate","do_not_contact","opted_out","homeowner_cancelled","job_completed_confirmed"].includes(t)) &&
    ["new","qualified","matched","sent","accepted","contacted","quoted","won"].includes(lead.status);
}
export function plan(lead: Lead, now: number, from: number): Task[] {
  const born = Date.parse(lead.created_at);
  if (!(born >= from && born <= now && now < born + 7 * DAY) || !eligible(lead) || lead.hold) return [];
  const tasks: Task[] = [];
  function add(stage:Stage, recipient:Role, when:number, assignment?:Assignment, review?:Entry) {
    const instant = stage === "urgent" || stage === "review" || (stage === "unclaimed" && lead.urgency === "emergency");
    const due = instant ? when : daytime(when);
    const deadline = stage === "urgent" ? born + 30 * MINUTE : due + (stage==="unclaimed" && instant ? HOUR : DAY);
    const until = Math.min(born + 7 * DAY, deadline);
    if (!(now < until && due < until)) return;
    const key = stage + ":" + (assignment?.id ?? review?.key ?? lead.id);
    const previous = lead.log.find(x => x.key === key);
    if (previous && (["sent","failed"].includes(previous.state) || previous.attempts >= 3 ||
        now >= Date.parse(previous.first_at) + 23 * HOUR)) return;
    const manual = recipient === "homeowner" && !validEmail(lead.email);
    const retry = previous ? Date.parse(previous.next_at) : 0;
    const runAt = instant ? Math.max(retry,due) : daytime(Math.max(retry,due));
    if (runAt < until) tasks.push({key,stage,role:manual ? "admin" : recipient,manual,instant,due:runAt,until,assignment,review});
  }
  const flagged = lead.log.filter(e => e.answer && ["waiting","finished","cancel","help"].includes(e.answer));
  for (const e of flagged) {
    if (!e.reviewed_at && e.answered_at) add("review","admin",Date.parse(e.answered_at),undefined,e);
  }
  if (flagged.some(e => !e.reviewed_at || e.answer==="finished" || e.answer==="cancel")) return tasks;
  const active = lead.assignments.filter(a => ["accepted","contacted","quoted","won"].includes(a.status));
  const won = lead.status==="won" || active.some(a => a.status==="won");
  const quoted = won || lead.status==="quoted" || active.some(a => a.status==="quoted" || !!a.quoted_at);
  const contacted = quoted || lead.quality_tags.includes("customer_confirmed") || lead.status==="contacted" || active.some(a=>a.status==="contacted") ||
    lead.log.some(e => e.answer==="contacted");
  const matched = contacted || lead.status==="accepted" || active.length>0;
  if (!matched) {
    if (lead.urgency==="emergency") {
      for (const a of lead.assignments) {
        if (a.notified_at && ["notified","viewed"].includes(a.status) && !a.accepted_at &&
            Date.parse(a.notified_at) < born + 15 * MINUTE)
          add("urgent","plumber",Date.parse(a.notified_at)+15*MINUTE,a);
      }
    }
    add("unclaimed","admin",born+(lead.urgency==="emergency"?30*MINUTE:2*HOUR));
  }
  if (!contacted) add("contact","homeowner",born+DAY);
  if (!quoted) {
    for (const a of active) {
      if (a.accepted_at && ["accepted","contacted"].includes(a.status) && !a.quoted_at)
        add("quote","plumber",Date.parse(a.accepted_at)+2*DAY,a);
    }
  }
  if (matched) add("progress","homeowner",born+5*DAY);
  return tasks;
}

export function ready(t:Task,now:number) {
  return now >= t.due && now < t.until &&
    (t.instant || daytime(now)===now);
}
export function message(task:Task,ref:string,site:string,token:string) {
  const title = titles[task.stage];
  const link = task.role==="homeowner" ? site+"/follow-up#"+task.stage+"/"+token :
    task.role==="plumber" ? site+"/dashboard/leads/"+task.assignment!.id :
    site+"/admin/leads?lead="+encodeURIComponent(ref);
  const body = task.manual ? "No usable homeowner email. Please check in manually and record the outcome in Leads." : {
    urgent: "An emergency request is awaiting a response. Sign in and accept only if you can help, or decline so another plumber can be contacted.",
    unclaimed: "Nobody has accepted this request yet. Check the assignments and contact an available plumber or the homeowner.",
    contact: "Has a plumber contacted you about your request? Tell us if you are still waiting so our team can follow up.",
    quote: "Please update the job in your dashboard. If you sent a quote outside KZN Plumbers, record that you sent it. If you need help, reply to this email.",
    progress: "Is work still underway, complete, or do you need help? Your update goes to our team for review. It does not approve charges or release money.",
    review: "The homeowner selected “"+(task.review?.answer ?? "")+"”. Check their update in Follow-ups and verify the outcome before changing the job.",
  }[task.stage];
  const footer = task.role==="homeowner" ? "Use the link to respond or stop these reminders for this request. It expires in 7 days. You can also reply STOP to our team." :
    task.role==="plumber" ? "Reply to our team if you no longer want reminders for this request." : "Please check the current status before acting.";
  return {subject:ref+" · "+(task.manual?"Manual check needed":title),
    text:["KZN Plumbers  /  "+ref,body,task.role==="homeowner" ? "Send an update or stop reminders" : "Open request",link,footer,"KZN Plumbers"].join("\n\n")};
}
