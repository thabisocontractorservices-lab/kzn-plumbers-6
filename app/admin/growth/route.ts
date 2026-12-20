import {requireAdmin,accessFailure} from "@/lib/server-access";
export const dynamic="force-dynamic";
export async function GET(request:Request){
  try{await requireAdmin(request)}catch(e){return accessFailure(e)}
  return new Response(documentHtml,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","X-Robots-Tag":"noindex","X-Content-Type-Options":"nosniff","Content-Security-Policy":"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"}})
}
const documentHtml=String.raw`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KZN Plumbers · Growth Centre</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f1f7fc;color:#123351;font:15px/1.5 system-ui}main{max-width:1080px;margin:auto;padding:4vw 20px}header{background:#094a80;color:white;padding:16px 5%;font-weight:750}h1{font-size:clamp(28px,4vw,40px);letter-spacing:-1.5px;margin:6px 0}h2{font-size:19px;margin:4px 0 12px}button,label,select{display:inline-block;font:inherit;font-weight:600;padding:10px 14px;border:1px solid #cbdbe8;border-radius:10px;color:#094a80;background:white;margin:3px;cursor:pointer}button:hover,label:hover{box-shadow:0 2px 8px #14437324}.green{background:#087849;color:white;border-color:transparent}section,article{background:white;border:1px solid #dae7f2;border-radius:16px;padding:19px;margin:15px 0}#metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}article{margin:0}b{display:block;font-size:25px}small,#source{color:#49657f}table{border-collapse:collapse;width:100%;font-size:14px}td,th{padding:12px 7px;text-align:left;border-bottom:1px solid #e6eef6}td:first-child{min-width:180px;max-width:320px;overflow-wrap:anywhere;font-weight:650}td:last-child{min-width:175px;color:#08734b}th{color:#607488}#report{white-space:pre-wrap}#msg{color:#9c4206}#files{width:1px;opacity:0}label:focus-within{outline:2px solid blue}#chart svg{width:100%;height:100px}a{color:inherit} @media(max-width:650px){#metrics{grid-template-columns:1fr 1fr}section,article{padding:12px}main{padding:14px}button,label,select{font-size:14px}}
details{padding:12px 0;border-bottom:1px solid #dae7ef;overflow-wrap:anywhere}summary{cursor:pointer;color:#085288}#jobs{max-height:420px;overflow:auto}#jobs input{display:inline-block;width:125px;padding:8px;margin:6px;border:1px solid #a6bfd3;border-radius:6px}#jobs input[readonly]{background:#ebf2f7}#jobs label{max-width:100%;margin:3px 0;padding:6px}#jobs select{max-width:100%}#jobs form{background:#f1f7fc;padding:10px;display:flex;flex-wrap:wrap;gap:5px}textarea{width:100%;padding:12px}#changes{overflow-wrap:anywhere}</style><header>KZN PLUMBERS　 /　 ADMIN <a id="back" href="/admin" style="float:right">Workspace</a></header>
<main><h1>Growth Centre</h1><div id="source"></div>
<section><label class="green">Import CSV files<input id="files" type="file" multiple accept=".csv"></label><form style="display:inline" method="post" action="/api/admin/growth/google/start"><button type="submit">Connect Google</button></form><span id="online"><button id="sync">Refresh Google</button><button id="saved">Latest weekly snapshot</button></span><button id="download">Save action plan</button><br><small>Choose Chart.csv, Queries.csv and Pages.csv from one extracted Search Console export together. Each import replaces the view.</small><div id="msg" role="status"></div></section>
<div id="metrics"></div><section id="leads" hidden><h2>Current lead activity · all channels</h2><div id="counts"></div><small>Requests created in the last 28 days, excluding invalid and duplicate records. Independent of imported search dates.</small></section><section hidden id="tracking"><h2>Job follow-up & commission</h2><small>Latest 200 valid requests across all dates and channels. Update statuses by reference in <a href="/admin/leads">Leads</a>. Record eligible receipts for completed jobs and the cumulative commission verified on your bank statement. No payments are taken. <a href="/admin/agreements">Referral agreements</a></small><p id="revenue" role="status">Loading…</p><p id="pipeline"></p><details><summary>Most requested services by area</summary><p id="areas"></p></details><div id="jobs"></div></section><section id="trend"><h2>Daily search clicks</h2><div id="chart"></div><div id="changes"></div><div id="compare"></div></section>
<section><h2>Where to focus this week</h2><select id="mode" aria-label="Search breakdown"><option>Queries</option><option>Pages</option></select><select id="filter" aria-label="Filter opportunities"><option>All opportunities</option><option>Local service intent</option><option>Positions 4–15</option><option>Low CTR in top 10</option></select>
<p id="summary"></p><div style="overflow:auto"><table><thead><tr><th>Search opportunity</th><th>Clicks</th><th>Impressions</th><th>CTR</th><th>Position</th><th>Suggested test</th></tr></thead><tbody id="rows"></tbody></table></div>
<small>Minimum 30 impressions. Ranked by exposure, position and likely service intent. CTR below 2% is a review flag. Results are hypotheses, not forecasts. Pages and queries are separate totals.</small></section>
<section><h2>Weekly brief</h2><div id="report"></div><div id="ai"><button id="draft" class="green">Draft AI recommendations</button><br><small>Only the top five visible rows and metrics go to OpenAI. Check for sensitive terms first. No publishing.</small></div></section><section hidden id="plans"><h2>SEO review queue</h2><small>One test per page. Approval records your decision only. Mark implemented after publishing separately. Latest 50 tests.</small><p><button id="copyPlan">Copy current brief</button></p><textarea id="proposal" aria-label="Proposed test" maxlength="6000" rows="5" placeholder="Page URL, proposed change and success measure"></textarea><button class="green" id="propose">Queue for review</button><div id="queue"></div></section></main>
<script>
const $=id=>document.getElementById(id), online=location.pathname==='/admin/growth'&&location.protocol.startsWith('http');
let data={source:"Import an export or refresh Google to begin."}, ranked=[], revision=0;
function parse(text){
 const rows=[];let row=[],field='',quoted=false;
 for(let i=0;i<=text.length;i++){
 const c=text[i]??'\n';
 if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++}else quoted=!quoted}
 else if(!quoted&&c===','){row.push(field);field=''}
 else if(!quoted&&c==='\n'){row.push(field);if(row.some(x=>x.trim()))rows.push(row);field='';row=[]}
 else if(c!=='\r')field+=c}
 if(quoted||rows.length<2)throw Error('Incomplete CSV.');
 const head=rows.shift().map(x=>x.trim().toLowerCase()),key={'date':'Chart','top queries':'Queries','top pages':'Pages'}[head[0]];
 if(!key||!['clicks','impressions','position'].every(x=>head.includes(x)))throw Error('Choose only English Chart, Queries or Pages CSV files.');
 return [key,rows.map(r=>{
 const num=k=>Number((r[head.indexOf(k)]||'').replace(/,/g,'').trim()||NaN);
 const a=[r[0],num('clicks'),num('impressions'),num('position')];
 if(!r[0]||!a.slice(1).every(n=>Number.isFinite(n)&&n>=0)||a[1]>a[2]||(key==='Chart'&&!/^\d{4}-\d\d-\d\d$/.test(r[0])))throw Error('Check CSV dates and numeric fields.');
 return a})]}
function totals(rows){const c=rows.reduce((s,r)=>s+r[1],0),i=rows.reduce((s,r)=>s+r[2],0);return [c,i,i?(100*c/i).toFixed(2)+'%':'—',i?(rows.reduce((s,r)=>s+r[2]*r[3],0)/i).toFixed(1):'—']}
function rank(list,f){return list.filter(r=>r[2]>=30).map(([key,c,i,p])=>{
 const service=/geyser|blocked|drain|burst|repair|leak|toilet|emergency|near me|plumbers? (in |near )?(durban|ballito|pietermaritzburg|pinetown)/i.test(key);
 const low=p<=10&&c/i<.02,near=p>=4&&p<=15;
 const action=low?'Review title and search intent':p>15?'Check relevance and internal links':p>7?'Expand local service details':'Test the estimate call to action';
 return {key,c,i,p,ctr:(100*c/i).toFixed(2)+'%',action,score:i*(service?2:1)*(near?2:1)*(low?1.5:1),show:[true,service,near,low][f]}
 }).filter(x=>x.show).sort((a,b)=>b.score-a.score)}
function render(){
 revision++;const dates=[...(data.Chart||[])].sort((a,b)=>a[0].localeCompare(b[0]));
 const mode=$('mode').value,list=data[mode]||[],base=dates.length?dates:list;
 $('source').textContent=data.source+(dates.length?' · '+dates[0][0]+' – '+dates.at(-1)[0]:' · Selected rows only');
 $('metrics').innerHTML=totals(base).map((n,i)=>'<article>'+['Clicks','Impressions','CTR','Avg. position'][i]+'<b>'+n.toLocaleString('en-ZA')+'</b></article>').join('');
 $('trend').hidden=!dates.length;
 const peak=Math.max(1,...dates.map(x=>x[1]));
 $('chart').innerHTML='<svg viewBox="0 0 1000 100" preserveAspectRatio="none"><polyline fill="none" stroke="#0879c2" stroke-width="3" vector-effect="non-scaling-stroke" points="'+dates.map((r,i)=>1000*i/Math.max(1,dates.length-1)+','+(96-92*r[1]/peak)).join(' ')+'"/></svg>';
 $('compare').textContent=dates.length>=28?'Latest 14 reported days · '+totals(dates.slice(-14))[0]+' clicks vs '+totals(dates.slice(-28,-14))[0]+' in the previous 14.':'Peak · '+peak+' clicks';
 ranked=rank(list,$('filter').selectedIndex);compareWeeks();
 $('summary').textContent=list.length?'Showing '+Math.min(30,ranked.length)+' of '+ranked.length+' candidates':'Import '+mode+'.csv or change the breakdown.';
 $('rows').replaceChildren();ranked.slice(0,30).forEach(x=>{const tr=$('rows').insertRow();[x.key,x.c,x.i,x.ctr,x.p.toFixed(1),x.action].forEach(v=>tr.insertCell().textContent=v)});
 $('report').textContent=ranked.slice(0,3).map((x,i)=>(i+1)+'. '+x.key+' — '+x.action).join('\n')||'No matching opportunities yet.';
 $('draft').disabled=!ranked.length}
function show(d){data=d;$('mode').selectedIndex=d.Queries?.length?0:1;$('filter').selectedIndex=0;render()}
$('files').onchange=async e=>{try{const d={source:'Local import'};for(const file of e.target.files){if(file.size>5000000)throw Error('Maximum 5 MB per CSV.');const [key,r]=parse(await file.text());if(d[key])throw Error('Select one file per breakdown.');d[key]=r}if(Object.keys(d).length>1)show(d);$('msg').textContent=''}catch(e){$('msg').textContent=e.message}finally{$('files').value=''}};
$('mode').onchange=$('filter').onchange=render;
$('download').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([$('source').textContent+'\n'+$('mode').value+' · '+$('filter').value+'\n'+$('report').textContent+'\n\n'+ranked.slice(0,30).map(x=>[x.key,x.i+' impressions',x.ctr,x.action].join(' · ')).join('\n')],{type:'text/plain'}));a.download='KZN-weekly-plan.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
async function request(action){
 const before=revision,button=$(action);button.disabled=true;$('msg').textContent='Working…';
 try{const r=await fetch('/api/admin/growth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,rows:action==='draft'?ranked.slice(0,5).map(({key,i,c,p})=>[key,i,c,p]):undefined})});
 const out=await r.json();if(before!==revision){$('msg').textContent='View changed. Previous response discarded.';return}
 if(!r.ok)throw Error(out.error||'Sign in again.');
 if(action==='draft')$('report').textContent=out.brief;else show(out);
 $('msg').textContent=''}catch(e){$('msg').textContent=e.message}finally{button.disabled=action==='draft'&&!ranked.length}}
for(const k of ['saved','sync','draft'])$(k).onclick=()=>request(k);
for(const k of ['online','back','ai'])$(k).hidden=!online;
let archive=[];
async function send(action,fields={}){
 const r=await fetch('/api/admin/growth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...fields})});
 const result=await r.json();
 if(!r.ok)throw Error(result.error||'Sign in again');
 return result;
}
function add(parent,tag,label){
 const n=document.createElement(tag);n.textContent=label;parent.append(n);return n;
}
function compareWeeks(){
 const box=$('changes');box.replaceChildren();
 if(!data.source.startsWith('Google')||!data.Chart?.length)return;
 const end=x=>Date.parse(x.Chart.at(-1)[0]);
 const older=archive.filter(x=>end(x)<end(data));
 const prior=older.find(x=>end(data)-end(x)>=28*86400000)||older[0];
 if(!prior){box.textContent='Waiting for an earlier Monday snapshot.';return}
 const gap=(end(data)-end(prior))/86400000;
 const delta=n=>(n>0?'+':'')+n;
 const now=totals(data.Chart),then=totals(prior.Chart);
 add(box,'p','Compared with '+prior.Chart[0][0]+' – '+prior.Chart.at(-1)[0]+(gap<28?' · Overlapping windows':' · Separate windows')+' · '+delta(now[0]-then[0])+' clicks · '+delta(now[1]-then[1])+' impressions');
 const previous=new Map(prior[$('mode').value].map(r=>[r[0],r]));
 for(const x of ranked.slice(0,5)){
  const b=previous.get(x.key);
  add(box,'div',x.key+' · '+(b?delta(x.c-b[1])+' clicks · '+delta(x.i-b[2])+' impressions · position '+b[3].toFixed(1)+' → '+x.p.toFixed(1):'Unreported in earlier list'));
 }
}
const money=c=>'R'+(c/100).toFixed(2);
async function saveRecord(button,action,fields){
 button.disabled=true;
 try{
  await send(action,fields);
  if(action==='propose')$('proposal').value='';
  await board();
 }catch(e){alert(e.message)}finally{button.disabled=false}
}
async function board(){
 const {jobs,tests}=await send('board');
 const queue=$('queue');queue.replaceChildren();
 for(const t of tests){
  const block=add(queue,'details','');
  const due=t.started_at?new Date(Date.parse(t.started_at)+28*86400000).toISOString().slice(0,10):'';
  add(block,'summary',(due?'Review '+due:t.approved_at?'Approved':'Pending')+' · '+t.plan.slice(0,65));
  add(block,'p',t.plan+'\n'+t.baseline).style.whiteSpace='pre-wrap';
  if(!due){
   const b=add(block,'button',t.approved_at?'Mark implemented today':'Approve for editing');
   b.onclick=()=>saveRecord(b,t.approved_at?'start':'approve',{id:t.id});
  }
 }
 const list=$('jobs');list.replaceChildren();
 let due=0,paid=0,missing=0;
 const stages={},areas=new Map();
 for(const j of jobs){
  stages[j.status]=(stages[j.status]||0)+1;
  const key=j.area_label+' · '+j.service_label;
  areas.set(key,(areas.get(key)||0)+1);
  if(['lost','expired'].includes(j.status))continue;
  const f=Array.isArray(j.growth_fees)?j.growth_fees[0]:j.growth_fees;
  const age=Math.max(0,Math.floor((Date.now()-Date.parse(j.created_at))/3600000));
  const task=({new:'Contact homeowner',qualified:'Assign plumber',matched:'Confirm assignment',sent:'Check plumber response',accepted:'Confirm customer contact',contacted:'Request quote',quoted:'Follow up on quote',won:'Check completion',no_plumber:'Find another plumber',completed:'Record final value'})[j.status]||'Review';
  const item=add(list,'details','');
  const summary=add(item,'summary',j.ref+' · '+key+' · '+j.status+' · '+age+'h old · '+task);
  if(j.status!=='completed')continue;
  if(f){
   const fee=Math.round(Math.round(f.value*100)*Math.round(f.rate*100)/10000);
   const received=Math.round(f.collected*100);
   due+=fee;paid+=received;
   summary.textContent=j.ref+' · '+key+' · completed · '+money(fee-received)+' outstanding';
  }else missing++;
  if(j.referral_policy && !j.agreements.length){
   add(item,'p','No signed referral found. Review with the plumber before recording fees.');continue;
  }
  const form=add(item,'form','');
  let select;
  if(j.referral_policy){
   select=add(add(form,'label','Paid plumber '),'select','');
   select.required=true;
   add(select,'option','Choose the business').value='';
   for(const a of j.agreements){
    const opt=add(select,'option',a.business+' · '+(a.offer.bps/100)+'% · '+a.offer.basis);
    opt.value=a.assignment_id;
    if(f?.agreement_id===opt.value)opt.selected=true;
   }
   if(f?.agreement_id)select.disabled=true;
   add(form,'p','Exclude VAT and refunded amounts. For labour agreements exclude materials too. Record the full eligible amount paid by the customer to date.');
  }else add(form,'p','Outside programme. Enter only a separately agreed rate. Leave unsaved if the fee is unknown.');
  for(const [name,label,val] of [['value','Eligible receipts R',f?.value??''],['rate','Agreed %',f?.rate??''],['collected','Commission received R',f?.collected??0]]){
   const field=add(add(form,'label',label+' '),'input','');
   Object.assign(field,{name,type:'number',min:name==='value'?'0.01':'0',max:name==='rate'?'100':'99999999',step:'0.01',required:true,value:val});
  }
  if(select){
   form.elements.rate.readOnly=true;
   select.onchange=()=>{const a=j.agreements.find(a=>a.assignment_id===select.value);form.elements.rate.value=a?a.offer.bps/100:''};
  }
  for(const [name,label] of [['invoice_ref','Invoice reference'],['bank_ref','Verified EFT reference']]){
   const el=add(add(form,'label',label+' '),'input','');
   Object.assign(el,{name,maxLength:100,value:f?.[name]||'',required:name==='invoice_ref'&&!!select});
  }
  const b=add(form,'button','Save amounts');
  form.onsubmit=e=>{
   e.preventDefault();
   const v=new FormData(form);
   if(Number(v.get('collected'))>0 && (!String(v.get('bank_ref')).trim() || !confirm('Have you verified this cumulative commission against the bank statement?'))){
    alert('Only record verified funds and include a bank reference.');return;
   }
   saveRecord(b,'fee',{id:j.id,agreement_id:select?.value,value:Number(v.get('value')),rate:Number(v.get('rate')),collected:Number(v.get('collected')),invoice_ref:v.get('invoice_ref'),bank_ref:v.get('bank_ref')});
  };
 }
 $('revenue').textContent='Commission on recorded receipts '+money(due)+' · Received '+money(paid)+' · Outstanding '+money(due-paid)+' · '+missing+' completed without amounts';
 $('pipeline').textContent=Object.entries(stages).map(([s,n])=>s+' '+n).join(' · ')||'No records';
 $('areas').textContent=[...areas].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([s,n])=>s+' ('+n+')').join(' | ');
}
if(online){
 $('tracking').hidden=$('plans').hidden=false;
 $('copyPlan').onclick=()=>{$('proposal').value=$('report').textContent};
 $('propose').onclick=()=>{
  if(!ranked.length||!$('proposal').value.trim())return alert('Load data and enter a test first.');
  const baseline=$('source').textContent+'\n'+ranked.slice(0,5).map(x=>x.key.slice(0,500)+' · '+x.c+' clicks · '+x.i+' impressions · '+x.ctr+' CTR · position '+x.p.toFixed(1)).join('\n');
  if(confirm('Save this test and the top five visible rows to the admin database?'))saveRecord($('propose'),'propose',{plan:$('proposal').value,baseline});
 };
 board().catch(e=>{$('revenue').textContent=e.message});
 send('history').then(rows=>{
  archive=rows.map(r=>r.payload);
  if(archive.length&&revision===1&&!connection)show(archive[0]);else compareWeeks();
 }).catch(e=>{$('changes').textContent=e.message});
}

show(data);
const connection=new URLSearchParams(location.search).get('google');
if(connection)$('msg').textContent=connection==='connected'?'Connected. Click Refresh Google.':'Connection failed. Check admin session, owner account, API, redirect URI and database setup.';
if(online)fetch('/api/admin/growth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'leads'})}).then(r=>r.json()).then(d=>{
 if(typeof d.valid!=='number')throw Error();
 $('counts').textContent=d.valid+' requests · '+d.completed+' marked completed';
}).catch(()=>{$('counts').textContent='Lead counts unavailable.'}).finally(()=>{$('leads').hidden=false});
</script></html>
`;
