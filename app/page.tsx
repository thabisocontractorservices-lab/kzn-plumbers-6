import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { EstimateHero } from "@/components/leads/EstimateHero";
import { requestSteps } from "@/components/leads/request-steps";
import { DIRECTORY_AREA_COOKIE, resolveHomepageDirectorySearch } from "@/lib/directory-location";
import { safeJsonLd } from "@/lib/json-ld";
import { absoluteUrl, SITE_NAME, SITE_URL } from "@/lib/site";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Find a Plumber Near You in KZN | Free Plumbing Estimate",
  description:
    "Need a local plumber in KwaZulu-Natal? Describe the problem, add photos and get a free cost estimate before requesting a plumber in your area.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Find Plumbers in KwaZulu-Natal",
    description:
      "Check your estimated cost and request help finding a local plumber.",
    url: SITE_URL,
    siteName: SITE_NAME,
    type: "website",
    locale: "en_ZA",
  },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  // cookies makes this page request-specific; the API remains URL-only.
  const [input, cookieStore] = await Promise.all([searchParams, cookies()]);
  const { search } = resolveHomepageDirectorySearch(input, cookieStore.get(DIRECTORY_AREA_COOKIE)?.value);
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
      logo: absoluteUrl("/logo.svg"),
      areaServed: { "@type": "AdministrativeArea", name: "KwaZulu-Natal, South Africa" },
      description: "A KwaZulu-Natal directory that helps homeowners compare and contact local plumbing businesses.",
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE_NAME,
      url: SITE_URL,
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE_URL}/directory?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  ];

  return (
    <>
      {structuredData.map((item, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(item) }}
        />
      ))}

      <EstimateHero home initialArea={search.area} initialService={search.service} initialUrgency={search.emergency ? "emergency" : ""} />

      <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-16 px-5 py-12 text-brand-dark">
        <h2 className="text-3xl font-bold">How it works</h2>
        <StepList items={[
          ["Tell us about the job", "Choose the work you need, your suburb and how soon you need help."],
          ["Check your estimate", "See a price range for common jobs. Let us find a plumber for you or choose one yourself."],
          ["Send your request", "Check the details and add your number so a plumber can get in touch."],
        ]} />
        <p className="mb-6">The estimate is a guide. Confirm the final price, call-out fee and appointment with the plumber.</p>
        <Link href="#estimate" className="btn bg-green-700 text-white hover:bg-green-800">{requestSteps[0].action}</Link>
        <details className="mt-8 border-t border-slate-200 pt-5">
          <summary className="cursor-pointer font-bold text-brand hover:underline">
            Are you a plumber? See how to find local jobs
          </summary>
          <h2 className="mt-5 text-2xl font-bold tracking-tight">Find local plumbing jobs in 3 easy steps.</h2>
          <StepList items={[
            ["List or claim your business", "Set up your business profile and submit it for review."],
            ["Choose your services and areas", "Tell us what work you do and which parts of KZN you cover."],
            ["Respond to job requests", "Review available requests, accept the ones that suit you and send your quote."],
          ]} />
          <Link href="/register" className="font-bold text-brand underline underline-offset-4">List or claim my business</Link>
        </details>
      </section>
    </>
  );
}

type StepText = [title: string, description: string];

function StepList({ items }: { items: [StepText, StepText, StepText] }) {
  return (
    <ol className="my-6 grid gap-5 md:grid-cols-3">
      {items.map(([title, description], i) => (
        <li key={title}>
          <h3 className="mb-1 text-lg font-bold">
            <span className="mb-1 block text-sm text-brand">{requestSteps[i].label}</span>
            {title}
          </h3>
          <p className="text-slate-600">{description}</p>
        </li>
      ))}
    </ol>
  );
}
