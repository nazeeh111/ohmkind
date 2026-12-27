const fs=require('node:fs'),A=require('node:assert/strict')
const m=require('./runtime.cjs')
const read=f=>JSON.parse(fs.readFileSync('revc/'+f))
function imp(s,v){
 s.draft=JSON.stringify(v)
 m.handle(s,'load')
 return s.alert
}
let s=m.initial()
const fail=read('examples/contact-record.json'),ok=read('examples/contact-repaired.json')
const d=m.parseDesign(ok.source)
A(!imp(s,fail))
const later=m.clone(fail);later.evidence.revision=3
A(!imp(s,later))
A(imp(s,ok));A.equal(s.w.rev,3);A.equal(s.w.report.finding,'contact')
const fix=m.clone(ok);fix.evidence.revision=4;fix.evidence.capture.id='distinct-four';fix.evidence.capture.basis=m.basis(d,fix.evidence)
A(!imp(s,fix));A.equal(s.w.rev,4);A(s.w.trace.accepted)
A.equal(s.w.archive.map(e=>e.revision).join(','),'1,3,4')
s=m.initial();s.w=m.exercise(s.w.d);m.testBuild(s.w)
const record=m.clone(m.exportData(s))
for(const change of [r=>r.virtual.poor=['R1.1'],r=>r.virtual.values.C1=2e-6,r=>r.virtual.links=[[5,9]],r=>r.virtual.gain=.8,r=>r.lastMeasurement.load.cin*=2,r=>r.lastMeasurement.capture.samples.dc=[0],r=>r.virtual=null]){
  let bad=m.clone(record);change(bad)
  A.throws(()=>m.readSession(bad))
}
const evidence=m.clone(s.w.evidence)
const plus=evidence.inventory.find(i=>i.ref==='V1'&&i.pin===1).id
const minus=evidence.inventory.find(i=>i.ref==='V1'&&i.pin===2).id
let fresh='E'+m.clone(evidence.decoded.found[plus]).slice(1)
delete evidence.decoded.occupied[evidence.decoded.found[minus]]
evidence.decoded.found[minus]=fresh;evidence.decoded.occupied[fresh]=true
evidence.contacts={}
A.equal(m.assess(s.w.d,evidence).finding,'possible-short')
const rec=read('data/sdk-import.json')
A(!imp(m.initial(),rec))
const current=m.clone(rec.evidence)
const old=m.clone(current)
for(const q of Object.values(old.contacts))q.revision--
A.equal(m.assess(m.parseDesign(rec.source),old).finding,'unknown')
for(const id of ['',undefined,' ',null]){
 const broken=m.clone(current);broken.capture.id=id
 A.equal(m.assess(m.parseDesign(rec.source),broken).finding,'stale')
 A(!m.verifyRepair(m.parseDesign(rec.source),old,broken).accepted)
}
const duplicated=m.clone(record)
duplicated.archive.push(duplicated.lastMeasurement)
A.throws(()=>m.readSession(duplicated),/Repeated acquisition/)
const altered=m.clone(rec);altered.evidence.profile.serial='different'
A.equal(m.assess(m.parseDesign(rec.source),altered.evidence).finding,'stale')
const tour=read('data/sensor-tour.json')
async function station(rev){
 let s=m.initial(),packet={format:'BenchGuide-C-station',v:3,optical:read('data/optical-packet.json'),frames:tour.frames[6].map(f=>({...f,revision:7})),
 contact:{...read('data/kelvin-raw.json'),format:'BenchGuide-C-contact',profile:'contact',boardRevision:rev,boardSeq:21,contacts:Object.fromEntries(Object.entries(tour.good.contacts).map(([h,p])=>[h,{...p,revision:7}]))}}
 let file={getFile:async()=>({size:4096,text:async()=>JSON.stringify(packet)})}
 global.window={showOpenFilePicker:async()=>[file]}
 let monitor=m.fileMonitor(s,()=>{})
 try{
    await monitor.start()
    if(rev===7){A(s.live);A.equal(s.w.currentContact.graph.status['R1.1'].state,'good')}
    else{A(!s.w.currentContact);A.match(s.alert,/contact packet/)}
 }finally{monitor.close()}
}
station(8).then(()=>station(7)).then(()=>console.log('Revision regression 1-3-2-4, edited fixtures, unconfirmed supply path, stale calibration, mixed and matching station revisions passed.')).catch(e=>{console.error(e);process.exitCode=1})
