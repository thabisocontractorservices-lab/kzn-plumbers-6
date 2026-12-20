import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { EstimateHero } from "@/components/leads/EstimateHero";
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
        <ol className="my-6 grid gap-5 md:grid-cols-3">
          {[
            ["Describe the job", "Tell us what needs fixing, where you are and how soon you need help. No account needed."],
            ["Check the estimate", "See a price range and let us find a plumber, or choose up to three yourself."],
            ["Review your request", "Add photos and details, then send your request. You can also follow up on WhatsApp."],
          ].map(([title, body], i) => (
            <li key={title} className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="mb-2 text-lg font-bold"><span className="text-green-700">{i + 1}. </span>{title}</h3>
              <p className="text-slate-600">{body}</p>
            </li>
          ))}
        </ol>
        <p className="mb-6">The estimate is a guide. Confirm the final price, call-out fee and appointment with the plumber.</p>
        <Link href="#estimate" className="btn bg-green-700 text-white hover:bg-green-800">Get my free estimate</Link>
      </section>
    </>
  );
}
