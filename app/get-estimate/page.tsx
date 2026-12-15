import type { Metadata } from "next";
import { EstimateHero } from "@/components/leads/EstimateHero";
import { firstSearchValue } from "@/lib/directory";

export const metadata: Metadata = {
  title: "Free Plumbing Cost Estimate | KZN Plumbers",
  description: "Check an indicative plumbing price range before sharing your contact details. Choose up to three local plumbers in KwaZulu-Natal to request quotes.",
  alternates: { canonical: "/get-estimate" },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function GetEstimatePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const plumber = firstSearchValue(params.plumber);
  const area = firstSearchValue(params.area);
  const service = firstSearchValue(params.service);
  const urgency = firstSearchValue(params.urgency);
  return (
    <EstimateHero key={JSON.stringify([plumber, area, service, urgency])}
      requestedId={plumber} initialArea={area} initialService={service} initialUrgency={urgency} />
  );
}
