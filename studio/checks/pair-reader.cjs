'use strict'
// Only the proposed circuit, output and delivered notes enter the search.
// Standard input contains no labels, file names, seed or expected verdicts.
const api=require('../api.cjs'),x=api.DockBG
const input=require('node:readline').createInterface({input:process.stdin,crlfDelay:Infinity})
input.on('line',line=>{
 const {circuit,output,notes}=JSON.parse(line)
 const d=api.parseBench(circuit,'probe.cir',output)
 const {bank,rows}=x.fxParse(d,notes)
 const first=x.fxAnalyze(bank,rows)
 const start=process.hrtime.bigint(),base=process.cpuUsage()
 const result=x.pairStudy(bank,rows,first)
 const cpu=process.cpuUsage(base),wall=Number(process.hrtime.bigint()-start)/1e6
 if(result.hardwarePermit!==false||result.repairEvidence!==false||result.exhaustive!==false||result.physical!==false)throw Error('Inference overreach')
 const out={first:first.status,pairs:result.examples.map(r=>r.values),conflict:result.conflict,
    screened:result.screened,failed:result.inconclusive,ms:+wall.toFixed(4),cpuMs:(cpu.user+cpu.system)/1000}
 process.stdout.write(JSON.stringify(out)+'\n')
})
