'use strict'
// Evaluate only the measurements supplied so far. Do not load the study
// generator, answer files or simulator in this process.
const api=require('../api.cjs'),x=api.DockBG,assert=require('node:assert/strict')
const input=require('node:readline').createInterface({input:process.stdin,crlfDelay:Infinity})
let session,d,notes,requested
input.on('line',line=>{
 const data=JSON.parse(line)
 const t0=process.hrtime.bigint(),cpu=process.cpuUsage()
 if(data.circuit){
    d=api.parseBench(data.circuit,'unknown.cir',data.output)
    notes=data.first;session=null
 }else{
    assert(requested)
    notes+='\n'+data.add
 }
 const {bank,rows}=x.fxParse(d,notes,api.defaultLoad,session?.bank)
 if(!data.circuit){
    const r=rows.at(-1)
    if(requested.part)assert.equal(r.part,requested.part)
    else{assert.equal(r.node,requested.node);assert.equal(r.hz,requested.hz)}
 }
 const skip=rows.some(r=>r.part)?bank.parts.map(p=>'part/'+p.ref):[]
 const answer=x.fxAnalyze(bank,rows,skip)
 const analysis=x.pairStudy(bank,rows,answer)
 assert(analysis.exhaustive===false&&!analysis.physical&&!analysis.repairEvidence&&!analysis.hardwarePermit)
 session={bank,rows,answer,pairResult:analysis,skip}
 const proposal=x.pairNext(session,0,skip)
 const item=proposal||answer.choice
 requested=item?item.part?{part:item.part}:{node:item.node,hz:item.hz}:null
 if(requested?.part)assert(!skip.length)
 const result={single:answer.groups.map(g=>g.ref),pairs:analysis.examples.map(e=>e.values),
   checked:!analysis.screened,request:requested,via:proposal?'pair':item?'single':null}
 const elapsed=process.cpuUsage(cpu)
 result.ms=+(Number(process.hrtime.bigint()-t0)/1e6).toFixed(4)
 result.cpuMs=(elapsed.user+elapsed.system)/1000
 process.stdout.write(JSON.stringify(result)+'\n')
})
