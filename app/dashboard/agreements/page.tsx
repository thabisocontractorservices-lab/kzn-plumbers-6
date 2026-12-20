import Link from "next/link";
import { DashboardNav } from "@/components/DashboardNav";
import { AgreementHistory } from "@/components/leads/AgreementHistory";
export const metadata={title:"My agreements | KZN Plumbers",robots:{index:false,follow:false}};
export default function Page(){
  return <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 lg:grid-cols-[240px_1fr]">
    <DashboardNav />
    <div className="min-w-0"><Link className="text-brand" href="/dashboard/leads">← Job leads</Link>
      <h1 className="mt-4 font-display text-3xl">My agreements</h1><AgreementHistory />
    </div>
  </div>;
}
