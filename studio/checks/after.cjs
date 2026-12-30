'use strict'
const A=require('node:assert/strict'),api=require('../api.cjs'),x=api.DockBG
const u=x.fresh(api.start()),act=(...ids)=>ids.reduce((_,key)=>x.action(u,key),null)
x.launchStation(u,'passive')
const q=x.currentLab(u),w=q.core.w,original=JSON.stringify(w)
act('fx:open','fx:list')
const v=x.fxSession(u)
const marked='ac,out,100,-6,-58\npart,R1,10k'
const after='part,R1,10k\ndc,out,1\nac,out,100,-1.445,-32.14'
v.notes=marked
act('fx:read')
A.equal(v.answer.status,'isolated')
const check=(value,status)=>{
 const t=x.followCompare(v,value)
 A.equal(t.verdict,status)
 A(!t.repairEvidence&&!t.hardwarePermit)
 return t
}
const complete=check(after,'compatible')
A.equal(complete.checks.length,3)
A.deepEqual(complete.checks.map(t=>t.key),['ac,out,100','part,R1','dc,out'])
A(complete.checks.every(t=>t.status==='within'))
A.equal(complete.checks[0].after.hz,100)
A.equal(complete.checks[1].after.part,'R1')
check('dc,out,1','partial')
check('part,R1,10k\ndc,out,1\nac,out,200,-4.12,-51.49','partial')
check('ac,out,100,-1.445,-32.14\ndc,out,1','partial')
check(marked+'\ndc,out,1','outside')
check(after+'\npart,C1,220n','outside')
for(const txt of [' ',after+'\ndc,out,1','ac,in,100,0,3','dc,out,NaN','volts,out,100,1e500,0']){
 A.throws(()=>x.followCompare(v,txt))
}
act('fx:after')
A.match(x.render(u),/Readings after the change/)
v.follow.text='dc,out,1';act('fx:check')
A.equal(v.follow.result.verdict,'partial')
act('fx:revise');v.follow.text='bad';act('fx:check')
A(v.follow.error&&!v.follow.result)
v.follow.text=after;act('fx:check')
A.equal(v.follow.result.verdict,'compatible')
A.match(x.render(u),/Back inside the modeled limits/)
A.equal(JSON.stringify(w),original)
A.equal(v.notes,marked)
const data=JSON.parse(act('fx:export').file.body)
A.equal(data.input.follow,after)
A(!data.hardwarePermit&&!data.repairEvidence)
data.comparison.verdict='outside'
const again=x.fresh(api.start())
x.importData(again,JSON.stringify(data),'notes.json');x.action(again,'confirm-file')
A.equal(x.fxSession(again).follow.result.verdict,'compatible')
A(!x.assessedLab(x.currentLab(again)).facts.current)
act('fx:prior','fx:after')
A.equal(v.follow.text,after)
act('fx:prior','fx:edit','fx:list')
v.notes=after;act('fx:read')
A(!v.followDraft)
check(after,'unclear')
act('close','lab:tab:Assemble','lab:place')
A.equal(x.fxSession(u),null);A.throws(()=>act('fx:check'))
for(const route of ['ad2','multistage']){
 const t=x.fresh(api.start());x.launchStation(t,route)
 x.action(t,route==='ad2'?'fx:open':'fx:demo')
 A.throws(()=>x.action(t,'fx:after'))
}
console.log(JSON.stringify({checks:8,invalid:5,joint:true,edited:true,acknowledgedHardware:false,physical:false}))
