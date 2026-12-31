'use strict'
// Receives the template, output name and notes up to the current decision.
// No access to labels, reference decks, future samples or prior decisions.
const api=require('../api.cjs'),x=api.DockBG,A=require('node:assert/strict')
const lines=require('node:readline').createInterface({input:process.stdin,crlfDelay:Infinity})
lines.on('line',line=>{
 const {circuit,output,notes,parts}=JSON.parse(line)
 const start=performance.now(),cpu=process.cpuUsage()
 const d=api.parseBench(circuit,'new.cir',output)
 const {bank,rows}=x.fxParse(d,notes)
 const skip=parts?[]:bank.parts.map(p=>'part/'+p.ref)
 const answer=x.fxAnalyze(bank,rows,skip)
 const pairResult=x.pairTolerance(bank,rows,answer)
 const v={bank,rows,answer,pairResult,skip}
 const plan=x.readingPlan(v)
 A(!plan.hardwarePermit&&!plan.exhaustive&&!pairResult.repairEvidence&&!pairResult.physical)
 const groups=answer.groups.map(g=>g.ref?[g.ref]:[])
 const fits=pairResult.examples.map(e=>({values:e.values,neighbors:e.neighbors||{}}))
 const candidates=groups.concat(fits.map(e=>Object.keys(e.values).sort()))
 A.equal(candidates.length,plan.names.length)
 const active=process.cpuUsage(cpu)
 const ms=+(performance.now()-start).toFixed(3),cpuMs=+((active.user+active.system)/1000).toFixed(3)
 const steps=plan.steps.map(({part,node,hz,worst,apart})=>{
    A(!plan.screened&&(!part||parts))
    return {...(part?{part}:{node,hz}),worst,separates:apart.length}
 })
 console.log(JSON.stringify({candidates,steps,separated:plan.separated,screened:plan.screened,fits,ms,cpuMs}))
})
