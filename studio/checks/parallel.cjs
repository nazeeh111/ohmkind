'use strict'
// Verify a real supplied record against analytic shunt admittances. This
// exercise can never add a component or qualify a physical measurement.
const A=require('node:assert/strict'),a=require('../api.cjs'),x=a.DockBG
const u=x.fresh(a.start())
const act=k=>x.action(u,k),info=()=>x.assessedLab(x.currentLab(u))
let positions=0,negative=0,frequencies=0,steps=0
function blocked(fn){A.throws(fn);negative++}
function run(name){
 x.launchStation(u,name)
 if(name==='case'){
    A.equal(x.splitResponse(info().w),null)
    blocked(()=>act('split:open'))
    act('lab:edited');act('lab:newscan')
 }
 const {w,q,raw}=info()
 const sealed=JSON.stringify(w)
 A(!info().facts.accepted)
 q.tab='Signals'
 A.match(x.render(u),/Why two circuits fit/)
 act('split:open')
 A.equal(u.modal,'parallel')
 const full=x.splitView(u)
 A.equal(full.designStep.length,60);A(Math.abs(full.designStep[19]-.632)<.001)
 A(full.total>977e-9&&full.total<999e-9)
 A.equal(full.part,w.evidence.readings.C1)
 A(full.extra>880e-9&&full.extra<900e-9)
 A(Math.abs(full.result.step[19]-.096)<.001)
 A.equal(full.site,'C7')
 for(let i=0;i<=100;i++){
    act('split:share:'+i)
    const v=x.splitView(u)
    A(Math.abs((v.part+v.extra)/v.total-1)<1e-14)
    A.equal(v.share,i)
    A.equal(v.omit,false)
    A(v.vsSingle.dc<1e-10&&v.vsSingle.step<1e-8&&v.vsSingle.db<1e-9&&v.vsSingle.phase<1e-9)
    A(v.vsRecord.step<.001)
    // The series tap sees a parallel admittance. Reconstruct complex
    // response independently without calling prediction() or the fitter.
    const {series,rin,cin,stray}=raw.load
    const R=v.resistance
    const check=m=>{
       for(const [j,f] of m.hz.entries()){
          const omega=2*Math.PI*f,x=1+series/rin,y=omega*series*cin
          const z=omega*R*(m.part+(m.omit?0:m.extra)+stray)
          const re=x-y*z+R/rin,im=x*z+y+omega*R*cin
          const db=-20*Math.log10(Math.hypot(re,im)),deg=-180/Math.PI*Math.atan2(im,re)
          A(Math.abs(m.result.db[j]-db)<1e-8&&Math.abs(m.result.phase[j]-deg)<1e-8)
          frequencies++
       }
       A.equal(m.result.step.length,60)
       A(m.result.step.every(Number.isFinite))
       steps+=m.result.step.length
    }
    check(v)
    if(i){
       act('split:omit')
       const isolated=x.splitView(u)
       A(isolated.omit&&isolated.result.step[19]>v.result.step[19]&&isolated.vsSingle.dc<1e-10)
       if(i===100)A(Math.abs(isolated.result.step[19]-.637)<.002)
       check(isolated)
    }else blocked(()=>act('split:omit'))
    if(i%10===0){
       const html=x.render(u)
       A.match(html,/aria-valuetext="C1 [^"]+record/)
       A(!/\b(?:NaN|Infinity|undefined)\b/.test(html))
    }
    positions++
 }
 for(const t of ['','101','-1','0.1','2e0','NaN','2x'])blocked(()=>act('split:share:'+t))
 const report=JSON.parse(act('split:export').file.body)
 A.equal(report.modelOnly,true);A.equal(report.repairEvidence,false);A.equal(report.hardwarePermit,false)
 A.equal(report.result.step.length,60);A.equal(report.record,undefined)
 A.equal(report.site,undefined);A(report.omit)
 A.equal(JSON.stringify(w),sealed)
 for(const [key,value] of [['calibrated',false],['revision',w.rev-1],['pair',raw.capture.pair.slice().reverse()],['simultaneous',false],['sequential',false]]){
    const original=raw.capture[key]
    A.notDeepEqual(value,original)
    raw.capture[key]=value
    A.equal(x.splitView(u),null)
    blocked(()=>act('split:export'))
    raw.capture[key]=original
 }
 act('split:pin')
 A.equal(w.selected,'C1.1');A.equal(q.tab,'Inspect');A.equal(u.modal,'')
 A.equal(w.report.graph.leads[w.selected],full.site)
 act('split:open')
 const expired=u.split
 act('close')
 act('lab:edited')
 A.notEqual(info().w,w);A(info().w.waitingE)
 A.equal(x.splitResponse(info().w),null)
 blocked(()=>act('split:open'))
 u.split=expired;u.modal='parallel';A.equal(x.splitView(u),null);blocked(()=>act('split:export'));act('close')
 act('lab:newscan')
 A(info().facts.accepted)
 A.equal(x.splitResponse(info().w),null)
 blocked(()=>act('split:open'))
 A.doesNotMatch(x.render(u),/Why two circuits fit/)
}
run('case');u.narrow=true;run('ad2')
const prior=JSON.stringify(info().w)
act('split:example')
A.equal(JSON.stringify(info().w),prior);A.match(u.notice,/replay has moved on/)
x.launchStation(u,'passive')
act('lab:fill');act('lab:inspect')
blocked(()=>act('split:open'))
A.equal(positions,202);A.equal(frequencies,2814);A.equal(steps,24120)
console.log(JSON.stringify({positions,negative,frequencies,steps,suppliedPairs:1,physical:false}))
