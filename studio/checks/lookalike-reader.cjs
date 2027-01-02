'use strict'
// No truth labels. Run the app's waveform fit, nominal screen and witness search.
const api=require('../api.cjs'),x=api.DockBG,assert=require('node:assert/strict')
const lines=require('node:readline').createInterface({input:process.stdin,crlfDelay:Infinity})
lines.on('line',line=>{
 const {circuit,output,files}=JSON.parse(line)
 const b=x.fxBank(api.parseBench(circuit,'branches.cir',output))
 const fits=files.map(f=>x.toneRead(f))
 const r=x.portStudy(b,fits)
 assert(!r.physical&&!r.hardwarePermit&&!r.repairEvidence)
 const alternatives=x.portRivals(b,fits,r)
 console.log(JSON.stringify({status:r.status,nominal:r.possibilities,alternatives,
    ratios:fits.map(p=>[p.hz,p.db,p.phase])}))
})
