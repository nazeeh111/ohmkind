'use strict'
const A=require('node:assert/strict'),api=require('../api.cjs'),x=api.DockBG
const tests=[]
let u
const op=(...names)=>names.reduce((v,t)=>x.action(u,'lab:'+t),null)
const q=()=>x.currentLab(u)
const status=()=>x.assessedLab(q())
const take=ref=>{op('select:'+ref+'.1','measure');return x.currentMeter(q())}
const check=(name,run)=>{u=x.fresh(api.start());run();tests.push(name)}
const prepare=name=>op('launch:'+name,'fill','inspect','tab:Tester')
const open=body=>{x.importData(u,JSON.stringify(body),'sweep.json');x.action(u,'confirm-file');op('tab:Tester')}
const save=()=>JSON.parse(op('save:meter').file.body)
const near=(measured,reference,tolerance)=>A(Math.abs(measured/reference-1)<tolerance,String(measured)+' vs '+reference)
const clean=()=>A.doesNotMatch(x.render(u),/\b(?:undefined|NaN|Infinity)\b/)
check('A 10 kΩ resistor, a 100 nF capacitor and a 10 mH inductor are inferred from four frequencies',()=>{
 op('tester');A.equal(q().tab,'Tester')
 for(const [ref,value] of [['R1',1e4],['C1',1e-7],['L1',.01]]){
    if(ref==='L1')prepare('coil')
    const r=take(ref)
    A.equal(r.status,'identified');A.equal(r.estimated,ref[0])
    A.deepEqual(r.estimates.map(row=>row.hz),[100,300,1000,3000])
    near(r.value,value,.001)
    A(r.range[0]<=value&&r.range[1]>=value)
    A.equal(r.decision,'Within design tolerance')
    A.equal(r.hardwareVerified,false);A.equal(save().value,r.value);clean()
 }
})
check('Isolate the inference from the design and withhold values hidden by the other stage',()=>{
 prepare('multistage')
 const c=take('C1')
 A.equal(c.status,'identified');near(c.value,1e-7,.001)
 A(c.estimates.some(row=>Math.abs(row.terminalMagnitude/row.correctedMagnitude-1)>.01))
 for(const ref of ['R2','C2']){
    const r=take(ref)
    A.equal(r.status,'ambiguous');A.match(r.reason,/masks/)
    A(!Object.hasOwn(r,'value'));A.throws(save);clean()
 }
 prepare('passive')
 // The fixture is hidden from the estimator. Substitute only the component
 // in the simulated plant. Neither the design nor the last marking changes.
 const {w}=status(),previous=w.device.values.C1
 w.device.values.C1=2.2e-7
 const result=take('C1')
 near(result.value,2.2e-7,.001)
 A.equal(result.decision,'Outside design tolerance')
 A.equal(w.d.parts.find(p=>p.ref==='C1').value,previous)
 w.device.values.C1=previous
 A.throws(save,/changed/)
})
check('Active, unresolved, uncalibrated and expired scenarios do not yield practice readings',()=>{
 prepare('active');A.equal(take('R1').status,'withheld');clean()
 op('launch:case','tab:Tester');A.equal(take('C1').status,'withheld')
 op('launch:ad2','tab:Tester');A.match(take('C1').reason,/no calibrated sweep/)
 prepare('passive')
 for(const flag of ['off','isolated','discharged','reboundChecked','sourceRemoved','stimuliDisconnected']){
    const {raw}=status()
    raw.cold[flag]=false;A.equal(take('R1').status,'withheld');A.throws(save)
    raw.cold[flag]=true
 }
 A.equal(take('R1').status,'identified')
 op('tab:Assemble','remove')
 A.equal(x.currentMeter(q()),null);A.throws(save)
 op('undo');A.equal(x.currentMeter(q()),null);A.throws(save)
})
check('A recording needs its own standards, fixture, board sequence, route and neighbor observations',()=>{
 prepare('passive')
 const {w}=status()
 // A fresh synthetic input, distinct from the immutable survey export.
 const z=structuredClone(status().raw)
 const record={format:'BenchGuide-D-survey',title:'Fixture',source:w.d.source,out:w.d.out,raw:z}
 const observed=z.bodies.find(p=>p.ref==='C1')
 delete z.capture
 observed.source='sweep';observed.value=null
 observed.sweep={...api.practiceSweep(w,'C1'),fixture:z.fixture,boardSeq:z.frames.at(-1).seq,
    origin:z.origin,reboundChecked:true,stimuliDisconnected:true}
 const pristine=structuredClone(record)
 u=x.fresh(api.start());open(pristine)
 const r=take('C1')
 A.equal(r.status,'identified',r.reason);near(r.value,1e-7,.001)
 for(const damage of [
    s=>s.samples[1].standardHz++,s=>s.samples[2].check=[.1,.4],s=>s.samples[0].route='A1–E1',
    s=>s.boardSeq++,s=>s.fixture='Different',s=>s.network[0].value*=2,s=>s.network=[],
    s=>s.origin='external',s=>s.reboundChecked=false,s=>s.returnVerified=false,s=>s.passive=false,
    s=>s.uncertainty=.4
 ]){
    u=x.fresh(api.start())
    const d=structuredClone(record),s=d.raw.bodies.find(p=>p.sweep).sweep
    damage(s);open(d)
    A.notEqual(take('C1').status,'identified');A.throws(save)
 }
 for(const damage of [s=>s.revision--,s=>s.route='A1–E1']){
    u=x.fresh(api.start());const d=structuredClone(record)
    damage(d.raw.bodies.find(p=>p.sweep).sweep);A.throws(()=>open(d))
 }
})
console.log(JSON.stringify({groups:tests.length,tests,physical:false}))
