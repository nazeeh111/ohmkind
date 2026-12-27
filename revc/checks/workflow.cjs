const fs=require('fs'),A=require('node:assert/strict')
const m=require('./runtime.cjs')
const {initial,handle,renderScreen,parseDesign,planLayout,provePlan,makeProject,exercise,testBuild,place,removeLead,fix,assess,verifyRepair,exportData,readSession,clone,decodeADC,Watch,codes}=m
let steps=0
function send(s,id,goal){
 const fr=renderScreen(s,1360,true)
 A(fr.buttons.some(x=>x.id===id),'Control not reachable: '+id+' on '+s.page)
 handle(s,id,goal);A(!s.alert,s.alert)
 steps++;return s
}
const raw=JSON.parse(fs.readFileSync('revc/data/sensor-tour.json'))
const read=f=>fs.readFileSync(f,'utf8')
const cases=['examples/passive.asc','revc/examples/filter.net','revc/examples/filter.xml']
let designs=cases.map(f=>parseDesign(read(f)))
A.equal(designs[1].normalized,designs[0].normalized)
A.equal(designs[2].normalized,designs[0].normalized)
for(const bad of [read('revc/examples/unknown.cir'),'R1 x x 1k\nV1 x 0 1','V1 a 0 300','V1 a 0 1\nR1 a b NaN','(kicad_sch (version 1))','<!DOCTYPE foo><export>','V1 in 0 1\n.include models.lib','V1 a 0 1\nD1 a 0 diode','V1 a 0 1\nR1 a b 1k\nR1 a 0 2k']){
 A.throws(()=>parseDesign(bad),undefined,bad)
}
for(let d of designs){
 for(let variant of [0,1]){
    let plan=planLayout(d,{},variant)
    A(provePlan(d,plan.map));A(!provePlan(d,{...plan.map,'C1.1':plan.map['V1.1']}))
    let flipped=clone(plan.map);[flipped['R1.1'],flipped['R1.2']]=[flipped['R1.2'],flipped['R1.1']]
    A(provePlan(d,flipped))
    for(let hole of m.sockets){
       let x=makeProject(d,variant)
       place(x,'R1.1',hole);A.equal(x.placed['R1.1'],hole);A(provePlan(d,x.plan.map))
       for(let k of x.plan.keys.slice(1))place(x,k,x.plan.map[k])
       A.equal(testBuild(x).finding,'healthy')
    }
 }
}
let di=parseDesign(m.KIT.decks.fanout)
A.equal(planLayout(di).jumpers.length,2)
let f=exercise(di);A.equal(testBuild(f).finding,'healthy')
let x=clone(f.evidence)
x.pairs['1-2']=.2;x.pairs['2-3']=.2;x.pairs['1-3']=1e6
A.notEqual(assess(di,x).finding,'healthy')
for(let family of Object.keys(m.KIT.decks)){
 let s=initial()
 send(s,'projects');send(s,'projects-pick:'+family)
 for(let k of s.w.plan.keys)send(s,'place')
 send(s,'inspect');A.equal(s.w.report.finding,'healthy',family)
 send(s,'mode:db');send(s,'mode:phase');send(s,'schema:actual')
 const reopened=readSession(clone(exportData(s)))
 A.equal(reopened.report.finding,'healthy')
 const edit=clone(exportData(s));edit.placed[Object.keys(edit.placed)[0]]='E12'
 A.throws(()=>readSession(edit))
 send(s,'back-build');send(s,'remove');A(!s.w.evidence&&!s.w.report)
 send(s,'undo');A(!s.w.report);send(s,'inspect');A.equal(s.w.report.finding,'healthy')
}
for(let family of ['passive','active','multistage']){
 for(let k of ['contact','short','wiring','occupancy','polarity','capacitance','performance']){
    let s=initial();send(s,'projects');send(s,'projects-pick:'+family);send(s,'examples');send(s,'examples-pick:'+k)
    A.equal(s.w.report.finding,k)
    let bad=s.w.evidence
    if(k==='capacitance'){
      A(s.w.report.checks.dc.pass);A(!s.w.report.checks.db.pass)
      send(s,'repair');send(s,'choose:10');send(s,'fix');send(s,'inspect');A(!s.w.trace.accepted)
    }
    send(s,'repair')
    if(k==='capacitance')send(s,'choose:1')
    send(s,'fix');A.equal(s.w.report,null)
    send(s,'inspect');A(s.w.trace.accepted)
    let after=clone(s.w.evidence)
    after.capture.id=bad.capture?.id
    A(!verifyRepair(s.w.d,bad,after).accepted)
    after=clone(s.w.evidence);after.load.cin*=1.02
    A.equal(assess(s.w.d,after).finding,'stale')
    A(verifyRepair(s.w.d,bad,s.w.evidence).accepted)
    A(readSession(clone(exportData(s))).trace.accepted)
 }
}
for(const path of ['contact','capacitance']){
 let s=initial()
 send(s,'import');s.draft=read('revc/examples/'+path+'-record.json');send(s,'load')
 A.equal(s.w.report.finding,path);A(s.w.readOnly)
 send(s,'import');s.draft=read('revc/examples/'+path+'-repaired.json');send(s,'load')
 A(s.w.trace.accepted)
}
let s=initial()
send(s,'import');send(s,'sample');send(s,'load');send(s,'socket:E12');A.equal(s.w.placed['R1.1'],'E12')
send(s,'socket:D12');A(s.w.conflict);send(s,'correct');A(!s.w.conflict)
send(s,'nav:tune');send(s,'goal',330)
send(s,'apply-tune')
A.equal(s.w.d.parts.find(p=>p.ref==='C1').value,47e-9)
send(s,'device');send(s,'tour:start')
for(let i=1;i<=9;i++){
   send(s,'tour:next')
   if(i===6)A.equal(s.tourWork.report.finding,'contact')
   if(i===7)A(!s.tourWork.report&&!s.tourWork.placed['R1.1'])
   if(i===8)A(!s.tourWork.report&&s.tourWork.placed['R1.1'])
}
A(s.tourWork.trace.accepted)
const frames=raw.frames[5]
let watch=new Watch()
for(let f of frames)watch.ingest(f,f.ms)
A.equal(Object.keys(watch.stable.found).length,6)
A.throws(()=>watch.ingest(frames[2],frames[2].ms))
A(!watch.stable)
for(let f of raw.frames[6])watch.ingest(f,f.ms)
A(watch.stable);A.equal(watch.current(frames[2].ms+500),null)
for(let b of [1,2,4])for(let high of [false,true]){
  const q=frames[0].adc.map((v,i,a)=>a[high?i|b:i&~b])
  A.throws(()=>decodeADC(q),undefined,'address stuck '+b+' '+high)
}
const duplicate=clone(raw.frames[0][0]).adc
duplicate[0]=duplicate[34]
A.throws(()=>decodeADC(duplicate),/Duplicate/)
for(let [i,item] of codes.entries()){
  const data=clone(raw.frames[0][0]).adc
  data[34]=65530
  data[0]=Math.round(65535*(item+1100)/(item+11100))
  A.equal(decodeADC(data).found[i+1],'A1')
}
console.log('Verified',steps,'reachable actions, 360 alternative starts, 21 repairs, invalidation, ambiguous measurements, tag aliases and 20 codes.')
