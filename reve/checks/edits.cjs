'use strict'
const A=require('node:assert/strict'),a=require('../index.cjs'),fs=require('node:fs'),path=require('node:path')
const {before,after}=a.recordingsE,js=JSON.stringify
const go=(s,...cmd)=>{for(const id of cmd)a.action(s,id);return s}
const edited=()=>go(a.load(js(before),'before.json'),'e-bench:file','e-bench:edit')
const facts={paths:[],alterations:[],rejected:0,origin:'simulated'}
function rejected(fn){
 A.throws(fn)
 facts.rejected++
}
for(const dest of ['direct','prior','studio','open','pending','studio-recent','global-reopen']){
 let s=edited()
 const saved=a.action(s,'e-bsave:pending')
 const prev=JSON.parse(saved.body)
 A.equal(prev.format,'BenchGuide-E-pending-1')
 const restored=a.restoreD(prev)
 A(!a.reportedE(restored.w)&&restored.w.waitingE)
 if(dest==='prior')go(s,'e-menu:make','e-draft:0','e-plan','e-accept','e-menu:studio','e-studio:prior','e-return','e-menu:bench')
 if(dest==='studio'||dest==='studio-recent')go(s,'e-menu:studio','e-studio:resume','go:import')
 if(dest==='studio-recent'){
    go(s,'kit:passive','recent:0')
    A(s.w.waitingE)
 }
 if(dest==='pending')s=go(a.load(saved.body,saved.filename),'e-bench:file')
 if(dest==='global-reopen')go(s,'e-menu:make','e-draft:0','e-plan','e-accept')
 if(dest!=='global-reopen'){
    A.equal(s.w.rev,8);A(a.benchE(s).pending, dest)
    A.equal(a.reportedE(s.w),null)
    const v=a.renderScreen(s,1360,true)
    A(!v.svg.includes('0.096 V'))
 }
 function intake(obj){
    if(dest==='studio'||dest==='studio-recent'){
       a.assignField(s,'source',js(obj));a.action(s,'import')
    }else if(dest==='open'||dest==='global-reopen'){
       go(s,'e-menu:open');a.assignField(s,'source',js(obj));go(s,'e-open','e-bench:file')
    }else a.addSurveyE(s,js(obj))
 }
 rejected(()=>intake(before))
 if(dest!=='global-reopen')A(!s.w.report&&!s.w.evidence&&!s.w.trace)
 intake(after)
 A(a.benchFactsE(s.w).accepted,dest);A.deepEqual(s.w.observed.map(r=>r.revision),[7,8])
 facts.paths.push({dest,before:s.w.trace.from,after:s.w.trace.to,failed:s.w.trace.failed,accepted:s.w.trace.accepted})
}
const s=edited(),bad=structuredClone(after)
bad.raw.capture.samples.step[19]=0
a.addSurveyE(s,js(bad))
A(!s.w.trace.accepted)
const saved=a.exportD(s)
A.equal(a.restoreD(saved).w.trace.accepted,false)
for(const [what,change] of [
 ['step',r=>r.capture.samples.step[19]=after.raw.capture.samples.step[19]],
 ['first gain',r=>r.capture.samples.db[0]=1],
 ['time',r=>r.capture.blockTimes[9]='9746250001'],
 ['capture id',r=>r.capture.id='renamed'],
 ['pair',r=>r.capture.pair.reverse()],
 ['contact',r=>Object.values(r.contacts)[0].samples[0][0]+=.01],
 ['phase',r=>r.capture.samples.phase[0]+=1],
 ['DC',r=>r.capture.samples.dc[0]=1]
]){
  const test=structuredClone(saved)
  change(test.surveys.at(-1))
  rejected(()=>a.restoreD(test));rejected(()=>a.load(js(test),'changed.json'))
  facts.alterations.push(what)
}
const packet=JSON.parse(a.action(s,'e-bsave:survey').body)
packet.raw.capture.samples.step[19]=after.raw.capture.samples.step[19]
rejected(()=>a.load(js(packet),'altered-survey.json'))
// Replaying a bundled teaching example is explicit. No old file is read back as a new measurement.
go(s,'e-bench:ad2','e-bench:edit','e-bench:fresh','e-bench:ad2')
A.equal(s.w.report.finding,'performance')
A(!s.w.trace)
console.log(facts.paths.length,'edit lifecycles,',facts.rejected,'stale or modified imports denied. Valid newer records all linked to the prior failure.')
if(process.argv.includes('--record'))fs.writeFileSync(path.join(__dirname,'../data/edits.json'),js(facts)+'\n')
