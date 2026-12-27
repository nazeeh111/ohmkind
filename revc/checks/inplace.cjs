const A=require('node:assert/strict'),m=require('./runtime.cjs')
const s=m.initial(),calls=[]
function act(...ids){for(const id of ids){
 const ui=m.renderScreen(s,1360,true)
 A(ui.buttons.some(b=>b.id===id),'Missing control '+id+' on '+s.page)
 m.handle(s,id);A(!s.alert,s.alert);calls.push(id)
}}
function measure(ref,value){
 act('part:'+ref,'board-test')
 const rec=m.resolveSweep(s),r=m.identify(rec)
 A.equal(r.kind,ref[0])
 A(Math.abs(r.value/value-1)<.001)
 A.equal(rec.ref,ref)
 A.equal(rec.revision,s.w.rev)
 A.equal(rec.route,[s.w.placed[ref+'.1'],s.w.placed[ref+'.2']].join('–'))
 A.equal(rec.port[0],'N'+s.w.report.graph.nodes[ref+'.1'])
 A(!rec.network.some(p=>p.ref===ref||p.kind==='V'))
 A(rec.isolated&&rec.deenergized&&rec.discharged&&rec.sourceRemoved)
 A.equal(JSON.stringify(m.exportData(s)),JSON.stringify(rec))
 return rec
}
act('examples','examples-pick:capacitance')
let rec=measure('C1',1e-6)
A.match(m.renderScreen(s,390,true).svg,/Outside tolerance/)
act('nav:bench','repair','choose:1','fix','inspect')
const correct=measure('C1',100e-9)
A.notEqual(rec.revision,correct.revision)
act('next-passive');A.equal(m.identify(m.resolveSweep(s)).kind,'R')
act('nav:bench','back-build','remove','nav:tester')
A.throws(()=>m.resolveSweep(s),/practice build/)
for(let k of ['contact','short','occupancy','polarity','wiring']){
 act('nav:bench','examples','examples-pick:'+k,'board-test')
 A.throws(()=>m.resolveSweep(s))
}
act('nav:bench','projects','projects-pick:active','examples','examples-pick:healthy','board-test')
A.throws(()=>m.resolveSweep(s),/active stage/)
act('nav:bench','projects','projects-pick:inductor','examples','examples-pick:healthy')
measure('L1',.01)
act('nav:bench','projects','projects-pick:multistage','examples','examples-pick:healthy')
let mult=measure('C1',1e-7)
A.equal(mult.network.length,3)
const blinded=m.clone(mult);delete blinded.ref
A.equal(m.identify(blinded).kind,'C')
act('next-passive')
A.equal(m.identify(m.resolveSweep(s)).status,'ambiguous')
console.log('In-place graph, four-wire qualification, revision refresh, value substitution, uncertainty and active-stage refusal passed.',calls.length,'control actions.')
