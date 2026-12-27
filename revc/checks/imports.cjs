const fs=require('node:fs'),a=require('node:assert/strict'),m=require('./runtime.cjs')
for(const [file,R] of [['revc/examples/mirror.asc',6800],...(process.argv[2]?[[process.argv[2],1000]]:[])]){
 const draft=fs.readFileSync(file,'utf8')
 const s=m.initial()
 s.draft=draft;m.handle(s,'load');a.equal(s.alert,'')
 const d=s.w.d
 a.equal(d.acPractice,true);a.equal(d.canSim,true);a.equal(d.out,'out')
 a.equal(d.parts.length,3)
 const value=key=>d.parts.find(p=>p.ref===key)
 a.equal(value('V1').value,1);a.equal(value('R1').value,R)
 a(Math.abs(value('C1').value-1e-7)<1e-20)
 a.deepEqual(value('R1').nets.slice().sort(),['in','out'])
 a.deepEqual(value('C1').nets,['out','0']);a.equal(value('C1').polar,false)
 a.match(m.renderScreen(s,390,true).svg,/AC-only source/)
 for(let k of s.w.plan.keys)m.handle(s,'place')
 m.handle(s,'inspect');a.equal(s.w.report.finding,'healthy')
 const flipped=m.clone(s.w.plan.map);[flipped['C1.1'],flipped['C1.2']]=[flipped['C1.2'],flipped['C1.1']]
 a(m.provePlan(d,flipped))
 s.w.placed=flipped;a.equal(m.assess(d,m.observe(s.w)).finding,'healthy')
 a.equal(m.parseDesign(d.normalized).normalized,d.normalized)
 a.throws(()=>m.exercise(d,'polarity'))
 for(const bad of ['AC 1 90','AC 3.1','AC 1 bad','DC 1 AC 1','SINE(0 1 1k)']){
    a.throws(()=>m.parseDesign(draft.replace('Value AC 1','Value '+bad)))
 }
 console.log('AC-only RC import verified.',R,'ohms, 100 nF. Source and nonpolar placement retained. Loaded DC, step, magnitude and phase practice checks passed.')
}
