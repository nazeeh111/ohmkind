// Run classification without loading any answer files. Freeze calls before grading.
const fs=require('fs'),zlib=require('zlib'),assert=require('node:assert/strict'),crypto=require('crypto')
const api=require('./runtime.cjs')
const path='revc/data/'
function load(p){
 const buf=fs.readFileSync(path+p)
 return JSON.parse(p.endsWith('gz')?zlib.gunzipSync(buf):buf)
}
const save=(p,d)=>fs.writeFileSync(path+p,JSON.stringify(d,null,2)+'\n')
function evidence(raw){
 const w=new api.Watch(),d=api.parseDesign(raw.source)
 for(let f of raw.frames)w.ingest(f,f.ms)
 if(!w.stable)throw Error('Unstable snapshot')
 let e={revision:raw.revision,decoded:w.stable,inventory:raw.inventory,pairs:raw.pairs,readings:raw.readings,load:raw.load,contacts:raw.contacts,dt:50e-6,profile:'generated C sensor challenge'}
 if(raw.samples)e.capture={id:'replay-'+e.revision,origin:'synthetic',simultaneous:true,sequential:true,samples:raw.samples,basis:api.basis(d,e)}
 return {d,e}
}
function classify(){
 const inputs=load('challenge.json.gz'),sweeps=load('sweeps.json.gz')
 let guesses={},estimates={}
 for(let [id,v] of Object.entries(inputs)){
   const t=performance.now()
   try{let {d,e}=evidence(v);const r=api.assess(d,e)
      guesses[id]={ms:performance.now()-t,decision:r.finding,pin:r.pin,checks:r.checks,nodes:r.graph.nodes}
   }catch(e){guesses[id]={ms:performance.now()-t,decision:'unknown',error:e.message}}
 }
 for(let [id,v] of Object.entries(sweeps)){
    const r=api.identify(v)
    estimates[id]={decision:r.kind||r.status,value:r.value,reason:r.reason,bound:r.bound}
 }
 save('calls.json',guesses);save('estimates.json',estimates)
 save('build.json',Object.fromEntries(['BenchGuide-C.html',...['challenge.json.gz','sweeps.json.gz','calls.json','estimates.json'].map(f=>path+f)].map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')])))
}
function grade(){
 for(let [f,sha] of Object.entries(load('build.json')))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'),sha)
 const gold=load('ground-truth.json'),calls=load('calls.json'),inputs=load('challenge.json.gz'),repairs=load('repairs.json.gz'),trace={}
 const stats={}
 for(const f of ['all','passive','active','multistage']){
    const ids=Object.keys(gold).filter(i=>f==='all'||gold[i][0]===f)
    const n=ids.length,counts={},ms=ids.map(k=>calls[k].ms).sort((a,b)=>a-b)
    for(const id of ids){
      const k=gold[id][1]+' → '+calls[id].decision
      counts[k]=(counts[k]||0)+1
    }
    const count=fn=>ids.filter(i=>fn(gold[i][1],calls[i].decision)).length
    stats[f]={n,accuracy:count((a,b)=>a===b)/n,coverage:count((a,b)=>b!=='unknown')/n,
      misses:count((a,b)=>a!=='healthy'&&a!==b),false_alarms:count((a,b)=>a==='healthy'&&b!=='healthy'&&b!=='unknown'),
      healthy:count(a=>a==='healthy'),missed_shorts:count((a,b)=>a==='short'&&b!=='short'),p95_ms:ms[Math.ceil(.95*n)-1],counts}
 }
 for(const [id,raw] of Object.entries(repairs)){
   const before=evidence(inputs[id]),after=evidence(raw)
   trace[id]={...api.verifyRepair(before.d,before.e,after.e),action:'oracle restore',recheck:api.assess(after.d,after.e).checks}
 }
 stats.interventions=Object.keys(trace).length;stats.verified=Object.values(trace).filter(t=>t.accepted).length
 stats.dc_blind=Object.keys(gold).filter(i=>gold[i][1]==='capacitance'&&calls[i].checks?.dc?.pass&&calls[i].checks?.db?.pass===false).length
 save('repair-log.json',trace)
 const estimates=load('estimates.json'),answers=load('sweep-key.json')
 stats.rlc={}
 for(let k of ['R','C','L','ambiguous']){
    const ids=Object.keys(answers).filter(i=>answers[i][0]===k)
    const hit=ids.filter(i=>k===estimates[i].decision)
    const errors=k==='ambiguous'?[]:hit.map(i=>Math.abs(estimates[i].value/answers[i][1]-1))
    stats.rlc[k]={n:ids.length,correct:hit.length,max_relative_error:errors.length?Math.max(...errors):null}
 }
 save('summary.json',stats)
 for(const k of ['contact','capacitance','healthy']){
    const id=Object.keys(gold).find(i=>gold[i][0]==='passive'&&gold[i][1]===k)
    const {d,e}=evidence(inputs[id])
    save('../examples/'+k+'-record.json',{format:'BenchGuide-C-evidence',title:'RC sensor record',source:d.source,out:d.out,evidence:e})
    if(repairs[id])save('../examples/'+k+'-repaired.json',{format:'BenchGuide-C-evidence',title:'RC sensor record',source:d.source,out:d.out,evidence:evidence(repairs[id]).e})
 }
 console.log(JSON.stringify(stats,null,2))
 for(let k of ['all','passive','active','multistage']){
   let v=stats[k]
   assert(v.accuracy>=.90&&v.coverage>=.95&&v.false_alarms/v.healthy<=.05&&v.missed_shorts===0&&v.p95_ms<2000)
 }
 for(let k of ['R','C','L'])assert(stats.rlc[k].correct>=19&&stats.rlc[k].max_relative_error<=.05)
 assert.equal(stats.rlc.ambiguous.correct,20)
 assert.equal(stats.dc_blind,15);assert.equal(stats.verified,105)
}
if(process.argv[2]==='classify')classify()
else if(process.argv[2]==='grade')grade()
else throw Error('Run classify or grade')
