"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Loader2, Lock } from "lucide-react";
import { readAttribution } from "@/components/AttributionCapture";
import { CONSENT_TEXT, getLeadArea, getLeadService, getLeadUrgency } from "@/lib/leads";
import { initialJob, lookupMatches, previewPrice, toggleChoice, type Matches, type Preview } from "@/lib/estimate-flow";
import { isValidSAPhone } from "@/lib/utils";
import { trackOutcome, type Outcome } from "@/lib/outcome-events";
import { JobDetails, MAX_PHOTOS } from "./JobDetails";
import { JobFields } from "./JobFields";
import { PlumberChoices, PriceGuide } from "./EstimateResults";
import { requestSteps } from "./request-steps";

export type EstimateEntry = { home?: boolean; initialArea?: string; initialService?: string; initialUrgency?: string; requestedId?: string };

/** Shrinks phone photos (often 4–8 MB) to ~300 KB so the request uploads fast on mobile data. */
async function shrinkImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) { bitmap.close(); return file; }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export function EstimateForm({ home, initialArea, initialService, initialUrgency, requestedId }: EstimateEntry) {
  const router = useRouter();
  const defaults = initialJob(initialArea, initialService, initialUrgency);
  const [areaKey, setAreaKey] = useState(defaults.area);
  const [serviceKey, setServiceKey] = useState<string>(defaults.service);
  const [urgency, setUrgency] = useState<string>(defaults.urgency);
  const [profileName, setProfileName] = useState("");
  const [suburb, setSuburb] = useState("");
  const [postcode, setPostcode] = useState("");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([]);
  const [processing, setProcessing] = useState(false);
  const [photoIssue, setPhotoIssue] = useState<string | null>(null);
  const adding = useRef(false);
  const [step, setStep] = useState(0);
  const [price, setPrice] = useState<Preview | null | "error">(null);
  const [matches, setMatches] = useState<Matches | null | "error">(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [kznChoose, setKznChoose] = useState(false);
  const [fallbackAllowed, setFallbackAllowed] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [sameWhatsApp, setSameWhatsApp] = useState(true);
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot

  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const startedAt = useRef(0);
  const tracked = useRef(new Set<Outcome>());
  const topRef = useRef<HTMLFormElement>(null);
  const priceController = useRef<AbortController | null>(null);
  const matchController = useRef<AbortController | null>(null);
  const previews = useRef(new Set<string>());
  const mounted = useRef(false);
  const sending = useRef(false);

  useEffect(() => {
    mounted.current = true;
    startedAt.current = Date.now();
    const urls = previews.current;
    return () => {
      mounted.current = false;
      urls.forEach((url) => URL.revokeObjectURL(url));
      priceController.current?.abort();
      matchController.current?.abort();
    };
  }, []);

  // A profile link can lack a directory area. Do not overwrite an area the user has entered.
  useEffect(() => {
    if (!requestedId) return;
    const ctrl = new AbortController();
    fetch("/api/leads/plumbers?id=" + encodeURIComponent(requestedId), { signal: ctrl.signal, cache: "no-store" })
      .then((res) => res.ok ? res.json() : null)
      .then((body) => {
        if (!body?.plumber || ctrl.signal.aborted) return;
        setProfileName(body.plumber.trading_name);
        const key = initialJob(body.plumber.area).area;
        if (key) setAreaKey((current) => current || key);
      })
      .catch(() => { /* The comparison step rechecks eligibility and offers retry. */ });
    return () => ctrl.abort();
  }, [requestedId]);

  const area = getLeadArea(areaKey);
  const service = getLeadService(serviceKey);
  const timing = getLeadUrgency(urgency);
  const ready = matches && matches !== "error" ? matches : null;
  const requested = ready?.preferred ? ready.plumbers[0] : null;
  const recipients = ready?.plumbers.filter((p) => ready.preferred || selected.includes(p.id)) ?? [];
  const canReview = kznChoose || recipients.length > 0;

  function mark(name: Outcome) {
    if (tracked.current.has(name)) return;
    tracked.current.add(name);
    trackOutcome(name, { page: home ? "home" : "estimate", area: area?.key, service: service?.key });
  }

  function go(next: number) {
    setError(null);
    setFieldErrors({});
    setStep(next);
    requestAnimationFrame(() => {
      topRef.current?.focus({ preventScroll: true });
      topRef.current?.scrollIntoView({ block: "start" });
    });
  }

  function back() {
    if (step === 1) {
      priceController.current?.abort();
      matchController.current?.abort();
    }
    setConsent(false);
    go(step - 1);
  }

  async function checkPrice() {
    priceController.current?.abort();
    const ctrl = new AbortController();
    priceController.current = ctrl;
    setPrice(null);
    try {
      const preview = await previewPrice(serviceKey, urgency, ctrl.signal);
      if (ctrl.signal.aborted) return;
      setPrice(preview);
      mark(preview.range ? "estimate_shown" : "estimate_assessment");
    } catch {
      if (ctrl.signal.aborted) return;
      setPrice("error");
      mark("estimate_unavailable");
    }
  }

  async function checkMatches() {
    matchController.current?.abort();
    const ctrl = new AbortController();
    matchController.current = ctrl;
    setMatches(null);
    setSelected([]);
    setKznChoose(false);
    setFallbackAllowed(false);
    setConsent(false);
    try {
      const result = await lookupMatches({ area: areaKey, service: serviceKey, suburb: suburb.trim(), urgency }, requestedId, ctrl.signal);
      if (ctrl.signal.aborted) return;
      setMatches(result);
      mark(result.plumbers.length ? "matches_shown" : "matches_empty");
    } catch {
      if (ctrl.signal.aborted) return;
      setMatches("error");
      mark("matches_error");
    }
  }

  function advance() {
    if (adding.current || sending.current) return;
    if (step === 0) {
      if (!service) return setError("Choose the job you need done.");
      if (!area || suburb.trim().length < 2) return setError("Choose your area and enter your suburb.");
      if (!timing) return setError("Choose how soon you need help.");
      mark("estimate_interaction");
      mark("estimate_started");
      go(1);
      void checkPrice();
      if (requestedId) void checkMatches();
      else {
        setMatches(null);
        setSelected([]);
        setKznChoose(true);
        setFallbackAllowed(false);
        setConsent(false);
      }
    } else if (step === 1 && canReview && price !== null) {
      mark("quote_review");
      go(2);
    } else if (step === 2 && canReview && !processing && !sending.current) {
      void submit();
    }
  }

  async function addPhotos(list: FileList | null) {
    if (!list?.length || adding.current || sending.current) return;
    const slots = MAX_PHOTOS - photos.length;
    if (list.length > slots) {
      setPhotoIssue("You can attach up to four photos. Choose " + slots + " or fewer, or remove a photo.");
      return;
    }
    const files = Array.from(list);
    if (files.some((file) => !file.type.startsWith("image/") || !file.size || file.size > 15_000_000)) {
      setPhotoIssue("Choose photos no larger than 15 MB each. JPG, PNG and WebP work best.");
      return;
    }
    adding.current = true;
    setPhotoIssue(null);
    setProcessing(true);
    setError(null);
    try {
      // Decode one phone photo at a time to limit peak memory.
      const shrunk: File[] = [];
      for (const file of files) {
        if (!mounted.current) return;
        shrunk.push(await shrinkImage(file));
      }
      if (!mounted.current) return;
      if (shrunk.some((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || !file.size || file.size > 2.5 * 1024 * 1024)
        || [...photos.map((p) => p.file), ...shrunk].reduce((bytes, file) => bytes + file.size, 0) > 4_200_000) {
        setPhotoIssue("Couldn’t add these photos. Try smaller JPEG, PNG or WebP images.");
        return;
      }
      const added = shrunk.map((file) => {
        const url = URL.createObjectURL(file);
        previews.current.add(url);
        return { file, url };
      });
      setPhotos((cur) => [...cur, ...added]);
    } catch {
      setPhotoIssue("Couldn’t prepare those photos. Try again or send the request without photos.");
    } finally {
      adding.current = false;
      if (mounted.current) setProcessing(false);
    }
  }

  function removePhoto(url: string) {
    setPhotoIssue(null);
    URL.revokeObjectURL(url);
    previews.current.delete(url);
    setPhotos((cur) => cur.filter((p) => p.url !== url));
  }

  async function submit() {
    const e: Record<string, string> = {};
    if (firstName.trim().length < 2) e.firstName = "Enter your first name.";
    if (!isValidSAPhone(phone)) e.phone = "Enter a valid SA cellphone number, e.g. 082 123 4567.";
    if (!sameWhatsApp && whatsapp && !isValidSAPhone(whatsapp)) e.whatsapp = "Check the WhatsApp number.";
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) e.email = "Check your email address.";
    if (!consent) e.consent = "Please agree to sharing your request before sending.";
    setFieldErrors(e);
    if (Object.keys(e).length) {
      setError(Object.values(e)[0]);
      return;
    }
    sending.current = true;
    setSubmitting(true);
    setError(null);
    const data = {
      area_key: areaKey, suburb: suburb.trim(), postcode: postcode.trim(), service_key: serviceKey, urgency,
      description: description.trim(),
      plumber_ids: requested ? [] : kznChoose ? [] : selected,
      preferred_plumber_id: requested?.id ?? null, fallback_allowed: fallbackAllowed,
      first_name: firstName.trim(), last_name: lastName.trim(), phone: phone.trim(),
      whatsapp: sameWhatsApp ? "" : whatsapp.trim(), email: email.trim(),
      consent_share: consent, consent_marketing: marketing,
      attribution: readAttribution(), website, started_at: startedAt.current,
    };
    const body = new FormData();
    body.set("data", JSON.stringify(data));
    photos.forEach((p) => body.append("photos", p.file));
    try {
      const res = await fetch("/api/leads", { method: "POST", body });
      const result = await res.json().catch(() => ({}));
      if (res.status === 409) {
        mark("quote_submit_error");
        go(1);
        void checkMatches();
        setError("A plumber is no longer available. Please check the updated list.");
        sending.current = false;
        setSubmitting(false);
        return;
      }
      if (!res.ok || !result.ref || !result.token) throw new Error(result.error || "Your request could not be sent. Please try again.");
      if (!result.duplicate) mark("estimate_completed");
      router.push(`/get-estimate/received?ref=${encodeURIComponent(result.ref)}&t=${encodeURIComponent(result.token)}${result.duplicate ? "&dup=1" : ""}`);
    } catch (err) {
      sending.current = false;
      mark("quote_submit_error");
      setError((err as Error).message);
      setSubmitting(false);
    }
  }

  const label = "mb-1.5 block text-sm font-semibold text-slate-800";
  const fieldErr = (key: string) => fieldErrors[key] ? <p className="mt-1 text-xs font-medium text-red-700">{fieldErrors[key]}</p> : null;
  const jobDetails = (
    <JobDetails description={description} photos={photos} processing={processing} issue={photoIssue}
      onDescription={setDescription} onAdd={addPhotos} onRemove={removePhoto} />
  );
  const waiting = submitting || processing || (step === 1 && (!canReview || price === null));

  return (
    <form data-quote-step={step + 1} ref={topRef} tabIndex={-1} aria-label={"Free plumbing estimate. " + requestSteps[step].label}
      onSubmit={(e) => { e.preventDefault(); advance(); }}
      onChange={() => { if (step === 0) mark("estimate_interaction"); setError(null); }}
      className="scroll-mt-20 rounded-[22px] border border-slate-200 bg-white p-4 shadow-[0_22px_60px_rgba(13,58,128,0.11)] sm:p-6 lg:px-7 [&_.input]:text-base">
      <ol className="mb-5 flex items-center justify-between gap-1.5 text-xs font-bold sm:gap-2 sm:text-sm" aria-label="Request progress">
        {requestSteps.map(({ label }, i) => (
          <li key={label} aria-current={step === i ? "step" : undefined}
            className={"flex items-center gap-1.5 sm:gap-2 " + (i ? "flex-1 " : "") +
              (i === step ? "text-brand" : i < step ? "text-green-800" : "text-slate-600")}>
            {i > 0 && <span aria-hidden className={"h-0.5 flex-1 " + (i <= step ? "bg-green-600" : "bg-slate-200")} />}
            <span className="flex flex-col items-center gap-1 whitespace-nowrap min-[400px]:flex-row sm:gap-2">
              <span aria-hidden className={"grid h-5 w-5 shrink-0 place-items-center rounded-full sm:h-7 sm:w-7 " +
                (i === step ? "bg-brand text-white" : i < step ? "bg-green-100" : "bg-slate-100")}>
                {i < step ? <Check size={15} /> : i + 1}
              </span>
              {label}
            </span>
          </li>
        ))}
      </ol>
      {step === 0 && profileName && <p className="mb-4 break-words rounded-lg bg-brand-light p-3 text-sm font-semibold text-brand-dark">Requesting a quote from {profileName}</p>}
      {step === 0 && (
        <JobFields area={areaKey} suburb={suburb} service={serviceKey} urgency={urgency}
          onArea={setAreaKey} onSuburb={setSuburb} onService={(key) => { mark("estimate_interaction"); setServiceKey(key); setError(null); }}
          onUrgency={setUrgency} />
      )}
      {step === 0 && jobDetails}
      {step > 0 && (
        <div className="mb-5">
          <h2 className="mb-2 text-xl font-bold tracking-tight sm:text-2xl">
            {step === 1 && (price === "error" || (price && !price.range))
              ? "Request a plumber’s quote"
              : requestSteps[step].heading}
          </h2>
          {step === 2 && <p className="mb-3 text-sm text-slate-600">Check the job details and tell us how to reach you.</p>}
          <p className="mb-3 break-words text-sm font-semibold text-slate-700">{service?.label} · {suburb.trim()}, {area?.label} · {timing?.label}</p>
          <PriceGuide price={price} retry={() => void checkPrice()} />
        </div>
      )}
      {step === 1 && (
        <PlumberChoices result={matches} fromProfile={Boolean(requestedId)} selected={selected}
          assisted={kznChoose} allowFallback={fallbackAllowed}
          toggle={(id) => { setError(null); setKznChoose(false); setFallbackAllowed(false); setSelected((cur) => toggleChoice(cur, id)); }}
          onAssist={(checked) => {
            setFallbackAllowed(false);
            setSelected([]);
            setConsent(false);
            setKznChoose(checked);
            if (!checked && !ready) void checkMatches();
          }}
          onFallback={setFallbackAllowed} retry={() => void checkMatches()} />
      )}
      {step === 2 && (
        <fieldset disabled={submitting} className="min-w-0 space-y-4">
          <div className="break-words rounded-lg border border-slate-200 p-3 text-sm">
            <h2 className="font-bold">Who will receive your request?</h2>
            <p className="mt-1">{kznChoose ? "The KZN Plumbers team will look for a match." : recipients.map((p) => p.trading_name).join(", ")}</p>
            {!kznChoose && fallbackAllowed && <p className="mt-1">Our team may find a replacement if needed.</p>}
          </div>
          {jobDetails}
          <label className={label}>Postcode <span className="font-normal text-slate-500">(optional)</span>
            <input id="postcode" inputMode="numeric" pattern="[0-9]{4}" title="Enter a four-digit postcode" className="input mt-1" value={postcode} onChange={(e) => setPostcode(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="3629" autoComplete="postal-code" />
          </label>
          <div>
            <h2 className="text-xl font-bold">How can we reach you?</h2>
            <p className="mt-1 text-sm text-slate-600">Only plumbers who accept your request can see your number.</p>
          </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="fn" className={label}>First name *</label>
                <input id="fn" required maxLength={60} className={`input ${fieldErrors.firstName ? "border-red-400" : ""}`} value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" />
                {fieldErr("firstName")}
              </div>
              <div>
                <label htmlFor="ln" className={label}>Surname <span className="font-normal text-gray-400">(optional)</span></label>
                <input id="ln" maxLength={60} className="input" value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" />
              </div>
              <div>
                <label htmlFor="ph" className={label}>Mobile number *</label>
                <input id="ph" required maxLength={30} type="tel" inputMode="tel" className={`input ${fieldErrors.phone ? "border-red-400" : ""}`} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="082 123 4567" autoComplete="tel" />
                {fieldErr("phone")}
              </div>
              <div>
                <label htmlFor="em" className={label}>Email <span className="font-normal text-gray-400">(optional)</span></label>
                <input id="em" maxLength={200} type="email" inputMode="email" className={`input ${fieldErrors.email ? "border-red-400" : ""}`} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
                {fieldErr("email")}
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" className="h-4 w-4 accent-green-700" checked={sameWhatsApp} onChange={(e) => setSameWhatsApp(e.target.checked)} />
              This number is also on WhatsApp
            </label>
            {!sameWhatsApp && (
              <div>
                <label htmlFor="wa" className={label}>WhatsApp number <span className="font-normal text-gray-400">(optional)</span></label>
                <input id="wa" maxLength={30} type="tel" inputMode="tel" className="input" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="072 000 0000" />
                {fieldErr("whatsapp")}
              </div>
            )}
            <div className="hidden" aria-hidden>
              <label>Website <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
            </div>
            <label className={`flex items-start gap-3 rounded-xl border p-3 text-sm ${fieldErrors.consent ? "border-red-300 bg-red-50" : "border-gray-200 bg-gray-50"}`}>
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-green-700" checked={consent} onChange={(e) => { setConsent(e.target.checked); setFieldErrors((old) => ({ ...old, consent: "" })); }} />
              <span className="text-gray-700">{CONSENT_TEXT.replace(" See the Privacy Policy.", "")} <Link href="/privacy#quote-requests" target="_blank" className="font-semibold text-brand underline">Privacy Policy</Link>. *</span>
            </label>
            <label className="flex items-start gap-3 px-1 text-sm text-gray-600">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-green-700" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
              <span>Send me occasional plumbing tips and offers (optional — unsubscribe anytime).</span>
            </label>
        </fieldset>
      )}
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{error}</p>}
      <div className="mt-5 flex flex-wrap gap-2">
        {step > 0 && <button type="button" onClick={back} className="btn-secondary btn min-h-12 hover:border-green-600 hover:bg-green-50" disabled={submitting || processing}>Back</button>}
        <button type="submit" disabled={waiting} className="btn min-h-[52px] flex-1 rounded-xl bg-[#087a45] px-3 py-3 text-base font-bold text-white shadow-[0_5px_12px_rgba(8,122,69,0.15)] hover:bg-[#065e37] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-600">
          {submitting || processing ? <><Loader2 className="animate-spin" size={18} aria-hidden /> {processing ? "Preparing photos…" : "Sending…"}</> :
            <>{requestSteps[step].action} <ArrowRight size={18} aria-hidden /></>}
        </button>
      </div>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[0.82rem] text-slate-600">
        <Lock className="shrink-0 text-teal" size={14} aria-hidden />
        {step === 0 ? "No contact details needed for an estimate" :
          step === 1 ? "You can review your request before sending it." : "A quote request does not confirm a booking."}
      </p>
    </form>
  );
}
