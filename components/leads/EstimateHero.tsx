import { Banknote, CheckCircle2, MapPin, ShieldCheck, Users } from "lucide-react";
import { EstimateForm, type EstimateEntry } from "./EstimateForm";
import styles from "./EstimateHero.module.css";

const benefits = [
  { icon: Banknote, title: "Free price guide", text: "Check typical costs for common jobs." },
  { icon: Users, title: "Local matching", text: "We’ll help you find a plumber for your job and area." },
  { icon: ShieldCheck, title: "Contact details stay private", text: "Only plumbers who accept can see your number." },
];

export function EstimateHero(props: EstimateEntry) {
  return (
    <>
      <section id="estimate" className={styles.hero}>
        <div className={styles.layout}>
          <div className={styles.intro}>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-brand">
              <MapPin size={17} aria-hidden /> KwaZulu-Natal
            </p>
            <h1 className={styles.title}>
              Find a local plumber <span className="block text-brand">in 3 easy steps.</span>
            </h1>
            <p className={styles.lede}>
              See a free estimate for common jobs before you share your number. Then let us find a plumber near you.
            </p>
            <p className="mt-3 flex items-center gap-2 text-sm font-bold text-emerald-800 sm:text-[0.94rem]">
              <CheckCircle2 size={19} aria-hidden /> No sign-in needed.
            </p>
          </div>
          <div className={styles.coast} aria-hidden="true" />
          <div className="relative z-10 min-w-0 text-slate-900">
            <EstimateForm {...props} />
          </div>
        </div>
      </section>
      <div className="border-b border-slate-100 bg-white">
        <ul className="mx-auto grid max-w-[1256px] gap-5 px-4 py-6 sm:px-7 lg:grid-cols-3 lg:gap-9 lg:px-[42px] lg:py-9">
          {benefits.map(({ icon: Icon, title, text }) => (
            <li className="flex items-start gap-3" key={title}>
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-light text-brand"><Icon size={24} aria-hidden /></span>
              <div><p className="font-bold text-slate-900">{title}</p><p className="mt-1 text-sm text-slate-600">{text}</p></div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
