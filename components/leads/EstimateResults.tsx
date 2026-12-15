import Link from "next/link";
import { BadgeCheck, Check, Loader2, Star } from "lucide-react";
import { formatEstimate, formatRandWhole, MAX_PLUMBERS_PER_LEAD } from "@/lib/leads";
import type { MatchCard, Matches, Preview } from "@/lib/estimate-flow";

export function PriceGuide({ price, retry }: { price: Preview | null | "error"; retry: () => void }) {
  return (
    <div className="rounded-xl bg-brand-light p-4 text-brand-dark" aria-live="polite">
      <p className="text-xs font-bold uppercase tracking-widest">Estimated cost</p>
      {!price ? <p className="mt-1 text-sm">Checking prices…</p> : price === "error" ? (
        <p className="mt-1 text-sm">We couldn’t load a price. You can still request a quote. <button type="button" className="font-bold underline" onClick={retry}>Retry price</button></p>
      ) : price.range ? (
        <>
          <p className="text-3xl font-bold tracking-tight">{formatEstimate(price.range.low, price.range.high)}</p>
          {price.note && <p className="mt-1 text-sm">{price.note}</p>}
          <p className="mt-2 text-xs">Based on job type and timing. Confirm the total, including parts and call-out fees, with the plumber.</p>
        </>
      ) : <p className="mt-1 text-sm">A plumber needs to assess this job before giving a price. You can still request a quote.</p>}
    </div>
  );
}

type Props = {
  result: Matches | null | "error"; fromProfile: boolean; selected: string[];
  assisted: boolean; allowFallback: boolean; toggle: (id: string) => void;
  onAssist: (checked: boolean) => void; onFallback: (checked: boolean) => void; retry: () => void;
};

