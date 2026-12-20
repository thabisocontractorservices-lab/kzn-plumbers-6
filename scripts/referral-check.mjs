// Offline tests. Run with Node 24 from the project root.
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { confirmsOffer, terms, validOffer, receipt, feeExample } from "../lib/referral.ts";
const offer={version:"3A.1",operator:"Test Operator Ltd",bps:1000,basis:"invoice"};
assert.equal(feeExample(1000,1550),"R155.00");
assert.equal(feeExample(750,1000),"R75.00");
assert.equal(feeExample(0,1000),"R0.00");
assert.match(terms(offer),/materials and call-out fees/);
assert.match(terms({...offer,basis:"labour"}),/excluding VAT and materials/);
for(const bps of [NaN,-1,10001,100.1])assert.throws(()=>terms({...offer,bps}));
assert.throws(()=>terms({...offer,version:"old"}));
const read=path=>stripTypeScriptTypes(readFileSync(path,"utf8")).replace(/^import .*$/gm,"").replaceAll("export ","");
const disclose=new Function("createHash","terms","validOffer",read("lib/referral-server.ts")+";return disclose")(createHash,terms,validOffer);
const make=(o=offer,id="job")=>disclose(o,"Test plumber",id,"KZN-9999");
const {text,revision}=make();
assert.notEqual(revision,make({...offer,bps:750}).revision);
assert.notEqual(revision,make(offer,"other").revision);
const signature={authority:true,commission:true,representative:"Example Name",revision};
assert.ok(confirmsOffer(signature,revision));
for(const patch of [{authority:false},{commission:false},{representative:" "},{revision:"changed"}])
  assert.equal(confirmsOffer({...signature,...patch},revision),false);
assert.equal(confirmsOffer(undefined,revision),false);
assert.match(receipt({assignment_id:"job",lead_ref:"KZN-9999",business:"Test",representative:"Example",accepted_at:"2026-12-21T00:00:00Z",agreement:text}),/10%/);
console.log("Terms, rates, receipt, changed offer and confirmation tests passed");

const database={
  lead_assignments:{id:"job",lead_id:"lead",plumber_id:"owner",status:"viewed",referral_offer:offer},
  leads:{id:"lead",ref:"KZN-9999",consent_share:true,status:"sent",phone:"PRIVATE",photo_paths:["PRIVATE"],suburb:"PRIVATE",description:"PRIVATE",first_name:"PRIVATE",email:"PRIVATE"},
  referral_acceptances:null,
};
const admin={from(table){
 let row=database[table],columns;
 return {
  select(s){columns=s;return this},
  eq(k,v){if(row?.[k]!==v)row=null;return this},
  not(k,_,s){if(s.includes(row?.[k]))row=null;return this},
  maybeSingle(){return {data:row?Object.fromEntries(columns.split(",").map(k=>[k,row[k]])):null}}
 };
}};
class AccessError extends Error {}
const load=new Function("getSupabaseAdmin","AccessError",read("lib/leads-plumber.ts")+";return loadPlumberAssignment")(()=>admin,AccessError);
const get=()=>load("job","owner","user");
await assert.rejects(load("job","another","user"));
for(const status of ["offered","notified","viewed","declined","expired"]){
 database.lead_assignments.status=status;
 assert.ok(!JSON.stringify((await get()).lead).includes("PRIVATE"));
}
database.lead_assignments.status="accepted";
await assert.rejects(get());
database.referral_acceptances={assignment_id:"job",plumber_id:"owner",signed_by:"user"};
await assert.rejects(load("job","owner","different"));
assert.equal((await get()).lead.phone,"PRIVATE");
database.lead_assignments.status="lost";
assert.ok(!JSON.stringify((await get()).lead).includes("PRIVATE"));
database.lead_assignments.status="accepted";
database.lead_assignments.referral_offer=null;
database.referral_acceptances=null;
assert.equal((await get()).lead.phone,"PRIVATE");
database.leads.consent_share=false;
await assert.rejects(get());
console.log("Mocked lead ownership, contact privacy, consent and legacy access passed");

const leadId="a".repeat(36),selected="b".repeat(36);
let stored;
const db={from(table){return {select(){return this},eq(){return this},
  maybeSingle(){return {data:table==="leads"?{referral_policy:offer}:{offer}}},
  upsert(fields){stored=fields;return {error:null}}
}}};
const post=new Function("requireSameOrigin","requireAdmin","privateJson",read("app/api/admin/growth/route.ts")+";return POST")(
 ()=>{},async()=>({admin:db,user:{id:"tester"}}),(_,status)=>status||200);
const fee=patch=>post({json:()=>({action:"fee",id:leadId,value:1550,rate:10,collected:155,invoice_ref:"INV-01",bank_ref:"EFT-01",agreement_id:selected,...patch})});
for(const patch of [{rate:12},{invoice_ref:""},{bank_ref:""},{agreement_id:null},{collected:155.01},{collected:-1}])
  assert.equal(await fee(patch),400);
assert.equal(stored,undefined);
assert.equal(await fee({}),200);
assert.equal(stored.verified_by,"tester");
assert.equal(stored.collected,155);
console.log("Mocked rate, invoice, bank reference and overpayment checks passed");
