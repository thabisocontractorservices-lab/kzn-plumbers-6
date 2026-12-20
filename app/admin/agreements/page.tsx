import Link from "next/link";
import { redirect } from "next/navigation";
import { AccessError, requireAdmin } from "@/lib/server-access";
import { AgreementHistory } from "@/components/leads/AgreementHistory";
import { ReferralSettings } from "@/components/leads/ReferralSettings";

export const dynamic="force-dynamic";
export const metadata={title:"Referral agreements | KZN Plumbers",robots:{index:false,follow:false}};
export default async function Page(){
  try{await requireAdmin()}catch(e){
    if(e instanceof AccessError && e.status===401)redirect("/login?next=%2Fadmin%2Fagreements");
    return <p className="p-8">Administrator access required.</p>;
  }
  return <div className="mx-auto max-w-4xl px-4 py-8">
    <Link href="/admin/leads" className="text-sm text-brand">← Leads</Link>
    <h1 className="mt-4 font-display text-3xl">Referral agreements</h1>
    <ReferralSettings />
    <AgreementHistory admin />
  </div>;
}
