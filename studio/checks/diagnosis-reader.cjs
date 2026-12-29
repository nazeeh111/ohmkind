'use strict'
// Receive a proposed circuit once per trial, then just the reading that
// the previous step requested. No simulator, labels, or observation table.
const api=require('../api.cjs'),x=api.DockBG,assert=require('node:assert/strict')
const read=require('node:readline').createInterface({input:process.stdin,crlfDelay:Infinity})
let bank,rows,next
read.on('line',line=>{
 const req=JSON.parse(line)
 const tick=process.hrtime.bigint(),base=process.cpuUsage()
 if(req.circuit){
    const d=api.parseBench(req.circuit,'case.cir',req.output)
    bank=x.fxBank(d)
    rows=[]
    next={node:d.out,hz:100}
 }
 const r=req.reading
 if(r.part){
    assert.equal(next.part,r.part)
    rows.push({part:r.part,low:r.value*.95,high:r.value*1.05})
 }else{
    assert.equal(next.node,r.node);assert.equal(next.hz,r.hz)
    const test=bank.tests.findIndex(t=>t.node===r.node&&t.hz===r.hz)
    assert(test>=0)
    rows.push({...r,test})
 }
 const a=x.fxAnalyze(bank,rows)
 const {choice:c}=a
 next=c?c.part?{part:c.part}:{node:c.node,hz:c.hz}:null
 const groups=a.groups.map(g=>[g.ref,g.ranges.map(r=>r.map(v=>+v.toPrecision(11)))])
 const result={groups,status:a.status,next,worst:c?.worst||0,joint:a.joint}
 const cpu=process.cpuUsage(base)
 const wall=Number(process.hrtime.bigint()-tick)/1e6
 process.stdout.write(JSON.stringify({...result,ms:+wall.toFixed(4),cpuMs:(cpu.user+cpu.system)/1e3})+'\n')
})
