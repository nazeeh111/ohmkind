'use strict'
const a=require('../index.cjs'),assert=require('node:assert/strict'),limit=require('./limits.json'),fs=require('node:fs'),path=require('node:path')
const write=process.argv.includes('--record')
const report={origin:'simulation',physical:false,reference:[],runs:[],goals:{},rows:0}
// Continuous-time analytical solution of the measured two-node RC network.
// This calculation uses neither MNA, the app's recurrence, nor its input generator.
function independent(r,c){
 const p=a.defaultLoad,m=c+p.stray,v=p.cin,u=1/p.series,g=1/r,q=1/p.rin
 const A=m*v,B=(g+u)*v+(u+q)*m,K=g*(u+q)+u*q
 const slow=2*K/(B+Math.sqrt(B*B-4*A*K)),fast=K/(slow*A),dc=g*u/K
 return t=>t<=0?0:dc*(1-(fast*Math.exp(-slow*t)-slow*Math.exp(-fast*t))/(fast-slow))
}
function source(id,trial,bits,duration){
 if(trial===2){
   let result=[]
   for(let i=0;i<bits.length;i++)if(bits[i]==='1')result.push([duration*i/16,duration*(i+1)/16])
   return result
 }
 if(id==='lamp')return [[.2,trial?2:.45]]
 let groups=[]
 for(const t of trial?[2,13]:[2]){
   for(let [start,end] of [[0,.5],[1,1.5],[2,7],[7.4,7.8]])groups.push([(t+start)*.001,(t+end)*.001])
 }
 return groups
}
function verifyPulse(l,d,trial,r,c){
 const ref=independent(r,c),z=a.computeE(l,d,trial),spans=source(l.id,trial,l.bits,z.samples.at(-1).t)
 let error=0,gate=false,toggles=[],actual=[],discrepancies=0
 for(let [i,q] of z.samples.entries()){
    const v=spans.reduce((y,[lo,hi])=>y+ref(q.t-lo)-ref(q.t-hi),0)
    error=Math.max(error,Math.abs(q.vin-v))
    const next=gate?v>.4:v>=.6
    if(gate!==next)toggles.push(i)
    if(i&&z.samples[i-1].gate!==q.gate)actual.push(i)
    if(next!==!!q.gate)discrepancies++
    gate=next
 }
 assert(error<limit.twoPoleMaxV,'analytical voltage error '+error)
 assert.equal(actual.length,toggles.length,'unexpected threshold crossing')
 assert(actual.every((n,i)=>Math.abs(n-toggles[i])<=limit.twoPoleTransitionSamples))
 report.rows+=z.samples.length
 return {lab:l.id,r,c,test:trial,peakErrorV:error,eventCount:toggles.length,indicesDiffering:discrepancies}
}
function checkPlant(l){
 const r=a.runE(l),m=a.storiesE[l.id],samples=r.samples.slice(1),p=a.parseProgram(l.s.rule)
 const sys=a.loadedModel(l.s.w.d)
 const raw=a.runSeries(sys,m.dt,samples.length,1024,t=>samples[Math.min(samples.length-1,Math.max(0,Math.ceil(t/m.dt-1e-6)-1))].source)
 let err=0,on=false,held=0,gates=0
 for(let i=0;i<samples.length;i++){
    const row=samples[i]
    err=Math.max(err,Math.abs(raw.out[i]-row.vin))
    let a0=samples.slice(Math.max(i-2,0),i+1).map(x=>Math.round(Math.min(3.3,Math.max(0,x.vin))*4095/3.3))
    const bias=a0.reduce((x,y)=>x+y)*3.3/4095/a0.length
    if(on?bias<=p.below:bias>=p.above)held++
    else held=0
    if(held===2){held=0;on=!on;gates++}
    assert.equal(row.gate,+on)
 }
 assert(err<limit.advanceVsDirectV,'plant response mismatch '+err)
 report.rows+=samples.length
 report.reference.push({lab:l.id,value:a.valueE(l),test:l.trial,peakErrorV:err,eventCount:gates})
}
for(let id of a.idsE){
  const s=a.createE()
  a.action(s,'e-lab:'+id)
  const l=a.currentE(s),m=a.storiesE[id]
  let solutions=0
  for(const [j,val] of m.values.entries()){
    a.action(s,'e-set:'+j)
    assert.equal(a.valueE(l),val)
    a.action(s,'e-test')
    const scan=l.check
    assert.equal(scan.trials.length,10)
    assert.equal(scan.pass,scan.objectives.every(Boolean))
    if(scan.pass)solutions++
    for(const u of scan.trials){
       const {r,c}=a.partsE(l.s.w.d),d=a.withValues(l.s.w.d,{[r.ref]:u.r,[c.ref]:u.c})
       if(!m.plant)report.reference.push(verifyPulse(l,d,u.test,u.r,u.c))
       report.runs.push({id,val,test:m.tests[u.test],...u})
    }
    if(m.plant){
       for(let i of [0,1]){a.action(s,'e-trial:'+i);checkPlant(l)}
    }else{
       for(const bits of ['0000000000000000','1111111111111111','0100111000101101','1111100001000001']){
         l.bits=bits;const parts=a.partsE(l.s.w.d)
         report.reference.push(verifyPulse(l,l.s.w.d,2,parts.r.value,parts.c.value))
       }
    }
  }
  assert.equal(solutions,1)
  const options=a.compareE(l)
  assert.equal(options.filter(q=>q.pass).length,1)
  report.goals[id]={settings:m.values,solution:options.find(q=>q.pass).value}
  a.action(s,'e-set:2');a.action(s,'e-test');assert(l.check.pass)
  a.action(s,'e-menu:input')
  if(!m.plant){
     a.action(s,'e-pattern:empty');a.action(s,'e-bit:3');a.action(s,'e-bit:4')
  }else a.action(s,'e-stress:0.75')
  a.action(s,'e-custom')
  assert.equal(a.runE(l).pass,null)
  assert(l.check.pass)
  const cc=a.downloadE(s,'trace').body.trim().split('\n')
  assert.equal(cc.length,m.n+2)
  assert(!cc.some(line=>line.includes('undefined')||line.includes('NaN')))
  a.action(s,'e-trial:0')
  a.action(s,'e-menu:notes')
  a.assignField(s,'memo','a <small> clue & a "+5" note\nOne more line')
  a.action(s,'e-capture')
  assert.equal(l.saved.length,1)
  const html=a.paperE(l)
  assert(html.includes('&lt;small&gt;')&&!html.includes('<script'))
  a.action(s,'e-close');a.action(s,'e-set:0');assert(!l.check)
  a.action(s,'e-menu:notes');a.action(s,'e-recall:0')
  assert.equal(a.valueE(l),m.values[2]);assert(l.check.pass)
  a.action(s,'e-lab:'+a.idsE[(a.idsE.indexOf(id)+1)%4]);a.action(s,'e-lab:'+id)
  assert.equal(l.at,a.currentE(s).at)
  const book=a.exportE(s)
  const hostile=structuredClone(book)
  const card=hostile.labs.find(u=>u.id===id)
  card.check={pass:true};card.board.report={finding:'healthy'}
  const safe=a.currentE(a.restoreE(hostile))
  assert.equal(safe.check,null);assert(!safe.replay&&!safe.s.live&&!safe.s.w.report)
  for(const [key,x] of [['bits','0111!'],['trial',7],['at',Infinity],['setting',-5],['note','a'.repeat(401)],['stress',64],['tab','hardware']]){
    const v=structuredClone(book)
    v.labs[0][key]=x
    assert.throws(()=>a.restoreE(v))
  }
  if(write){
    fs.writeFileSync(path.join(__dirname,'../examples/'+id+'-trace.csv'),cc.join('\n')+'\n')
  }
}
const max=Math.max(...report.reference.map(r=>r.peakErrorV))
console.log(report.runs.length,'goal runs.',report.rows,'analytical or direct sample checks, peak absolute voltage delta',max)
if(write)fs.writeFileSync(path.join(__dirname,'../data/labs.json'),JSON.stringify(report,null,2)+'\n')
