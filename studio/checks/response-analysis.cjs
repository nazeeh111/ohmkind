'use strict'
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const a=require('../api.cjs'),root=path.resolve(__dirname,'../..')
// The default tests the shipped DockBG API. Before a build, --source evaluates
// only project code in memory against the same model and evidence functions.
function sourceMetrics(){
 const html=fs.readFileSync(path.join(root,'docs/index.html'),'utf8')
 const body=html.split('<script>')[1].split('</script>')[0]
 const moduleText=fs.readFileSync(path.join(__dirname,'../design/response-analysis.js'),'utf8')
 A.match(body,/\nmountD\(\)\s*$/)
 return new Function(body.replace(/\nmountD\(\)\s*$/,'')+'\n'+moduleText+'\nreturn diagnosticMetrics')()
}
const source=process.argv.includes('--source'),metrics=source?sourceMetrics():a.DockBG.diagnosticMetrics
A.equal(typeof metrics,'function','Rebuild the application or use --source to test before integration.')
function near(actual,expected){
 A(Math.abs(actual-expected)<1e-10,`${actual} differs from ${expected}`)
}
function read(s,name){
 a.fileReadE(s,fs.readFileSync(path.join(root,'reve/examples',name+'.json')),name+'.json')
}
function withheld(w){
 const q=metrics(w)
 A.equal(q.status,'unavailable')
 A(q.reason)
 for(const key of ['dc','step','db','phase','crossing','crossingSeconds'])A.equal(q[key],null,key)
}

// Exercise an actual revision change. The earlier record still exists in the
// project's history while new readings are pending.
const s=a.start()
withheld(s.w)
a.action(s,'f-page:open')
read(s,'before')
a.action(s,'f-open')
a.action(s,'f-inspect-file')
A.equal(s.w.rev,7)
const before=metrics(s.w)
A.equal(before.status,'outside')
A.deepEqual([before.dc.outside,before.step.outside,before.db.outside,before.phase.outside],[0,59,7,5])
A.deepEqual([before.step.count,before.db.count,before.phase.count,before.dc.count],[60,7,7,1])
A.deepEqual([before.step.unit,before.db.unit,before.phase.unit,before.dc.unit],['V','dB','°','V'])
near(before.dc.delta,-.0000825594093442)
near(before.step.delta,-.69436566039662)
near(before.step.seconds,.0026)
near(before.step.excess,.6324890660825992)
A.equal(before.step.index,51)
near(before.db.delta,-19.872310587762318)
A.equal(before.db.hz,3000)
near(before.phase.delta,-51.07480315776229)
A.equal(before.phase.hz,30)
near(before.crossingSeconds.predicted,.00100015886428923)
A.equal(before.crossingSeconds.recorded,null)
A.equal(before.crossing,null)
a.action(s,'f-survey:edit')
withheld(s.w)
read(s,'after')
const w=s.w
A.equal(w.rev,8)
A.deepEqual(w.observed.map(r=>r.revision),[7,8])
const snapshot=structuredClone(w),after=metrics(w)
A.equal(after.status,'inside')
for(const key of ['dc','step','db','phase']){
 const q=after[key]
 A.equal(q.outside,0)
 A.equal(q.excess,0)
 A.equal(q.absDelta,Math.abs(q.delta))
 A.deepEqual([q.low,q.high],w.report.model.bounds[key][q.index])
}
near(after.crossing.predicted,.00100015886428923)
near(after.crossing.recorded,.000987356575836275)
near(after.crossing.delta,-.0000128022884529557)
A.equal(after.crossing.unit,'s')
A.deepEqual(metrics(w),after)
A.deepEqual(w,snapshot)

// Recompute the project's own checks for synthetic control traces.
function control(change){
 const t=structuredClone(w),raw=t.observed.at(-1)
 change(raw.capture.samples,t.report.model)
 const result=a.diagnosisD(t.d,raw)
 t.report=result.r;t.evidence=result.e
 return metrics(t)
}
const turn=control((v,m)=>{v.phase[2]=m.nominal.phase[2]+358})
near(turn.phase.delta,-2)
A.equal(turn.status,'inside')
const wrap=structuredClone(w)
wrap.report.model.nominal.phase[1]=179
wrap.report.model.bounds.phase[1]=[177,181]
wrap.report.samples.phase[1]=-179
near(metrics(wrap).phase.delta,2)
A.equal(metrics(wrap).phase.outside,0)
const separate=control((v,m)=>{
 v.step[0]=m.nominal.step[0]+.055
 v.step[19]=m.nominal.step[19]+.06
})
A.equal(separate.step.index,19)
A.equal(separate.step.excess,0)
A.equal(separate.step.outside,1)
A.equal(separate.status,'outside')
const scaled=control(v=>{v.dc[0]*=.5;v.step=v.step.map(x=>x*.5)})
A.equal(scaled.dc.outside,1)
near(scaled.crossing.recorded,after.crossing.recorded)
for(const change of [v=>{v.step.fill(1)},v=>{v.step[40]=.1},v=>{v.dc[0]=0}]){
 const q=control(change)
 A.equal(q.status,'outside')
 A.equal(q.crossingSeconds.recorded,null)
 A.equal(q.crossing,null)
}
for(const change of [
 t=>t.rev++,t=>t.report.revision--,t=>t.evidence.revision--,t=>t.observed.at(-1).revision--,
 t=>t.observed.at(-1).capture.revision--,t=>{t.evidence.capture.id='other'},
 t=>{t.observed.at(-1).capture.blockTimes.reverse()},t=>{t.report.receiver.qualified=false},
 t=>{t.observed.at(-1).capture.pair.reverse()},t=>{t.evidence.capture.origin='external'},
 t=>{t.evidence.capture.simultaneous=false},t=>{t.report.receiver.qualified='false'},
 t=>{t.observed.at(-1).capture.binding='other'},t=>{t.evidence.capture.basis='other'},
 t=>{t.observed.at(-1).capture.calibrated=false},t=>{t.report.graph.full=false},
 t=>{delete t.report.checks.step},t=>{delete t.report.model},t=>{t.report.model.dt*=2},
 t=>{t.report.model.freq[0]=0},t=>{t.report.model.nominal.db.pop()},
 t=>{t.report.samples.step.pop()},t=>{t.report.samples.phase[0]=NaN},
 t=>{t.report.model.bounds.dc[0].reverse()},t=>{t.report.model.bounds.step[7][1]=Infinity}
]){
 const t=structuredClone(w)
 change(t)
 withheld(t)
}
console.log('Response comparison · '+(source?'source':'shipped')+' · revisions 7 and 8, edit, bounds, phase wrapping, crossing and evidence controls passed.')
