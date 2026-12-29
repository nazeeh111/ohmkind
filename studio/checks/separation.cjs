'use strict'
// Cross-check the suggested reading against independently solved ngspice
// responses, one-to-one, at all 60 times. No drive commands or hardware.
const A=require('node:assert/strict'),a=require('../api.cjs'),x=a.DockBG
const native=require('../spice-rows.json'),u=x.fresh(a.start())
const run=(...ids)=>ids.reduce((_,id)=>x.action(u,id),null)
const open=(ref,value)=>{
 run('compare:open','compare:part:'+ref)
 const v=u.comparison
 v.text=value;run('compare:value')
 return v
}
const choose=()=>{
 run('compare:separate')
 const v=u.comparison,html=x.render(u)
 A.match(html,/Sample comparison/)
 A(!/\b(?:NaN|undefined|Infinity)\b/.test(html))
 const response=JSON.parse(run('compare:export').file.body)
 A.deepEqual(response.separation,x.currentSeparation(u,v))
 A.equal(response.hardware,false)
 A.equal(response.separation.hardwarePermit,false)
 return response.separation
}
const picked={},families=['passive','active','multistage','coil']
const circuits=Object.entries(native.rows)
let groups=0,positions=0
for(const key of families){
 const baseline=circuits.filter(([id])=>id.startsWith(key+'/0/')).map(([,row])=>row)
 const changed=circuits.filter(([id])=>id.startsWith(key+'/1/')).map(([,row])=>row)
 A.equal(baseline.length,changed.length)
 const readings=Array.from({length:60},(_,i)=>{
   const values=s=>s.map(t=>t.step[i])
   const limits=s=>[Math.min(...values(s))-.05,Math.max(...values(s))+.05]
   const [a,b]=[limits(baseline),limits(changed)]
   return {i,a,b,gap:Math.max(b[0]-a[1],a[0]-b[1])}
 })
 const best=readings.reduce((p,v)=>p.gap>=v.gap?p:v)
 x.launchStation(u,key)
 const v=open('R1',key==='coil'?'220':'22k')
 const study=choose(),p=study.selected
 A.equal(p.mode,'step');A.equal(study.reading,null)
 A.equal(study.corners,baseline.length-1)
 A.equal(study.checks[0].separate,0)
 A.equal(study.checks[1].separate,readings.filter(t=>t.gap>0).length)
 A.equal(p.index,best.i);A.equal(v.index,best.i);A.equal(v.mode,p.mode)
 A(Math.abs(p.gap-best.gap)<2e-4)
 for(let i=0;i<2;i++){
   A(Math.abs(p.original[i]-best.a[i])<1e-4);A(Math.abs(p.proposed[i]-best.b[i])<1e-4)
 }
 A(study.loading.stepVolts>0&&study.loading.stepVolts<.001)
 picked[key]={sample:best.i+1,clear:study.checks[1].separate,gapMillivolts:+(p.gap*1000).toFixed(3)}
 positions+=readings.length;groups+=2*baseline.length
 run('compare:unpick');A.equal(x.currentSeparation(u,v),null)
 run('compare:back')
}
A.equal(groups,72)
for(const [c,mode] of [['R2 out 0 10k','dc'],['C1 out 0 1n','gain'],['C1 out 0 330p','phase'],['C1 out 0 100p',null]]){
 x.importData(u,'* A comparison\nV1 in 0 1\nR1 in out 10k\n'+c+'\n.end\n','compare.cir');run('confirm-file')
 const v=open('R1','22k')
 const r=choose()
 if(mode){
   A.equal(r.selected.mode,mode)
   A(r.selected.gap>0)
   if(mode!=='dc'){A.equal(r.selected.hz,10000);A.equal(v.index,6);A.equal(v.mode,mode)}
 }else{A.equal(r.selected,null);A.equal(r.reason,'overlap')}
 run('compare:back')
}
x.launchStation(u,'passive')
for(const [value,why] of [['10.01k','overlap'],['220k','impedance']]){
 const v=open('R1',value)
 const report=choose()
 A.equal(report.selected,null);A.equal(report.reason,why)
 v.text='22k'
 A.throws(()=>run('compare:separate'));A.throws(()=>run('compare:export'))
 run('compare:value');A.equal(v.separation,null);run('compare:back')
}
// Unwrap phase at the 180° seam, including overlap and ambiguous arcs.
A.equal(x.rangeGap([172,184],[-181,-169],true).gap,-5)
A.equal(x.rangeGap([167,176],[-178,-170],true).gap,6)
A.equal(x.rangeGap([0,180],[180,190],true),null)
A.equal(x.rangeGap([1,2],[2,3]).gap,0)
A.equal(x.rangeGap([1,NaN],[2,3]),null)
x.launchStation(u,'ad2')
const {w,raw}=x.assessedLab(x.currentLab(u)),original=JSON.stringify(w)
const v=open('C1','1uF')
const {selected,reading}=choose()
A.equal(selected.index,51);A.equal(reading.revision,7)
A.equal(reading.value,raw.capture.samples.step[51])
A.equal(reading.inOriginal,false);A.equal(reading.inProposed,true)
A.equal(w.report.finding,'performance')
const prior=raw.capture.pair;raw.capture.pair=prior.slice().reverse()
A.equal(x.currentSeparation(u,v).reading,null)
raw.capture.pair=prior
A.equal(JSON.stringify(w),original)
run('lab:edited');A.equal(x.currentSeparation(u,v),null);A.throws(()=>run('compare:export'))
run('lab:newscan');A(x.assessedLab(x.currentLab(u)).facts.accepted)
// A custom drawing supplies a model only, never bench readings.
run('lab:leave','sketch')
A(x.drawingStatus(u).valid)
run('compare:open:drawing')
A.equal(choose().reading,null)
run('compare:back');A.equal(u.modal,'sketch')
console.log(JSON.stringify({groups,positions,picked,physical:false,readingRevision:reading.revision}))
