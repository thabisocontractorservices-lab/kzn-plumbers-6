// Node 24 smoke checks. No credentials, installed packages or live requests needed.
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "@/lib/directory" || specifier === "./directory" || specifier === "./leads") {
      const name = specifier.split("/").pop();
      return next(new URL("../lib/" + name + ".ts", import.meta.url).href, context);
    }
    return next(specifier, context);
  },
});
const { initialJob, lookupMatches, previewPrice, toggleChoice } = await import("../lib/estimate-flow.ts");
const { estimateRange, formatEstimate, LEAD_SERVICES, LEAD_URGENCIES } = await import("../lib/leads.ts");
const { hasCurrentCredentialEvidence, isTakingWork } = await import("../lib/verification.ts");
const job = { area: "durban-north", service: "blocked_drain", urgency: "today", suburb: "Glenashley" };
const signal = new AbortController().signal;

test("resolves shared area, service and urgency links without inventing an area", () => {
  assert.deepEqual(initialJob("PMB", "blocked-drains", "today"), { area: "pietermaritzburg", service: "blocked_drain", urgency: "today" });
  assert.deepEqual(initialJob("durban", "unknown", "invalid"), { area: "", service: "", urgency: "" });
  for (const item of LEAD_SERVICES) for (const timing of LEAD_URGENCIES) {
    assert.deepEqual(initialJob("pinetown", item.key, timing.key), { area: "pinetown", service: item.key, urgency: timing.key });
  }
});
test("rounds real rule shapes and suppresses unavailable or invalid ranges", () => {
  const rule = { service_key: "blocked_drain", low: 650, high: 1800 };
  assert.deepEqual(estimateRange(rule, "emergency"), { low: 900, high: 2450 });
  assert.deepEqual(estimateRange(rule, "today"), { low: 750, high: 2050 });
  assert.equal(formatEstimate(650, 1800), "R650 – R1,800");
  for (const low of [null, 0, -1, NaN, Infinity, 1, 2000]) assert.equal(estimateRange({ ...rule, low }, "planning"), null);
  assert.equal(estimateRange(null, "today"), null);
});
test("limits selections to three and allows replacing a choice", () => {
  let selected = ["a", "b", "c", "d"].reduce(toggleChoice, []);
  assert.deepEqual(selected, ["a", "b", "c"]);
  selected = toggleChoice(toggleChoice(selected, "b"), "d");
  assert.deepEqual(selected, ["a", "c", "d"]);
});
test("price preview sends only service and urgency, without a write", async (t) => {
  const preview = { range: { low: 750, high: 2050 }, note: null };
  const calls = t.mock.method(globalThis, "fetch", async () => Response.json(preview));
  assert.deepEqual(await previewPrice(job.service, job.urgency, signal), preview);
  const [url, options] = calls.mock.calls[0].arguments;
  assert.equal(url, "/api/leads/estimate?service=blocked_drain&urgency=today");
  assert.equal(options.method ?? "GET", "GET");
  assert.equal(options.body, undefined);
});
test("keeps a valid requested plumber without shopping the job around", async (t) => {
  const calls = t.mock.method(globalThis, "fetch", async () => Response.json({ plumber: { id: "a" } }));
  const result = await lookupMatches(job, "a", signal);
  assert.equal(result.preferred, true);
  assert.deepEqual(result.plumbers, [{ id: "a" }]);
  assert.equal(calls.mock.callCount(), 1);
});
test("a confirmed unavailable profile allows an explicit alternative", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => Response.json(url.includes("id=") ? { plumber: null } : { plumbers: [{ id: "b" }], serviceMatched: false }));
  const result = await lookupMatches(job, "a", signal);
  assert.equal(result.preferred, false);
  assert.equal(result.serviceMatched, false);
  assert.deepEqual(result.plumbers, [{ id: "b" }]);
});
test("empty matches remain distinct from network or server failure", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ plumbers: [], serviceMatched: false }));
  assert.deepEqual((await lookupMatches(job, "", signal)).plumbers, []);
});
test("a broken profile lookup never triggers alternative matching", async (t) => {
  const calls = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  await assert.rejects(lookupMatches(job, "a", signal));
  assert.equal(calls.mock.callCount(), 1);
  await assert.rejects(previewPrice("leak", "today", signal));
});
test("cancelled searches never launch a lookup", async (t) => {
  const calls = t.mock.method(globalThis, "fetch", async () => Response.json({}));
  await assert.rejects(lookupMatches(job, "a", AbortSignal.abort()));
  assert.equal(calls.mock.callCount(), 0);
});
test("credential and availability labels require current evidence", () => {
  const row = { verification_state: "credential_verified", credential_verified_at: "2026-01-01", verification_source_url: "https://example.org", verification_expires_at: "2026-02-01", last_checked_at: "2026-01-01", accepts_new_work: true, availability_status: "available" };
  assert.equal(hasCurrentCredentialEvidence(row, Date.parse("2026-01-03")), true);
  assert.equal(hasCurrentCredentialEvidence(row, Date.parse("2026-03-01")), false);
  assert.equal(isTakingWork(row, Date.parse("2026-01-03")), true);
  assert.equal(isTakingWork(row, Date.parse("2026-01-10")), false);
});
