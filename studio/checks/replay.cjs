'use strict'
// Replay the locked blind input and rechecks directly against the current
// shipped script. No physical acquisition and no changes to original evidence.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {createHash}=require('node:crypto')
const base=path.resolve(__dirname,'../../revf/study'),first=path.join(base,'first-run')
const bytes=(...parts)=>fs.readFileSync(path.join(...parts))
const digest=b=>createHash('sha256').update(b).digest('hex')
const reference=(...parts)=>JSON.parse(bytes(first,...parts))
const setup=bytes(base,'load.cjs').toString().replace('../../Ohmkind.html','../../docs/index.html')
const m={exports:{}}
new Function('require','module','__dirname',setup)(require,m,base)
const {observe,app,hash,read}=m.exports
const file=path.join(first,'blind','observations.json.gz')
const receipt=reference('blind','receipt.json')
A.equal(receipt.input,digest(fs.readFileSync(file)))
A.equal(receipt.calls,digest(bytes(first,'blind','first.json')))
const inputs=read(file)
const elapsed=[],verdicts={}
for(const [id,value] of Object.entries(inputs)){
 const now=performance.now()
 try{
    const {d,raw}=observe(value,id)
    const {r}=app.diagnosisD(d,raw)
    verdicts[id]={decision:r.finding,pin:r.pin,nodes:r.graph.nodes,checks:r.checks,reason:r.reason}
 }catch(e){verdicts[id]={decision:'withheld',reason:e.message}}
 elapsed.push(performance.now()-now)
}
const immutable=reference('blind','first.json')
for(const q of Object.values(immutable))delete q.ms
A.deepStrictEqual(JSON.parse(JSON.stringify(verdicts)),immutable)
const records=read(path.join(first,'scoring','followups.json.gz'))
const traces={}
for(const [id,entries] of Object.entries(records)){
 const origin=observe(inputs[id],id)
 const w=app.makeProject(origin.d)
 w.readOnly=true;w.rev=origin.raw.revision
 const r=app.reviewD(w,origin.raw)
 A.equal(r.finding,verdicts[id].decision)
 const changes=[]
 for(const entry of entries){
    const {raw}=observe(entry,id)
    w.rev=raw.revision
    const result=app.reviewD(w,raw)
    changes.push({revision:w.rev,decision:result.finding,result:structuredClone(w.trace||null),checks:result.checks})
 }
 traces[id]={initial:r.finding,changes}
}
A.deepStrictEqual(JSON.parse(JSON.stringify(traces)),reference('scoring','rechecks.json'))
A.equal(Object.keys(verdicts).length,114)
A.equal(Object.keys(traces).length,84)
const percentile=p=>+elapsed.slice().sort((a,b)=>a-b)[Math.ceil(p*elapsed.length)-1].toFixed(3)
console.log(JSON.stringify({program:hash,source:receipt.input,synthetic:true,participants:0,hardware:false,firstDecisions:Object.keys(verdicts).length,
 differences:0,repairHistories:Object.keys(traces).length,attempts:Object.values(traces).reduce((t,r)=>t+r.changes.length,0),
 timing:'All 114 software calls in this replay, including uncertain controls. No acquisition or UI time.',
 p50ms:percentile(.5),p95ms:percentile(.95)}))
