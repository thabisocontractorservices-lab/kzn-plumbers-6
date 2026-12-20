"use client";
import { useEffect, useState } from "react";
import { receipt, rateLabel, type Acceptance } from "@/lib/referral";

export function AgreementHistory({admin=false}:{admin?:boolean}) {
  const [filter,setFilter]=useState("");
  const [query,setQuery]=useState({ref:"",page:0});
  const [result,setResult]=useState<{records:Acceptance[];more:boolean}|null>(null);
  const [error,setError]=useState("");
  useEffect(()=>{
    let active=true;
    setError("");setResult(null);
    const url="/api/"+(admin?"admin":"dashboard")+"/agreements?history=1&page="+query.page+"&ref="+encodeURIComponent(query.ref);
    fetch(url,{cache:"no-store"}).then(async r=>{
      const b=await r.json();
      if (!r.ok) throw Error(b.error);
      if(active)setResult(b);
    }).catch(e=>{if(active)setError(e.message||"Could not load history.")});
    return ()=>{active=false};
  },[admin,query]);
  return <section className="panel mt-6">
    <h2 className="font-display text-xl font-bold">Acceptance history</h2>
    <p className="mt-1 text-sm text-slate-600">Each record shows the terms at acceptance. Payment and completion are tracked separately.</p>
    <form className="my-4 flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();setQuery({ref:filter.trim(),page:0})}}>
      <input aria-label="Filter by reference" className="input flex-1" placeholder="Job reference, e.g. KZN-1022" value={filter} onChange={e=>setFilter(e.target.value)} />
      <button className="btn-secondary">Search</button>
      <button className="btn-secondary" type="button" onClick={()=>{setFilter("");setQuery({ref:"",page:0})}}>Show all</button>
    </form>
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {!result && !error && <p>Loading agreements…</p>}
    {result && result.records.length===0 && <p>No recorded acceptances for this selection.</p>}
    {result?.records.map(a=><article className="border-t py-4" key={a.assignment_id}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><strong>{a.lead_ref} · {a.business}</strong>
          <p className="text-sm text-slate-600">{a.representative} · {new Date(a.accepted_at).toLocaleString("en-ZA",{timeZone:"Africa/Johannesburg"})} SAST · {a.offer.version}</p></div>
        <strong className="text-emerald-700">{rateLabel(a.offer.bps)}</strong>
        <a className="btn-secondary text-sm" download={a.lead_ref+"-"+a.assignment_id+".txt"} href={"data:text/plain;charset=utf-8,"+encodeURIComponent(receipt(a))}>Download record</a>
      </div>
      <details className="mt-2 text-sm"><summary className="cursor-pointer text-brand">View signed terms</summary>
        <p className="mt-3 whitespace-pre-line leading-relaxed">{a.agreement}</p></details>
    </article>)}
    <div className="mt-4 flex gap-3">
      {query.page>0 && <button className="btn-secondary" onClick={()=>setQuery({...query,page:query.page-1})}>Previous</button>}
      {result?.more && <button className="btn-secondary" onClick={()=>setQuery({...query,page:query.page+1})}>Next</button>}
    </div>
  </section>;
}
