// Exercise public actions in the actual HTML bundle, including file formats and refusal paths.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),a=require('./runtime.cjs')
const folder=path.join(__dirname,'..'),root=path.join(folder,'..')
const read=f=>fs.readFileSync(path.join(root,f),'utf8')
const named=(file)=>{const s=a.initial();a.openFileD(s,read(file),file.split('/').at(-1),'');return s}
const graph=s=>a.renderScreen(s,1360,true)
function run(s,...ids){
 for(let id of ids){
    if(Array.isArray(id))a.handle(s,...id)
    else a.handle(s,id)
    A.equal(s.alert,'',JSON.stringify(id)+' '+s.alert)
 }
 return s
}
const round=s=>a.restoreD(JSON.parse(a.downloadData(s,'project').body))
const fail=(s,id)=>{a.handle(s,id);A(s.alert,'expected refusal '+id);s.alert=''}
const approx=(x,y,e=1e-7)=>A(Math.abs(x-y)<=e*Math.max(1e-12,Math.abs(y)),x+' differs from '+y)
let count=0
for(let f of ['examples/passive.asc','examples/active.cir','examples/multistage.cir','revc/examples/mirror.asc','revc/examples/filter.net','revc/examples/filter.xml','revd/examples/basic-circuitjs.txt']){
 const s=named(f)
 A(s.w.d.canSim,f)
 A(a.provePlan(s.w.d,s.w.plan.map))
 A.equal(a.parseBench(a.downloadData(s,'netlist').body,'roundtrip').normalized,s.w.d.normalized)
 run(s,'go:build','assemble','inspect')
 A.equal(s.w.report.finding,'healthy')
 A.equal(round(s).w.report.finding,'healthy')
 count++
}
if(process.argv[2]){
 const c=a.initial()
 a.openFileD(c,fs.readFileSync(process.argv[2],'utf8'),'Reference.asc','')
 A(c.w.d.acPractice);A.equal(c.w.d.parts.find(q=>q.ref==='R1').value,1000)
 approx(c.w.d.parts.find(q=>q.ref==='C1').value,1e-7)
 run(c,'go:build','assemble','inspect');A.equal(c.w.report.finding,'healthy');count++
}
console.log(count,'file inputs passed')
for(let [id] of a.KITLIST){
 const s=run(a.initial(),'kit:'+id)
 const q=a.responseD(s.w.d,'db')
 A(q.y.every(Number.isFinite),id)
 run(s,'go:build','layout','assemble')
 A(a.provePlan(s.w.d,s.w.placed))
 run(s,'inspect')
 const variables=s.w.d.parts.filter(p=>p.tol).length
 A.equal(s.w.report.finding,variables<=6?'healthy':'stale',id+' all checks')
 A.equal(round(s).w.report.finding,s.w.report.finding,id)
 A(a.downloadData(s,'report').body.includes(s.w.d.name))
}
console.log(a.KITLIST.length,'project layouts, simulations and saves passed')
for(const fault of ['contact','polarity','wiring','short','capacitance','performance','occupancy']){
 const s=run(a.initial(),'fault:'+fault)
 A.equal(s.w.report.finding,fault)
 if(fault==='capacitance'){
   A(s.w.report.checks.dc.pass&&!s.w.report.checks.step.pass)
   run(s,'measure')
   const estimated=a.identifyD(a.resolveSweep(s))
   A.equal(estimated.kind,'C');approx(estimated.value,1e-6,.01)
   run(s,'go:test','repair','replace:0.1','repair-do')
   A(!s.w.report&&!s.w.evidence)
   run(s,'inspect');A.equal(s.w.report.finding,'capacitance');A.equal(s.w.trace.accepted,false)
 }
 const before=s.w.rev
 run(s,'repair')
 if(fault==='capacitance')run(s,'replace:1')
 run(s,'repair-do');A(!s.w.report&&!s.w.evidence)
 A(s.w.rev>before)
 const resume=round(s);run(resume,'inspect')
 A.equal(resume.w.report.finding,'healthy',fault)
 A(resume.w.trace?.accepted,'repair verification '+fault)
 A.deepEqual(resume.w.trace.repeat,['structure','identity','dc','step','db','phase'])
 A(round(resume).w.trace.accepted,fault)
 run(s,'inspect');A(s.w.trace.accepted)
}
console.log('Seven guided repairs, wrong replacement, stale records, rechecks and session resumption passed')
{
 const s=a.initial();const q=s.w
 run(s,'go:build','view:top')
 graph(s)
 for(let [h,x,y] of s.sceneRegion.holes)A.equal(a.pointCommand(s,'orbit',x,y),h)
 const others=s.sceneRegion.holes.map(p=>p[0]).filter(h=>!Object.values(q.plan.map).includes(h))
 const h=others.find(h=>h.slice(1)===q.plan.map[q.selected].slice(1))
 const k=q.selected
 run(s,'hole:'+h,'assemble','inspect')
 A.equal(q.placed[k],h);A.equal(q.report.finding,'healthy')
 run(s,'go:build','pin:'+k,'remove')
 A(!q.evidence&&!q.report&&!q.placed[k])
 run(s,'undo','inspect');A.equal(q.report.finding,'healthy')
 run(s,'go:build','probes');A.equal(s.probeSites.length,3)
 A(!s.probeSites.some(h=>Object.values(q.placed).includes(h)))
 run(s,'probes','part:R1','remove')
 const bad=Object.keys(q.placed).find(v=>v==='C1.1')
 let hijack=others.find(v=>v.slice(1)===q.placed[bad].slice(1)&&!Object.values(q.placed).includes(v))
 run(s,'hole:'+hijack);A(q.conflict)
 run(s,'correct','inspect');A.equal(q.report.finding,'healthy')
 const q2=round(s)
 run(q2,'go:studio','part:C1','pin-design')
 a.assignField(q2,'value','220n')
 run(q2,'value');A(!q2.w.report&&!q2.w.evidence&&q2.baseline)
 approx(a.activePart(q2.w).value,2.2e-7)
 run(q2,'undo-design');A(!q2.w.report);approx(a.activePart(q2.w).value,1e-7)
}
{
 let s=a.initial()
 run(s,'draw-new')
 fail(s,'draw-apply')
 for(let [k,m,n] of [['V',13,57],['R',13,19],['C',19,63],['W',63,57],['P',19],['G',57]]){
    run(s,'draw-tool:'+k,['drawing-grid',m])
    if(n!=null)run(s,['drawing-grid',n])
 }
 run(s,'draw-apply')
 A.equal(s.w.d.parts.length,3)
 A(s.drawing)
 run(s,'part:R1',['values',4700])
 A.equal(round(s).drawing.pieces[1].value,4700)
 run(s,'go:editor','draw-current','draw-clear','draw-undo','draw-apply')
 A.equal(s.w.d.parts.find(p=>p.ref==='R1').value,4700)
 run(s,'go:editor')
 const d=s.w.d
 s.deck='V1 in 0 1\nX1 in out opamp\nR1 out 0 1000'
 fail(s,'apply-editor');A.equal(s.w.d,d)
 run(s,'go:projects','kit:bridge','go:projects','recent:0')
 A.equal(s.w.d.normalized,d.normalized)
}
{
 let s=a.initial()
 for(let [t,goal] of [['Smooth noise at 330 Hz','lowpass'],['Block DC at 2.2 kHz','highpass'],['Delay by 2 ms','delay'],['Scale to 950 mV','divider']]){
   run(s,'go:goals');s.brief=t;run(s,'brief')
   A.equal(s.proposal.mode,goal)
   A(s.proposal.err<.04,t)
   A(s.proposal.min<=s.proposal.nominal&&s.proposal.max>=s.proposal.nominal)
   run(s,'use-proposal');A.equal(s.page,'studio')
   run(s,'go:build','assemble','inspect');A.equal(s.w.report.finding,'healthy')
 }
 run(s,'kit:passive','go:optimize');graph(s)
 A(s.candidate?.better)
 run(s,'tune-apply');A(s.baseline)
 A(Math.abs(a.responseD(s.w.d,'db').pole-330)<20)
 run(s,'kit:multistage','go:lab','next-node');A.equal(s.w.d.out,'mid')
 a.assignField(s,'frequency','20000');fail(s,'set-hz')
 a.assignField(s,'frequency','254.3');run(s,'set-hz','window:2','sweep-part','sweep-set:0')
 A(s.baseline);A.equal(s.hz,254.3)
 const text=a.downloadData(s,'trace').body;A(text.startsWith('seconds'));A.equal(text.trim().split('\n').length,182)
 run(s,'kit:passive')
 const candidates=a.sweepExperiment(s.w.d,'C1',330)
 A.equal(candidates.filter(v=>Math.abs(v.value/1e-7-1)<1e-7).length,1)
 A(a.downloadData(s,'sweep').body.startsWith('ref,value,hz'))
}
{
 const s=a.initial()
 run(s,'go:learn')
 for(let [i,lesson] of a.lessonBank.entries())run(s,'lesson:'+i,'answer:'+lesson[4])
 A.equal(round(s).mastery.length,a.lessonBank.length)
 for(let i=0;i<6;i++){
   a.newMystery(s,i)
   run(s,'go:challenge')
   fail(s,'open-mystery');fail(s,'guess:short')
   run(s,'clue:0','clue:1','clue:2','clue:3','guess:'+s.mystery.w.report.finding,'open-mystery')
   A.equal(s.page,'test')
 }
 run(s,'kit:passive','go:program')
 for(let [id,text] of Object.entries(a.programs)){
   run(s,'program:'+id,'compile','tick','play','play','restart')
   A.equal(s.rule,text);A(!s.playing)
   const q=a.cachedControl(s);A(q.flips>=4&&q.flips<=6)
   A.equal(a.downloadData(s,'serial').body.trim().split('\n').length,241)
 }
 const rule=s.rule
 a.assignField(s,'rule','throw new Error()');fail(s,'compile');A.equal(s.rule,rule)
}
{
 const s=a.initial()
 run(s,'go:import','sample','import')
 A.equal(s.w.d.parts.length,5)
 const d=s.w.d
 for(let invalid of [read('revc/examples/unknown.cir'),'(kicad_sch (version 20240000))','V1 in 0 4\nR1 in out 1000','V1 x 0 1\nC1 0 0 5','Xmos 1 2 3 model','{"format":"bad"}','V1 a 0 1\nR1 a b 1k\nR1 b 0 2k']){
   s.draft=invalid;fail(s,'import');A.equal(s.w.d,d)
 }
 const e=named('revd/examples/ad2.json')
 A(e.w.readOnly&&e.w.report.finding==='healthy')
 A.equal(round(e).w.report.finding,'healthy')
 A.throws(()=>a.inspectD(e.w))
 const z=a.downloadData(e,'survey').body;A.throws(()=>a.openFileD(e,z,'same.json'))
}
console.log('3D picking, alternatives, drawn designs, goal synthesis, tolerance tuning, controller, lessons, imports and refusals passed.')
