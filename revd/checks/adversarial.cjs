// Evidence-replay, sensor provenance, loading and presentation counterexamples.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),a=require('./runtime.cjs'),rx=require('../receiver.cjs')
const demo=JSON.parse(fs.readFileSync(path.join(__dirname,'../examples/ad2.json')))
const d=a.parseBench(demo.source,'record',demo.out)
const results=[]
function rebound(survey){
 const raw=survey.raw
 if(raw.capture)raw.capture.binding=a.bindingD(a.parseBench(survey.source,'input',survey.out),raw)
 return survey
}
function advance(survey){
 const q=structuredClone(survey),r=q.raw
 r.revision++
 for(let f of r.frames){f.seq+=3;f.ms+=1500;f.revision++}
 for(let b of r.bodies)b.revision++
 for(let p of Object.values(r.contacts)){p.boardSeq+=3;p.id+='-2';p.revision++}
 r.cold.revision++;r.pairs.revision++
 if(r.capture){
    r.capture.id+='-2';r.capture.revision++
    r.capture.blockTimes=r.capture.blockTimes.map(v=>String(BigInt(v)+10000000000n))
 }
 return rebound(q)
}
function check(name,q,expected,preflight=true){
 const w=a.importedSurvey(a.initial(),rebound(q))
 A.equal(w.report.finding,expected,name)
 const src=structuredClone(q)
 delete src.raw.capture
 if(preflight)A.throws(()=>rx.prepare(src),name)
 results.push({name,decision:w.report.finding,preflight:preflight?'refused':'not requested'})
 return w
}
{
 const prior=structuredClone(demo)
 prior.raw.capture.samples.dc[0]=.7
 const s=a.initial();s.w=a.importedSurvey(s,prior)
 A.equal(s.w.report.finding,'performance')
 const next=advance(demo),fixed=a.importedSurvey(s,next)
 A(fixed.trace.accepted)
 const restored=a.initial();restored.w=fixed
 A(a.restoreD(a.exportD(restored)).w.trace.accepted)
 for(let [name,change] of [
   ['same times',r=>r.capture.blockTimes=demo.raw.capture.blockTimes],
   ['earlier',r=>r.capture.blockTimes=demo.raw.capture.blockTimes.map(t=>String(BigInt(t)-100000n))],
   ['same optical',r=>r.frames=r.frames.map((f,i)=>({...f,seq:demo.raw.frames[i].seq,ms:demo.raw.frames[i].ms}))],
   ['contact ids',r=>Object.entries(r.contacts).forEach(([h,c])=>c.id=demo.raw.contacts[h].id)],
   ['other instrument',r=>r.capture.serial='WRONG'],
   ['same id',r=>r.capture.id=demo.raw.capture.id],
   ['other origin',r=>r.origin='external']
 ]){
    const q=structuredClone(next);change(q.raw);rebound(q)
    A.throws(()=>a.importedSurvey(s,q),name)
    const archive=structuredClone(a.exportD(restored));archive.surveys[1]=q.raw
    A.throws(()=>a.restoreD(archive),name+' on restore')
    results.push({name,rejected:['import','restore']})
 }
}
for(let [name,fn] of [
 ['two-terminal',p=>p.pickup='two-terminal'],['stale site',p=>p.hole='A22'],['wrong sequence',p=>p.boardSeq=0],
 ['missing site',p=>delete p.hole],['different fixture',p=>p.fixture='other'],['missing id',p=>delete p.id],
 ['source mismatch',p=>p.origin='external'],['same contact id',p=>p.id='same'],['clipped reading',p=>p.samples[0][0]=4],
 ['unknown pickup',p=>p.pickup_ok=false],['unqualified residual',p=>p.residual_uv=55]
]){
 const q=structuredClone(demo)
 Object.values(q.raw.contacts).forEach(fn)
 check(name,q,'unknown')
}
for(let name of ['sourceRemoved','reboundChecked','discharged','off','isolated','stimuliDisconnected']){
 const q=structuredClone(demo);q.raw.cold[name]=false
 check('without '+name,q,'unknown')
}
{
 const q=structuredClone(demo)
 const rec=Object.values(q.raw.contacts)[0]
 for(let h of Object.keys(q.raw.contacts))q.raw.contacts[h]=rec
 check('one contact reused',q,'unknown')
}
for(let i of [1,12]){
 const q=structuredClone(demo),b=q.raw.capture.pair[1]
 const endpoints=q.raw.bodies.flatMap(q=>q.ends.map(v=>+v.slice(1)))
 A(!endpoints.includes(i));q.raw.pairs.ohms[[b,i].sort((x,y)=>x-y).join('-')]=.18
 const w=check('extra strip '+i,q,'unknown')
 A(!w.report.receiver.qualified&&w.report.receiver.unmodeled)
}
{
 const s=a.initial(),w=a.exercise(a.parseBench('V1 in 0 1\nR1 in out 1meg\nR2 out 0 1000meg','High Z'))
 const q=a.makeSurvey(w,a.makeRawD(w))
 q.raw.capture={...q.raw.capture,serial:'test',blockTimes:demo.raw.capture.blockTimes,pair:['V1.1','R1.2'].map(k=>+w.placed[k].slice(1))}
 const r=check('1 MΩ source',q,'unknown').report
 A(r.loadedAgreement&&!r.receiver.qualified&&r.receiver.ohms>9e5)
}
{
 const w=a.exercise(a.parseBench('V1 in 0 1\nR1 in out 10k\nC1 out 0 200n\nC2 out 0 100n','Parallel'))
 w.device.values.C1=1e-7
 a.inspectD(w)
 const sweep=a.practiceSweep(w,'C1')
 const original=a.makeSurvey(w)
 const q=structuredClone(original),p=q.raw.bodies.find(q=>q.ref==='C1')
 p.source='sweep';p.sweep=sweep
 check('masked by second capacitor',q,'unknown')
 sweep.network=sweep.network.filter(b=>b.ref!=='C2')
 A.equal(a.identifyD(sweep).kind,'C')
 check('omitted branch',q,'unknown')
}
{
 const s=a.initial();a.handle(s,'fault:healthy')
 const sweep=a.practiceSweep(s.w,'C1')
 const q=structuredClone(a.makeSurvey(s.w)),p=q.raw.bodies.find(q=>q.ref==='C1')
 p.source='sweep';p.sweep=sweep
 check('independent matching sweep',q,'healthy',false)
 for(let [name,fn] of [['synthetic injection',z=>z.origin='external'],['incorrect reference',z=>z.ref='R1'],['wrong port',z=>z.port=['N1','N4']],['different fixture',z=>z.fixture='other'],['board seq',z=>z.boardSeq=0],['background value',z=>z.network[0].value*=10],['threshold understated',z=>z.network[0].tol=0]]){
    const r=structuredClone(q);fn(r.raw.bodies.find(q=>q.sweep).sweep)
    check('sweep '+name,r,'unknown')
 }
}
{
 const q=structuredClone(demo);q.raw.bodies.find(v=>v.kind==='C').orientation=false
 const w=check('unknown orientation',q,'unknown'),s=a.initial()
 a.enter(s,w)
 let v=a.renderScreen(s,1360,true)
 A(v.buttons.some(b=>b.label.includes('C1 Unresolved')))
 A(!v.buttons.some(b=>b.label.includes('C1 Absent')))
 const src=q.raw.bodies.find(v=>v.kind==='V');src.orientation=false
 q.raw.pairs.ohms[src.ends.map(v=>+v.slice(1)).sort((a,b)=>a-b).join('-')]=.2
 check('bridge with unresolved polarity',q,'possible-short')
 const y=structuredClone(demo),item=y.raw.bodies.find(v=>v.kind==='C')
 item.kind='R';item.value=10000
 const observed=check('resistor at capacitor',y,'identity')
 a.enter(s,observed);v=a.renderScreen(s,1360,true)
 A(!v.svg.includes('10 kF'));A(v.svg.includes('10 kΩ'))
 A(v.buttons.some(b=>b.label.includes('C1 Resistor')))
}
fs.writeFileSync(path.join(__dirname,'../data/adversarial.json'),JSON.stringify(results,null,2)+'\n')
console.log(results.length,'review cases checked including chronology on both entry paths, incomplete sweeps, pickup identity, excess loading and ambiguous bridges.')
