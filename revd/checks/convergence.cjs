const a=require('./runtime.cjs'),A=require('node:assert/strict'),fs=require('node:fs')
const cases=[]
const delta=(u,v)=>Math.max(...u.map((x,i)=>Math.abs(x-v[i])))
for(let [name] of a.KITLIST){
 const d=a.projectD(name).d,sys=a.loadedModel(d),dt=50e-6
 const ref=a.runSeries(sys,dt,60,64).out
 const fast=a.stepD(sys,dt,60,64).out
 const model=a.prediction(d).step
 const finer=a.stepD(sys,dt,60,16384).out
 const at1=a.runSeries(sys,dt,60,1).out
 const q={name,coarse_v:delta(at1,finer),error_64_equivalent_v:delta(ref,fast),refine_v:delta(model,finer)}
 A(q.error_64_equivalent_v<1e-7,name+' update equivalence')
 A(q.refine_v<.0003,name+' accuracy')
 cases.push(q)
}
console.log(cases.map(q=>[q.name,q.coarse_v.toPrecision(3),q.refine_v.toPrecision(3)]))
fs.writeFileSync(require('node:path').join(__dirname,'../data/convergence.json'),JSON.stringify(cases,null,2)+'\n')
