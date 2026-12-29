'use strict'
// Exercise the single-output and simultaneous probe paths on reversible,
// piecewise-constant input. Only load the repository's built-in script.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const bytes=fs.readFileSync(path.join(__dirname,'../../docs/index.html'),'utf8')
const body=bytes.split('<script>')[1].split('</script>')[0]
A.match(body,/\nmountD\(\)\s*$/)
const {mna,transitionD,implicitD}=new Function(body.replace(/\nmountD\(\)\s*$/,'')+
    '\nreturn {mna,transitionD,implicitD}')()
const signals=[0,1,1,.4,0,-1,1,0,0,.2,.25,.3,-.75,0,0,0,0]
let samples=0,cases=0
// Exact response of an ideal series RL driven by rectangular pulses.
// (The separate ngspice study includes the finite input load.)
for(const resistance of [9.9,100,222.2,1000]){
 for(const ratio of [.0001,.01,.2,1,2,10,100]){
  const inductance=.01
  const m=mna([{kind:'V',value:1,nets:['a','0']},{kind:'R',value:resistance,nets:['a','b']},
               {kind:'L',value:inductance,nets:['b','0']}])
  const sys={m,targets:{b:1},output:'b'},dt=ratio*inductance/resistance
  const one=transitionD(sys,dt),all=transitionD(sys,dt,1024,true)
  const low=transitionD(sys,dt,16),legacy=implicitD(sys,dt,16)
  let current=0
  for(const u of signals){
   const v=(u-resistance*current)*Math.exp(-ratio)
   current=(u-v)/resistance
   const single=one(u),[source,tap,sink,branch]=all(u)
   A(Math.abs(single-v)<2e-6,`Output disagrees with ideal RL at ${ratio} time constants`)
   A(Math.abs(source-u)<1e-10&&Math.abs(tap-single)<1e-10)
   A(Math.abs((branch-current)*resistance)<2e-6&&Math.abs(branch+sink)<1e-10)
   A(Math.abs(source-tap-resistance*branch)<1e-10)
   A.equal(low(u),legacy(u))
   samples++
  }
  A.throws(()=>transitionD(sys,dt,1023),/Invalid integration schedule/)
  A.throws(()=>transitionD(sys,dt,2**21),/Invalid integration schedule/)
  A.throws(()=>transitionD(sys,dt)(NaN),/Unstable model/)
  cases++
 }
}
console.log(JSON.stringify({cases,samples,voltageLimit:2e-6,drive:'piecewise constant',physical:false}))
