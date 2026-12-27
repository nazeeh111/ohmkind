const a=require('../index.cjs'),A=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs')
const results={}
for(let brief of ['Filter at 330 Hz','Block DC at 100 Hz','Delay by 2 ms','Reduce to 0.9 V']){
 let s=a.initial()
 s.brief=brief
 a.action(s,'brief');a.action(s,'use-proposal')
 const goal=a.projectSpec(s)
 A(goal.pass)
 A(Math.abs(goal.nominal/s.proposal.nominal-1)<.001)
 A.equal(goal.bounds.length,4)
 A.equal(a.downloadData(s,'corners').body.trim().split('\n').length,5)
 a.action(s,'go:build');a.action(s,'assemble');a.action(s,'inspect')
 const measured=a.observedSpec(s.w,s.spec)
 if(goal.spec.mode==='divider')A.equal(measured.status,'pass')
 if(goal.spec.mode==='lowpass')A.equal(measured.status,'unresolved')
 A.deepEqual(a.restoreD(a.exportD(s)).spec,s.spec)
 results[brief]={goal,measured}
 a.action(s,'go:studio');a.action(s,'part:R1');a.assignField(s,'value','1meg');a.action(s,'value')
 A(!s.w.report&&s.spec)
 A.equal(a.observedSpec(s.w,s.spec).status,'unresolved')
}
const s=a.initial();a.action(s,'go:spec')
a.action(s,'spec-mode:lowpass');a.action(s,'spec-band:2');s.specTarget='159';a.action(s,'spec-run')
const q=a.projectSpec(s)
A(q.inRange&&!q.pass)
a.action(s,'fault:capacitance');A.equal(a.observedSpec(s.w,s.spec).status,'fail')
for(let n of [320,390,1360]){
 const f=a.renderScreen(s,n,true)
 A(f.svg.includes('Practice')||s.page==='test')
}
fs.writeFileSync(path.join(__dirname,'../data/design-checks.json'),JSON.stringify(results,null,2)+'\n')
console.log('Four synthesized goals, edits, DC intervals, crossing ambiguity and a nominal-only 2% check passed.')
