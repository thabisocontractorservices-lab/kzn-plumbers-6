export type ReferralOffer = { version: "3A.1"; operator: string; basis: "invoice" | "labour"; bps: number };
export type Acceptance = {
  assignment_id: string; lead_ref: string; business: string; representative: string;
  offer: ReferralOffer; accepted_at: string; agreement: string;
};
export type Disclosure = { offer: ReferralOffer; business: string; text: string; revision: string };
export const rateLabel = (bps: number) => String(bps / 100) + "%";
export function feeExample(bps: number, eligibleRand: number) {
  return "R" + (Math.round(eligibleRand * bps / 100) / 100).toFixed(2);
}
export function baseLabel(basis: ReferralOffer["basis"]) {
  return basis === "labour" ? "labour and call-out fees excluding VAT and materials" : "the invoice including labour, materials and call-out fees, excluding VAT";
}
export function validOffer(x: ReferralOffer | null | undefined): x is ReferralOffer {
  return !!x && x.version === "3A.1" && ["invoice","labour"].includes(x.basis) &&
    typeof x.operator === "string" && x.operator.trim().length >= 4 &&
    Number.isInteger(x.bps) && x.bps >= 0 && x.bps <= 10000;
}
// Keep published versions immutable. Publish amendments under a new version.
export function terms(o: ReferralOffer) {
  if (!validOffer(o)) throw Error("Unsupported offer");
  return [
    "KZN Plumbers | Plumber partnership and referral agreement · " + o.version,
    "1. Parties and scope\n" + o.operator + " operates KZN Plumbers. The plumbing business identified on this offer accepts through its authorised representative. This agreement covers only the identified request and work directly resulting from it, including agreed variations to that work. A new, unrelated job requires a separate agreement. No past referral is included.",
    "2. Your role\nYou quote and contract directly with the customer. Confirm scope, pricing, authorisations, availability, workmanship, insurance where required and any required qualifications before starting work. KZN Plumbers provides the introduction and cannot guarantee work, customer payment or exclusivity. Tell us promptly if you cannot assist.",
    "3. Fee and timing\nAccepting a referral is free. The agreed referral rate is " + rateLabel(o.bps) + " of payments you actually receive for " + baseLabel(o.basis) + ". Apply it after discounts and refunds. No fee is due on an unsuccessful quote or an unpaid amount. A paid call-out counts even if no further work follows. The calculated amount is the total referral fee, inclusive of any applicable VAT on that fee.",
    "4. Deposits and instalments\nApply the rate to the eligible part of each cleared payment, including deposits. Allocate a mixed payment proportionally across the invoice unless the customer expressly paid for specific lines. Round cumulative fees to cents and deduct earlier fees. Pay each amount due within seven calendar days of receiving that payment. For R1,000 of eligible receipts the fee is " + feeExample(o.bps,1000) + ".",
    "5. Records and payment\nProvide the quotation, final invoice and relevant payment updates to KZN Plumbers using the agreed private channel. External documents are welcome. Remove unrelated personal details. Report receipts and refunds within two business days. Pay by EFT to the verified account on the referral invoice using the job reference. Verify any change of bank details independently. We confirm payment against our bank statement.",
    "6. Honest reporting\nDealing directly with the customer is permitted. Do not hide receipts, divert the referred work to avoid a fee or misreport the price. If the work is cancelled, report the amount retained for work performed. For refunds we recalculate and credit or repay any excess fee within seven calendar days of verifying the refund.",
    "7. Customer privacy\nUse customer details and photos only to quote, arrange, perform and follow up on this job. Limit access to people who need it, secure the information, and delete it when no longer needed unless retention is required. Do not sell it, reuse it for marketing or publish photos without permission. Report suspected misuse or loss immediately to KZN Plumbers.",
    "8. Disputes and ending participation\nEmail thabiso@kznplumbers.co.za with the reference, amount and reason. We will acknowledge within two business days and review evidence from both sides. We pause collection of disputed amounts during review. Pay undisputed sums on time. After notice and an opportunity to respond, we may pause new offers for outstanding undisputed amounts or serious misuse. Either party can decline future work. Existing duties, refunds and rights remain in place.",
    "9. Electronic acceptance\nBy entering your name, ticking both boxes and choosing Accept, you confirm your authority and agree to these terms for this request. We store the account, business, name, terms, rate, job reference and time. A copy is available in your dashboard. Changes require fresh agreement and do not rewrite accepted terms. South African law applies. Nothing here limits rights that cannot lawfully be excluded."
  ].join("\n\n");
}
export function receipt(a: Acceptance) {
  return [
    "KZN Plumbers · Record of acceptance", "Request "+a.lead_ref, "Assignment "+a.assignment_id,
    "Business "+a.business, "Authorised representative "+a.representative,
    "Accepted (UTC) "+new Date(a.accepted_at).toISOString(),
    "Confirmed authority, partnership terms and fee for this referral.", "", a.agreement
  ].join("\n");
}

export function confirmsOffer(sig: {revision:string; representative:string; authority:boolean; commission:boolean}|undefined, revision:string) {
  return !!sig && sig.authority === true && sig.commission === true &&
    sig.revision===revision && sig.representative.trim().length>=2 && sig.representative.length<=100;
}
