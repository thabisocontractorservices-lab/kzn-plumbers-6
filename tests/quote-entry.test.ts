import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { EstimateHero } from "../components/leads/EstimateHero";
import { JobDetails, MAX_PHOTOS } from "../components/leads/JobDetails";
import { leadWhatsAppMessage, leadWhatsAppUrl } from "../lib/leads";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

describe("KZN homeowner request", () => {
  it.each([true, false])("shows both optional inputs before asking for a number (home=%s)", (home) => {
    const markup = renderToStaticMarkup(createElement(EstimateHero, { home }));
    expect(markup).toContain('aria-label="Job description"');
    expect(markup).toContain('type="file"');
    expect(markup).toContain("multiple");
    expect(markup).not.toContain("<details");
    expect(markup).not.toContain('type="tel"');
    expect(markup).not.toContain("Browse plumbers");
    expect(markup).toContain("Find a local plumber");
    expect(markup).toContain("in 3 easy steps.");
    expect(markup).toContain("No sign-in needed.");
    expect(markup).toContain("What plumbing work do you need?");
    expect(markup).toContain("Step One");
    expect(markup.indexOf("Step Two")).toBeGreaterThan(markup.indexOf("Step One"));
    expect(markup.indexOf("Step Three")).toBeGreaterThan(markup.indexOf("Step Two"));
    expect(markup.match(/aria-current="step"/g)).toHaveLength(1);
    expect(markup).toContain("Help your plumber quote more accurately.");
    expect(markup.indexOf("Photos &amp; description")).toBeGreaterThan(0);
    expect(markup.indexOf("Photos &amp; description")).toBeLessThan(markup.indexOf("See my free estimate"));
    expect(markup).not.toContain("wa.me/");
    expect(markup).not.toContain("Demo inbox");
  });

  it("retains review text, limits photo selection and labels each removal control", () => {
    const photos = Array.from({ length: MAX_PHOTOS }, (_, i) => ({ url: "blob:example-" + i }));
    const markup = renderToStaticMarkup(createElement(JobDetails, {
      description: "Kitchen & bathroom", photos, processing: false, issue: null,
      onDescription: vi.fn(), onAdd: vi.fn(), onRemove: vi.fn(),
    }));
    expect(markup).toContain("Kitchen &amp; bathroom");
    expect(markup).toContain("4 of 4 added");
    expect(markup).toMatch(/<input[^>]*type="file"[^>]*disabled/);
    expect(markup.match(/aria-label="Remove photo /g)).toHaveLength(4);
  });

  it("opens a correctly encoded KZN draft without the access token, contact data or notes", () => {
    const lead = {
      ref: "KZN-1234", service_label: "Leak", suburb: "Town & Hill", area_label: "Durban North",
      urgency: "today", token: "private-token", phone: "0820000000", description: "private-note",
    };
    const link = new URL(leadWhatsAppUrl(leadWhatsAppMessage(lead), "27609922848"));
    expect(link.origin + link.pathname).toBe("https://wa.me/27609922848");
    expect(link.searchParams.get("text")).toContain("KZN-1234");
    expect(link.searchParams.get("text")).toContain("Town & Hill");
    expect(link.href).not.toMatch(/private-token|0820000000|private-note/);
  });
});
