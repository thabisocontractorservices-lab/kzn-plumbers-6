"use client";
import { useEffect, useState } from "react";
import type { Channel } from "@/lib/marketing";
type Preferences = {
  email: string;
  phone: string;
  allowed: Channel[];
  revision: string | null;
  mobile: boolean;
};
const endpoint = "/api/marketing/preferences";
export function MarketingPreferences() {
  const [data, setData] = useState<Preferences | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        if (res.ok) setData(await res.json());
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  if (!data) return null;
  function toggle(c: Channel) {
    if (data)
      setData({
        ...data,
        allowed: data.allowed.includes(c) ? data.allowed.filter((i) => i !== c) : [...data.allowed, c],
      });
    setStatus("");
  }
  async function save() {
    setBusy(true);
    setStatus("");
    try {
      const r = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!r.ok) throw Error();
      const s = await fetch(endpoint, { cache: "no-store" });
      if (!s.ok) throw Error();
      setData(await s.json());
      setStatus("Marketing preferences saved.");
    } catch {
      setStatus("Could not confirm your preferences. Refresh and check again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="mb-5 rounded-xl border border-blue-100 bg-white p-4">
      <summary className="cursor-pointer font-bold text-blue-900">
        Free marketing audits and offers from KZN Plumbers
      </summary>
      <p className="my-3 text-sm">
        Choose how KZN Plumbers may contact you about marketing services and special offers. This is
        optional. Your listing and job alerts stay the same. Untick and save to withdraw permission.
      </p>
      <fieldset disabled={busy} className="space-y-2 text-sm">
        <legend className="mb-2 font-semibold">
          I agree to receive marketing on the channels I select and confirm these contacts belong to my
          business.
        </legend>
        {(["email", "whatsapp", "call"] as const).map((c) =>
          (c === "whatsapp" && !data.mobile) || (c === "call" && !data.phone) ? null : (
            <label key={c} className="flex items-center gap-2">
              <input type="checkbox" checked={data.allowed.includes(c)} onChange={() => toggle(c)} />
              {c === "email"
                ? "Email · " + data.email
                : (c === "call" ? "Phone calls" : "WhatsApp") + " · +" + data.phone}
            </label>
          ),
        )}
        <button type="button" className="btn-primary" onClick={save}>
          {busy ? "Saving…" : "Save preferences"}
        </button>
      </fieldset>
      <p role="status" className="mt-2 text-sm">
        {status}
      </p>
    </details>
  );
}
