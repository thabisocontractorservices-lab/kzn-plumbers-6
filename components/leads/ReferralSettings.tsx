"use client";
import { useEffect,useState } from "react";
import { baseLabel, rateLabel, terms, type ReferralOffer } from "@/lib/referral";
type Program={enabled:boolean;operator_name:string;basis:ReferralOffer["basis"];changed_at:string};
type Business={id:string;trading_name:string;area:string};

async function api(url:string,change?:object){
  const r=await fetch("/api/admin/"+url,{cache:"no-store",...(change?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(change)}:{})});
  const data=await r.json();
  if(!r.ok)throw Error(data.error || "Unable to confirm the update.");
  return data;
}
export function ReferralSettings(){
  const [program,setProgram]=useState<Program|null>(null);
  const [operator,setOperator]=useState("");
  const [basis,setBasis]=useState<ReferralOffer["basis"]>("invoice");
  const [reviewed,setReviewed]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function load(){
    const config:Program=await api("agreements");
    setProgram(config);setOperator(config.operator_name);setBasis(config.basis);setReviewed(false);
  }
  useEffect(()=>{load().catch(e=>setMessage(e.message))},[]);
  async function change(){
    if(!program)return;
    if(!window.confirm(program.enabled?"Pause fees on new requests? Existing offers and agreements stay unchanged.":"Activate agreements for new requests using "+baseLabel(basis)+"?"))return;
    setBusy(true);setMessage("");
    try{
      await api("agreements",program.enabled?{action:"pause",previous:program.changed_at}:
        {action:"activate",operator:operator.trim(),basis,reviewed,version:"3A.1",previous:program.changed_at});
      await load();setMessage("Saved. Existing requests are unchanged.");
    }catch(e){setMessage((e as Error).message)}finally{setBusy(false)}
  }
  return <>
    <section className="panel mt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-bold">New requests</h2>
        <strong className={program?.enabled?"text-emerald-700":"text-amber-800"}>{program?(program.enabled?"Active":"Paused"):"Loading settings…"}</strong>
      </div>
      <p className="my-3 text-sm text-slate-600">Standard rate 10% · Seven calendar days from each cleared payment. Pausing affects only requests created during the pause. Existing offers keep their terms.</p>
      {program && <fieldset disabled={busy} className="space-y-4 text-sm">
        <label className="block font-semibold">Registered operator name and registration number
          <input className="input mt-1 w-full" value={operator} maxLength={180} disabled={program.enabled} onChange={e=>{setOperator(e.target.value);setReviewed(false)}} />
        </label>
        <label className="block font-semibold">Commission applies to payments for
          <select disabled={program.enabled} value={basis} className="input mt-1 w-full" onChange={e=>{setReviewed(false);setBasis(e.target.value==="labour"?"labour":"invoice")}}>
            <option value="invoice">Total invoice excluding VAT, including materials</option>
            <option value="labour">Labour and call-outs only, excluding VAT</option>
          </select>
        </label>
        <details className="rounded-xl border p-4">
          <summary className="cursor-pointer font-bold text-brand">Review the standard agreement · 3A.1</summary>
          <p className="mt-3 whitespace-pre-line leading-relaxed">{terms({version:"3A.1",operator:operator.trim().length>=4?operator.trim():"[Registered operator]",basis,bps:1000})}</p>
        </details>
        {!program.enabled && <label className="flex items-start gap-2"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={reviewed} onChange={e=>setReviewed(e.target.checked)} />I have checked the operator, fee basis, rate exceptions and agreement. These terms are approved for new referrals.</label>}
        <button className={program.enabled?"btn-secondary":"btn bg-emerald-700 text-white disabled:opacity-50"} disabled={!program.enabled && (!reviewed||operator.trim().length<4)} onClick={change}>{program.enabled?"Pause for new requests":"Activate for new requests"}</button>
      </fieldset>}
      <p className="mt-2 text-sm font-semibold" role="status">{message}</p>
    </section>
    <BusinessRate />
  </>;
}

function BusinessRate(){
  const [q,setQ]=useState("");
  const [results,setResults]=useState<Business[]>([]);
  const [current,setCurrent]=useState<Business|null>(null);
  const [rate,setRate]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function run(task:()=>Promise<void>){
    setBusy(true);setMessage("");
    try{await task()}catch(e){setMessage((e as Error).message)}finally{setBusy(false)}
  }
  function search(){
    void run(async()=>{
      setCurrent(null);setResults([]);
      const b=await api("leads/plumbers?q="+encodeURIComponent(q.trim()));
      setResults(b.plumbers);
      if(!b.plumbers.length)setMessage("No matching claimed businesses.");
    });
  }
  function choose(b:Business){
    void run(async()=>{
      setCurrent(null);
      const r=await api("agreements?id="+b.id);
      setCurrent(b);setRate(String(r.bps/100));setResults([]);
    });
  }
  function save(){
    if(!current)return;
    const bps=Math.round(Number(rate)*100);
    if(!window.confirm("Set "+rateLabel(bps)+" for future offers to "+current.trading_name+"?")) return;
    void run(async()=>{
      await api("agreements",{action:"rate",id:current.id,bps});
      setMessage("Saved "+rateLabel(bps)+" for future offers to "+current.trading_name+".");
    });
  }
  return <section className="panel mt-6 text-sm">
    <h2 className="font-display text-xl font-bold">Business rates</h2>
    <p className="mt-2 text-slate-600">Only new offers on covered requests use the changed rate. Use 0% to waive the fee and 10% to restore the standard rate. The plumber still reviews each offer.</p>
    <fieldset disabled={busy}>
      <form className="mt-4 flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();search()}}>
        <input aria-label="Business or area" className="input flex-1" value={q} placeholder="Business name or area" onChange={e=>{setQ(e.target.value);setCurrent(null);setResults([])}}/>
        <button className="btn-secondary">Find plumber</button>
      </form>
      <div className="max-h-60 overflow-auto">{results.map(b=><button className="block w-full border-b p-3 text-left text-brand" key={b.id} onClick={()=>choose(b)}>{b.trading_name} · {b.area} · {b.id.slice(0,8)}</button>)}</div>
      {current && <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={e=>{e.preventDefault();save()}}>
        <label className="font-bold">{current.trading_name} · {current.area} · Rate %
          <input type="number" className="input mt-1 block" min="0" max="100" step="0.01" required value={rate} onChange={e=>setRate(e.target.value)} /></label>
        <button className="btn bg-emerald-700 text-white">Save rate</button>
      </form>}
    </fieldset>
    <p role="status" className="mt-2 font-semibold">{message}</p>
  </section>;
}
