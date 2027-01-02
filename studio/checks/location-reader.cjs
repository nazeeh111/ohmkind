'use strict'
// See LOCATIONS.md. Only nominal design and already selected recordings.
const api=require('../api.cjs'),x=api.DockBG,A=require('node:assert/strict')
const lines=require('node:readline').createInterface({input:process.stdin,crlfDelay:Infinity})
lines.on('line',line=>{
 const {circuit,output,files}=JSON.parse(line)
 const start=performance.now(),cpu=process.cpuUsage()
 const d=api.parseBench(circuit,'unknown.cir',output)
 const bank=x.fxBank(d)
 let fits,reply
 try{fits=files.map(text=>x.toneRead(text))}catch(e){
    if(!/falls below 1 mV/.test(e.message))throw e
    reply={status:'rejected',reason:e.message,remaining:[],next:null}
 }
 if(fits){
    const r=x.portStudy(bank,fits)
    A(!r.hardwarePermit&&!r.repairEvidence&&!r.physical)
    A.equal(r.observations.length,files.length)
    A.equal(r.possibilities.length+r.outside.length+2*r.unknown.length,2*bank.nodes.length)
    A(!r.next||r.status==='ambiguous')
    reply={status:r.status,remaining:r.possibilities.map(p=>[p.node,p.reference]),
       unchecked:r.unknown,frequencies:fits.map(p=>p.hz),next:r.next?.hz??null}
 }
 const elapsed=performance.now()-start,used=process.cpuUsage(cpu)
 console.log(JSON.stringify({...reply,ms:+elapsed.toFixed(3),cpuMs:+((used.user+used.system)/1000).toFixed(3)}))
})
