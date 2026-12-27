import { Check, Droplets, Heater, Grid2X2, Toilet, Waves, Wrench } from "lucide-react";
import { LEAD_AREAS, LEAD_SERVICES, LEAD_URGENCIES, type LeadServiceKey } from "@/lib/leads";
import { requestSteps } from "./request-steps";

const common = [
  { key: "blocked_drain", icon: Waves }, { key: "burst_pipe", icon: Wrench },
  { key: "leak", icon: Droplets }, { key: "geyser_repair", icon: Heater },
  { key: "toilet", icon: Toilet },
] as const;
const other = LEAD_SERVICES.filter((s) => !common.some((c) => c.key === s.key));
const label = "block min-w-0 text-sm font-semibold text-slate-800";
const field = "input mt-1.5 min-h-12 min-w-0 rounded-xl bg-white text-base";

type Props = {
  area: string; suburb: string; service: string; urgency: string;
  onArea: (key: string) => void; onSuburb: (value: string) => void;
  onService: (key: LeadServiceKey) => void; onUrgency: (key: string) => void;
};

export function JobFields({ area, suburb, service, urgency, onArea, onSuburb, onService, onUrgency }: Props) {
  const extra = other.find((s) => s.key === service);
  const tile = (active: boolean) => "relative flex min-h-[74px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-xl border px-1 py-2 text-center text-[0.8rem] font-bold leading-tight transition sm:min-h-20 sm:text-sm " +
    (active ? "border-[#087a45] bg-green-50 text-emerald-900 ring-1 ring-[#087a45] [&>svg]:text-[#087a45]" : "border-slate-200 text-slate-800 hover:border-green-600 hover:bg-green-50 hover:[&>svg]:text-[#087a45]");
  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="text-xl font-bold tracking-tight sm:text-2xl">{requestSteps[0].heading}</legend>
        <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-2.5">
          {common.map(({ key, icon: Icon }) => (
            <button key={key} type="button" className={tile(service === key)} aria-pressed={service === key} onClick={() => onService(key)}>
              <Icon size={25} className="shrink-0 text-brand" aria-hidden />
              {LEAD_SERVICES.find((s) => s.key === key)?.label}
              {service === key && <Check aria-hidden size={12} className="absolute right-1 top-1" />}
            </button>
          ))}
          <label className={tile(Boolean(extra)) + " focus-within:ring-2 focus-within:ring-brand"}>
            <Grid2X2 size={25} className="shrink-0 text-brand" aria-hidden />
            <span>{extra?.label ?? "More jobs"}</span>
            <select aria-label="More plumbing jobs" value={extra?.key ?? ""} onChange={(event) => {
              const choice = other.find((s) => s.key === event.target.value);
              if (choice) onService(choice.key);
            }} className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
              <option value="" disabled>More jobs</option>
              {other.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </label>
        </div>
      </fieldset>
      <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
        <label className={label}>Area
          <select required className={field} value={area} onChange={(e) => onArea(e.target.value)}>
            <option value="">Select area</option>
            {LEAD_AREAS.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
          </select>
        </label>
        <label className={label}>Suburb
          <input required minLength={2} maxLength={80} className={field} value={suburb} onChange={(e) => onSuburb(e.target.value)} placeholder="e.g. Glenashley" autoComplete="address-level3" />
        </label>
      </div>
      <label className={label}>When do you need help?
        <select required className={field} value={urgency} onChange={(e) => onUrgency(e.target.value)}>
          <option value="">Select timing</option>
          {LEAD_URGENCIES.map((u) => <option key={u.key} value={u.key}>{u.label}</option>)}
        </select>
      </label>
      {urgency === "emergency" && <p className="rounded-lg bg-orange-50 p-3 text-sm text-orange-950">We flag urgent requests. A plumber still needs to confirm availability and arrival time.</p>}
    </div>
  );
}
