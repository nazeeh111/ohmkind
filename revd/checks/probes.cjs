const a=require('../index.cjs'),fs=require('node:fs'),A=require('node:assert/strict')
let points=0
for(let [id] of a.KITLIST){
 const s=a.initial();a.action(s,'kit:'+id)
 A.equal(a.parseBench(a.designDeck(s.w.d),id,s.w.d.out).normalized,s.w.d.normalized)
 for(let mode of ['step','sine','pulse']){
   const d=s.w.d,trace=a.networkTrace(d,mode,100,1)
   for(let [i,v] of trace.rows.entries()){
      A(Math.abs(v.measured-trace.r.y[i])<1e-6,id+' sample mismatch')
      A(v.nodes['0']===0)
      for(let p of d.parts){
        const q=v.parts[p.ref]
        A(Number.isFinite(q.current)&&Number.isFinite(q.v),p.ref)
        if(p.kind==='R')A(Math.abs(q.current*p.value-q.v)<1e-9&&q.power>=0)
        if(p.kind==='C'||p.kind==='L')A(q.energy>=0)
      }
      points++
   }
 }
}
const s=a.initial()
a.action(s,'go:probes')
a.renderScreen(s,1360,true)
a.action(s,'mark');a.action(s,'cursor',.79)
A(a.renderScreen(s,1360,true).svg.includes('Δ'))
a.action(s,'mode:sine');A(!a.renderScreen(s,1360,true).svg.includes('Clear A'))
A.equal(a.downloadData(s,'nodes').body.trim().split('\n').length,182)
A.equal(a.uiScalar('1 MΩ',{kind:'R'}),1e6)
A(Math.abs(a.uiScalar('220 nF',{kind:'C'})-2.2e-7)<1e-15)
console.log(points,'time samples checked. Node values, R power, C/L energy, probe readout, marker and units passed.')
const initial=a.initial(),before=a.responseFor(initial)
a.action(initial,'part:C1');a.action(initial,'values',1e-6)
const after=a.responseFor(initial)
A.equal(after.span,before.span)
A(after.y.at(-1)<.42&&before.y.at(-1)>.99)
A.equal(a.responseFor(a.restoreD(a.exportD(initial))).span,before.span)
a.action(initial,'fit-time')
A(a.responseFor(initial).span>9*before.span)
console.log('Fixed-time component drag, saved span and refit passed.')