export function PlumberChoices({ result, fromProfile, selected, assisted, allowFallback, toggle, onAssist, onFallback, retry }: Props) {
  const mode = !fromProfile || (result && result !== "error" && !result.preferred);
  const choices = mode && (
    <fieldset className="mb-5 min-w-0 space-y-3">
      <legend className="text-xl font-bold">How would you like to find a plumber?</legend>
      {([true, false] as const).map((auto) => (
        <label key={String(auto)} className={"flex cursor-pointer items-start gap-3 rounded-xl border p-4 " +
          (auto === assisted ? "border-green-700 bg-green-50 ring-1 ring-green-700" : "border-slate-300")}>
          <input name="matching" type="radio" checked={auto === assisted} onChange={() => onAssist(auto)} className="mt-1 h-5 w-5 shrink-0 accent-green-700" />
          <span><strong>{auto ? "Find a plumber for me" : "Let me choose"}</strong>
            {auto && <span className="ml-2 inline-block rounded-full bg-green-100 px-2 py-1 text-xs font-bold text-green-900">Recommended</span>}
            <span className="mt-1 block text-sm text-slate-600">{auto ? "KZN Plumbers will look for a match based on your job and area." : "Compare local plumbers and select up to three."}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
  if (assisted) return <>{choices}</>;
  return <>{choices}<ManualChoices result={result} fromProfile={fromProfile} selected={selected} allowFallback={allowFallback} toggle={toggle} onFallback={onFallback} retry={retry} /></>;
}

function ManualChoices({result, fromProfile, selected, allowFallback, toggle, onFallback, retry}: Omit<Props, "assisted" | "onAssist">) {
  if (!result) return <p role="status" className="flex gap-2 py-6 text-sm"><Loader2 className="animate-spin" size={20} aria-hidden /> Finding plumbers…</p>;
  if (result === "error") return (
    <div role="alert" className="rounded-xl bg-orange-50 p-4 text-sm">
      We couldn’t check which plumbers can receive your request. No details have been sent.
      <button type="button" onClick={retry} className="btn-secondary mt-3 block">Try again</button>
    </div>
  );
  const { plumbers, preferred, serviceMatched } = result;
  const full = selected.length >= MAX_PLUMBERS_PER_LEAD;
  return (
    <div className="space-y-3">
      {fromProfile && !preferred && <p className="rounded-lg bg-orange-50 p-3 text-sm">The profile you selected isn’t accepting requests here. Choose another option below.</p>}
      <h2 className="text-xl font-bold">{preferred ? "Your chosen plumber" : plumbers.length ? "Choose up to " + MAX_PLUMBERS_PER_LEAD + " plumbers" : "Need help finding a plumber?"}</h2>
      {!preferred && (plumbers.length ? (
        <>
          <p className="text-sm text-slate-600">{serviceMatched ? "Compare local businesses and confirm their call-out fees." : "These businesses cover your area but haven’t listed this service. Check that they can help."}</p>
          <p className="text-sm font-semibold text-brand-dark" aria-live="polite">
            {selected.length} of {MAX_PLUMBERS_PER_LEAD} selected{full && " · Remove one to make another choice."}
          </p>
        </>
      ) : <p className="text-sm text-slate-600">Select “Find a plumber for me” above to ask our team for help.</p>)}
      {plumbers.map((p) => (
        <PlumberTile key={p.id} p={p} locked={preferred} active={preferred || selected.includes(p.id)}
          disabled={!selected.includes(p.id) && full} toggle={() => toggle(p.id)} />
      ))}
      {(preferred || selected.length > 0) && <label className="flex cursor-pointer items-start gap-3 py-2 text-sm">
        <input type="checkbox" className="h-5 w-5 shrink-0 accent-green-700" checked={allowFallback} onChange={(e) => onFallback(e.target.checked)} />
        If my choice is unavailable, KZN Plumbers may find a replacement.
      </label>}
    </div>
  );
}

function PlumberTile({ p, locked, active, disabled, toggle }: {
  p: MatchCard; locked: boolean; active: boolean; disabled: boolean; toggle: () => void;
}) {
  const initials = p.trading_name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  return (
    <div className={"rounded-xl border p-3 " + (active ? "border-green-700 bg-green-50 ring-1 ring-green-700" : "border-slate-200")}>
      <button type="button" className="flex w-full items-start gap-3 text-left disabled:cursor-default"
        onClick={toggle} disabled={disabled || locked} aria-pressed={active}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-brand-dark font-bold text-white" aria-hidden>
          {p.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- profile photos are supplied by plumbers
            <img src={p.photo_url} alt="" className="h-full w-full object-cover" />
          ) : initials}
        </span>
        <span className="min-w-0 flex-1 break-words">
          <span className="block font-bold">{p.trading_name}</span>
          <span className="block text-sm text-slate-600">{p.area} · {p.hourly_rate ? formatRandWhole(p.hourly_rate) + "/hour listed" : "Ask for rate"}</span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-700">
            {p.rating ? <span className="inline-flex items-center gap-1"><Star size={14} className="fill-yellow-400 text-yellow-600" aria-hidden />{p.rating.toFixed(1)} ({p.review_count})</span> : "No rating listed"}
            {p.verified ? <span className="inline-flex items-center gap-1 font-semibold text-teal"><BadgeCheck size={15} aria-hidden />Credential checked</span> : "Business claimed"}
            <span>{p.taking_work ? "Recently confirmed taking work" : "Confirm availability"}</span>
            {p.emergency && <span>Emergency service listed</span>}
          </span>
        </span>
        <span aria-hidden className={"flex h-6 w-6 shrink-0 items-center justify-center rounded-md border " + (active ? "border-green-700 bg-green-700 text-white" : disabled ? "bg-slate-100" : "border-slate-400")}>
          {active && <Check size={17} />}
        </span>
      </button>
      {p.slug && <Link href={"/plumber/" + p.slug} target="_blank" rel="noopener noreferrer" className="ml-[52px] mt-1 inline-block py-1 text-xs font-semibold text-brand underline">View profile<span className="sr-only"> in a new tab</span></Link>}
    </div>
  );
}
