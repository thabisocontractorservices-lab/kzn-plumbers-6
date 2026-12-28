import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccessError, requireAdmin } from "@/lib/server-access";
import { MarketingWorkspace } from "./Workspace";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Marketing | KZN Plumbers",
  robots: { index: false, follow: false },
};
export default async function Page({ searchParams }: { searchParams: Promise<{ business?: string }> }) {
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof AccessError && e.status === 401) redirect("/login?next=%2Fadmin%2Fmarketing");
    return (
      <p role="alert" className="p-8">
        Marketing requires an authorised administrator account.
      </p>
    );
  }
  return <MarketingWorkspace initialId={(await searchParams).business} />;
}
