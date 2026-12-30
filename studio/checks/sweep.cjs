'use strict'
// Extend a copy of the simulated two-channel record. The synthetic
// fixture is built in another workspace. Never alter the source survey.
const a=require('../api.cjs'),x=a.DockBG,A=require('node:assert/strict')
function buildSweep(ref='R1'){
 const u=x.fresh(a.start())
 x.launchStation(u,'ad2')
 const template=x.assessedLab(x.currentLab(u))
 A.equal(template.raw.origin,'simulated')
 x.launchStation(u,'passive')
 const q=x.currentLab(u)
 for(const [k,h] of Object.entries(template.w.plan.map)){
   x.action(u,'lab:select:'+k)
   x.action(u,'lab:socket:'+h)
 }
 Object.assign(q.core.w.device.values,template.w.evidence.readings)
 x.action(u,'lab:inspect')
 const {w}=x.assessedLab(q)
 A(!w.readOnly&&w.rev===template.w.rev)
 A.deepEqual(w.placed,template.w.plan.map)
 const z=structuredClone(template.raw)
 const body=z.bodies.find(b=>b.ref===ref)
 const sample=a.practiceSweep(w,ref)
 body.sweep={...sample,fixture:z.fixture,boardSeq:z.frames.at(-1).seq,origin:z.origin,reboundChecked:true,stimuliDisconnected:true}
 body.source='sweep';body.value=null
 z.capture.binding=a.bindingD(template.w.d,z)
 return {format:'BenchGuide-D-survey',title:'Synthetic value plus timed response',source:template.w.d.source,out:template.w.d.out,raw:z}
}
function openSweep(doc){
 const u=x.fresh(a.start())
 x.importData(u,JSON.stringify(doc),'sweep.json');x.action(u,'confirm-file')
 return u
}
let used=0,invalidated=0
for(const ref of ['R1','C1']){
 const doc=buildSweep(ref),frozen=JSON.stringify(doc)
 const u=openSweep(doc),q=x.currentLab(u),w=q.core.w
 const before=JSON.stringify(w)
 A(w.readOnly)
 x.action(u,'fx:open')
 const v=x.fxSession(u)
 A.equal(v.rows.length,8)
 A.deepEqual(v.answer.groups.map(g=>g.ref),['R1','C1'])
 A.equal(v.sweeps.length,1)
 const t=x.meterResult(q,ref)
 A.equal(t.status,'identified')
 A.match(x.render(u),new RegExp('Include '+ref+' sweep'))
 x.action(u,'fx:reuse')
 A.equal(v.rows.length,9)
 const r=v.rows.at(-1)
 A.equal(r.part,ref);A.equal(r.route,t.route)
 A.deepEqual([r.low,r.high],t.range)
 A.equal(r.origin,'simulated');A.equal(r.source,'sweep')
 A.equal(v.answer.status,'isolated')
 A.equal(v.answer.groups[0].ref,ref==='R1'?'C1':'R1')
 A.throws(()=>x.action(u,'fx:reuse'))
 const saved=JSON.parse(x.action(u,'fx:export').file.body)
 A.deepEqual(saved.rows.at(-1),r)
 A(!saved.hardwarePermit&&!saved.repairEvidence)
 A.equal(JSON.stringify(w),before);A.equal(JSON.stringify(doc),frozen)
 x.action(u,'fx:signals')
 A.equal(v.answer.status,'ambiguous')
 A.equal(v.rows.length,8)
 used++
 for(const update of [a=>a.cold.off=false,a=>a.bodies.find(s=>s.sweep).sweep.samples[1].route='D1–C2',
    a=>a.bodies.find(s=>s.sweep).sweep.boardSeq++,a=>a.bodies.find(s=>s.sweep).sweep.samples[2].raw[0]*=2,
    a=>a.fixture+=' changed',a=>a.contacts={}]) {
    const p=openSweep(doc)
    x.action(p,'fx:open');x.action(p,'fx:reuse')
    update(x.assessedLab(x.currentLab(p)).raw)
    A.equal(x.fxSession(p),null)
    for(const action of ['fx:export','fx:reuse','fx:signals'])A.throws(()=>x.action(p,action))
    invalidated++
 }
}
const u=x.fresh(a.start());x.launchStation(u,'ad2')
x.action(u,'fx:open')
A(!x.fxSession(u).sweeps.length)
A.throws(()=>x.action(u,'fx:reuse'))
A.match(x.render(u),/No qualified sweep/)
console.log(JSON.stringify({used,invalidated,physical:false,hardwarePermit:false}))
