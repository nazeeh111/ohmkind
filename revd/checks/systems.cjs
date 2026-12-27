const a=require('./runtime.cjs'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const summary=[]
for(const plant of ['heat','tank','sun'])for(const stress of [.75,1,1.25]){
 const s=a.initial();a.handle(s,'go:systems');a.handle(s,'plant:'+plant);a.handle(s,'stress:'+stress)
 const base=a.resultD(s)
 A.equal(base.samples.length,720);A(base.flips>0||stress===.75)
 const log={plant,stress,nominal:{peak:base.peak,duty:base.duty,flips:base.flips},faults:{}}
 for(let key of ['stuck','open','drift']){
    a.handle(s,'disturbance:'+key)
    const res=a.resultD(s);A(res.peak>=base.peak-.1)
    A(res.samples.every(t=>Number.isFinite(t.vin)))
    if(key==='stuck')A(res.samples.every(t=>t.position===0))
    if(key==='open')A.equal(res.flips,0)
    a.handle(s,'sys-search');A(s.alert)
    log.faults[key]=res.peak
 }
 a.handle(s,'disturbance:none');a.handle(s,'sys-search')
 A(!s.alert);A(s.compare.key)
 if(s.compare.better){
   a.handle(s,'sys-apply')
   const next=a.resultD(s)
   if(stress===1)A(next.pass)
   log.proposed={rule:s.rule,peak:next.peak,duty:next.duty,changes:next.flips}
   A.equal(a.downloadData(s,'system').body.trim().split('\n').length,721)
   A.deepEqual(a.resultD(a.restoreD(JSON.parse(a.downloadData(s,'project').body))),next)
   a.handle(s,'sys-undo');A.deepEqual(a.resultD(s),base)
 }
 summary.push(log)
}
fs.writeFileSync(path.join(__dirname,'../data/systems.json'),JSON.stringify(summary,null,2)+'\n')
console.log('Nine feedback conditions, 27 injected faults, rechecks, virtual ADC, tuned control replay passed.')
