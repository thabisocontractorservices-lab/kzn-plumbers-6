import { terms } from "@/lib/referral";
export const metadata={title:"Plumber partnership terms | KZN Plumbers",alternates:{canonical:"/partnership"}};
export default function Page(){
  return <article className="mx-auto max-w-3xl px-5 py-12 text-slate-800">
    <h1 className="font-display text-3xl font-bold">Plumber partnership terms</h1>
    <p className="my-5 rounded-xl bg-sky-50 p-4">Example using the standard 10% rate and full invoice basis. Your actual offer identifies the operator, business, rate and eligible payments. Only accepting an individual offer creates that referral agreement. Reading this example does not enrol you.</p>
    <p className="whitespace-pre-line leading-relaxed">{terms({operator:"The legal entity identified in your offer",version:"3A.1",basis:"invoice",bps:1000})}</p>
  </article>;
}
