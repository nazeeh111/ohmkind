'use strict'
// No new classification is substituted for the frozen decision. Replay the
// observed failure and keep every unsuccessful and successful recheck.
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict')
const {app,observe,digest,doc,read,hash}=require('./load.cjs')
const base=path.resolve(process.argv[2]),blind=name=>path.join(base,'blind',name)
const stamp=doc(blind('receipt.json'))
A.equal(stamp.bundle,hash)
A.equal(digest(fs.readFileSync(blind('first.json'))),stamp.calls)
A.equal(digest(fs.readFileSync(blind('observations.json.gz'))),stamp.input)
const first=doc(blind('first.json')),inputs=read(blind('observations.json.gz'))
const later=read(path.join(base,'scoring/followups.json.gz'))
const logs={}
for(const [id,records] of Object.entries(later)){
 const origin=observe(inputs[id],id)
 const w=app.makeProject(origin.d)
 w.readOnly=true;w.rev=origin.raw.revision
 const checks=[]
 try{
    const r=app.reviewD(w,origin.raw)
    A.equal(r.finding,first[id].decision)
    for(const next of records){
       const {raw}=observe(next,id)
       w.rev=raw.revision
       const report=app.reviewD(w,raw)
       checks.push({revision:w.rev,decision:report.finding,result:structuredClone(w.trace||null),checks:report.checks})
    }
    logs[id]={initial:first[id].decision,changes:checks}
 }catch(e){logs[id]={initial:first[id].decision,changes:checks,reason:e.message}}
}
fs.writeFileSync(path.join(base,'scoring/rechecks.json'),JSON.stringify(logs,null,2)+'\n',{flag:'wx'})
console.log('Replayed the possible repairs of',Object.keys(logs).length,'specimens.')
