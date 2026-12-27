// Synthetic replay. Classification deliberately does not open labels or repairs.
const fs=require('node:fs'),zlib=require('node:zlib'),A=require('node:assert/strict'),crypto=require('node:crypto'),path=require('node:path')
const api=require('./runtime.cjs'),here=path.join(__dirname,'../data')
function load(file){
 const b=fs.readFileSync(path.join(here,file))
 return JSON.parse(file.endsWith('.gz')?zlib.gunzipSync(b):b)
}
const save=(file,data)=>fs.writeFileSync(path.join(here,file),JSON.stringify(data,null,2)+'\n')
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(path.join(here,file))).digest('hex')
function observation(obj,id){
 const d=api.parseBench(obj.source,'Independent fixture','out'),raw=structuredClone(obj.raw)
 if(obj.samples)raw.capture={id:id+'-'+raw.revision,revision:raw.revision,binding:api.bindingD(d,raw),
    profile:'D-input-referred',calibrated:true,simultaneous:true,sequential:true,activePairs:1,samples:obj.samples}
 return {d,raw}
}
function classify(){
 const calls={},estimates={}
 for(const [id,record] of Object.entries(load('challenge.json.gz'))){
    const start=performance.now()
    try{
       const {d,raw}=observation(record,id)
       const {r}=api.diagnosisD(d,raw)
       calls[id]={decision:r.finding,pin:r.pin,candidates:r.candidates,checks:r.checks,nodes:r.graph.nodes}
    }catch(e){calls[id]={decision:'unknown',reason:e.message}}
    calls[id].ms=Number((performance.now()-start).toFixed(4))
 }
 for(const [id,record] of Object.entries(load('sweeps.json.gz'))){
    const start=performance.now(),r=api.identifyD(record)
    estimates[id]={decision:r.kind||r.status,value:r.value,reason:r.reason,bound:r.bound,ms:+(performance.now()-start).toFixed(4)}
 }
 save('calls.json',calls);save('estimates.json',estimates)
 save('build.json',Object.fromEntries(['../../BenchGuide-D.html','challenge.json.gz','sweeps.json.gz','calls.json','estimates.json'].map(f=>[f,hash(f)])))
 console.log('Frozen',Object.keys(calls).length,'decisions and',Object.keys(estimates).length,'impedance estimates.')
}
function grade(){
 for(const [f,h] of Object.entries(load('build.json')))A.equal(hash(f),h,'Freeze new first calls before grading '+f)
 const gold=load('ground-truth.json'),calls=load('calls.json'),inputs=load('challenge.json.gz'),repairs=load('repairs.json.gz')
 const trace={},stats={}
 const held=b=>['stale','unknown','possible-short'].includes(b)
 for(const f of ['all','passive','active','multistage']){
    const ids=Object.keys(gold).filter(i=>f==='all'||gold[i][0]===f)
    const n=ids.length,counts={},ms=ids.map(k=>calls[k].ms).sort((a,b)=>a-b)
    for(const id of ids){
      const k=gold[id][1]+' → '+calls[id].decision
      counts[k]=(counts[k]||0)+1
    }
    const count=fn=>ids.filter(i=>fn(gold[i][1],calls[i].decision)).length
    stats[f]={n,correct:count((a,b)=>a===b),accuracy:count((a,b)=>a===b)/n,coverage:count((a,b)=>!held(b))/n,
      misses:count((a,b)=>a!=='healthy'&&a!==b),false_alarms:count((a,b)=>a==='healthy'&&b!=='healthy'&&!held(b)),
      healthy:count(a=>a==='healthy'),missed_shorts:count((a,b)=>a==='short'&&b!=='short'),p50_ms:ms[Math.floor(n/2)],p95_ms:ms[Math.ceil(.95*n)-1],max_ms:ms.at(-1),counts}
 }
 for(const [id,record] of Object.entries(repairs)){
   const before=observation(inputs[id],id),after=observation(record,id)
   const w=api.makeProject(before.d);w.readOnly=true
   w.rev=before.raw.revision;api.reviewD(w,before.raw)
   w.rev=after.raw.revision;api.reviewD(w,after.raw)
   trace[id]={...w.trace,action:'one oracle restoration',recheck:w.report.checks}
 }
 stats.interventions=Object.keys(trace).length;stats.verified=Object.values(trace).filter(t=>t.accepted).length
 stats.dc_blind=Object.keys(gold).filter(i=>gold[i][1]==='capacitance'&&calls[i].checks?.dc?.pass&&calls[i].checks?.db?.pass===false&&calls[i].checks?.step?.pass===false).length
 const estimates=load('estimates.json'),answers=load('sweep-key.json')
 stats.rlc={}
 for(let k of ['R','C','L','ambiguous']){
    const ids=Object.keys(answers).filter(i=>answers[i][0]===k)
    const hit=ids.filter(i=>k===estimates[i].decision)
    const errors=k==='ambiguous'?[]:hit.map(i=>Math.abs(estimates[i].value/answers[i][1]-1))
    stats.rlc[k]={n:ids.length,correct:hit.length,max_relative_error:errors.length?Math.max(...errors):null}
 }
 save('repair-log.json',trace);save('summary.json',stats)
 console.log(JSON.stringify(stats,null,2))
 for(let f of ['all','active','multistage','passive']){
    const v=stats[f]
    A(v.accuracy>=.90&&v.coverage>=.95&&v.false_alarms/v.healthy<=.05&&v.missed_shorts===0&&v.p95_ms<2000,'Target missed for '+f)
 }
 for(let k of ['R','C','L'])A(stats.rlc[k].correct/stats.rlc[k].n>=.95&&stats.rlc[k].max_relative_error<=.05)
 A.equal(stats.rlc.ambiguous.correct,28)
 A.equal(stats.dc_blind,18);A.equal(stats.verified,126)
}
if(process.argv[2]==='classify')classify()
else if(process.argv[2]==='grade')grade()
else throw Error('Run classify or grade')
