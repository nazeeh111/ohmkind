'use strict'
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict'),a=require('../index.cjs')
const limit=require('./limits.json')
const read=file=>fs.readFileSync(path.join(__dirname,'../..',file))
const json=x=>JSON.stringify(x),clone=x=>structuredClone(x)
const report={runs:[],guards:[],ingested:[],replays:[],fits:[],physical:false,stalePass:0}
const play=(s,...ids)=>{for(let k of ids)a.action(s,k);return s}
const bench=(...cmd)=>play(a.createE(),'e-menu:bench',...cmd)
const screen=s=>{const v=a.renderScreen(s,390,true);A(!/\b(undefined|NaN|Infinity)\b/.test(v.svg));return v}
function refuse(name,fn){
 let msg=''
 try{fn()}catch(e){msg=e.message}
 A(msg,'Expected a refusal for '+name)
 report.guards.push({name,reason:msg.slice(0,200)})
}
for(let file of ['examples/passive.asc','examples/active.cir','examples/multistage.cir','revc/examples/filter.xml','revc/examples/filter.net','revd/examples/basic-circuitjs.txt','revd/examples/anonymous.json','revd/examples/before.json','revd/examples/ad2.json','revd/examples/session.json']){
  const s=a.load(read(file),path.basename(file))
  play(s,'e-bench:file')
  const info=a.benchFactsE(s.w)
  A(info.planned);A.equal(a.benchE(s).w,s.w);A(!s.live)
  screen(s)
  if(file.endsWith('passive.asc'))A.equal(s.w.d.format,'LTspice')
  if(file.includes('active.cir'))A(s.w.d.modelOnly)
  if(file.includes('anonymous')){
     A(info.full&&info.matched);A(info.netlist.includes('N'))
  }
  report.ingested.push({file,source:s.w.d.format,title:s.w.d.name,pins:s.w.plan.keys.length,planned:info.planned,finding:info.finding||null,modelOnly:s.w.d.modelOnly})
}
for(const [name,v] of [
 ['unresolved subcircuit',read('revc/examples/unknown.cir')],
 ['unresolved diode','V1 in 0 1\nD1 in out unknown\n.end'],
 ['foreign schematic','(kicad_sch (version 20231120))'],
 ['missing ground','V1 in ref 1\nR1 in out 10k\nC1 out ref 100n\n.end'],
 ['repeated part','V1 in 0 1\nR1 in out 10k\nR1 out 0 100n\n.end']
])refuse(name,()=>a.load(v))
const d=a.parseBench(read('examples/passive.asc').toString(),'Test')
const bad=a.makeProject(d)
bad.plan.map['R1.1']=bad.plan.map['R1.2']
A(!a.provePlan(d,bad.plan.map))
const {before,after}=a.recordingsE
for(let [k,change] of [
 ['unchanged revision',q=>q.raw.revision=7],
 ['other fixture',q=>q.raw.fixture='another'],
 ['changed source',q=>q.source=q.source.replace('10k','18k')],
 ['changed polarity',q=>q.source=q.source.replace('polcap','cap')],
 ['wrong origin',q=>q.raw.origin='external'],
 ['reused frame',q=>q.raw.frames[0].seq=before.raw.frames[2].seq],
 ['reused capture',q=>q.raw.capture.id=before.raw.capture.id],
 ['reused contact',q=>Object.values(q.raw.contacts)[0].id=Object.values(before.raw.contacts)[0].id],
 ['one nanosecond between records',q=>q.raw.capture.blockTimes[0]=String(BigInt(before.raw.capture.blockTimes.at(-1))+1n)],
 ['missing inter-record gap',q=>q.raw.capture.blockTimes[0]=String(BigInt(before.raw.capture.blockTimes.at(-1))+214999999n)],
 ['regressing acquisition',q=>q.raw.capture.blockTimes=clone(before.raw.capture.blockTimes)],
 ['missing pair',q=>delete q.raw.capture.pair],
 ['wrong pair',q=>q.raw.capture.pair.reverse()],
 ['simultaneous flag missing',q=>delete q.raw.capture.simultaneous],
 ['whole scan simultaneous',q=>q.raw.capture.sequential=false],
 ['shortened capture',q=>q.raw.capture.samples.step.pop()],
 ['multiple active pairs',q=>q.raw.capture.activePairs=2],
 ['phase missing',q=>q.raw.capture.samples.phase=[]],
 ['unqualified receiver',q=>q.raw.load.rin=1],
 ['stale binding',q=>q.raw.capture.binding='older'],
 ['discharge missing',q=>q.raw.cold.discharged=false],
 ['isolation missing',q=>q.raw.cold.isolated=false],
 ['stimuli not disconnected',q=>q.raw.cold.stimuliDisconnected=false],
 ['residual unchecked',q=>q.raw.cold.reboundChecked=false],
 ['contact revision',q=>Object.values(q.raw.contacts)[1].revision--],
 ['edited conductor',q=>q.raw.pairs.ohms['1-2']=.1],
 ['load changed after acquisition',q=>q.raw.load.series=4701]
]){
  const s=bench('e-bench:ad2','e-bench:edit'),q=clone(after)
  change(q)
  refuse(k,()=>a.addSurveyE(s,json(q)))
  if(a.benchFactsE(s.w).accepted)report.stalePass++
  A(!s.w.report&&a.benchE(s).pending)
}
A.equal(report.stalePass,limit.acceptedReplaysWithStaleEvidence)
for(const demo of ['contact','ad2']){
 const s=bench('e-bench:'+demo),u=s.w,info=a.benchFactsE(u)
 A(!info.accepted)
 if(demo==='contact'){
    A.equal(info.poor,1);A.equal(info.occupied,6);A.equal(info.good,5)
    A(!info.signals&&!info.full&&!info.netlist&&!info.matched)
    A.equal(u.report.graph.nodes['R1.1'],null)
    refuse('poor contact as-built export',()=>a.action(s,'e-bsave:observed'))
 }else{
    A(info.timed&&info.netlist&&info.full&&info.matched)
    A(u.report.checks.dc.pass&&!u.report.checks.step.pass&&!u.report.checks.db.pass&&!u.report.checks.phase.pass)
    const lead=u.selected
    A(a.action(s,'e-bsave:observed').body.includes('Simulated'))
    A.equal(lead,'R1.1')
 }
 const summary=w=>({facts:a.benchFactsE(w),trace:w.trace,revision:w.rev})
 const run={demo,before:summary(u)}
 play(s,'e-bench:edit');A(!s.w.report&&!s.w.evidence&&!s.w.trace)
 for(const k of ['project','survey','observed'])refuse(k+' after edit',()=>a.action(s,'e-bsave:'+k))
 A.equal(a.equivalentShuntE(s.w).status,'ambiguous')
 play(s,'e-bench:fresh')
 const r=summary(s.w)
 A(r.facts.accepted&&r.trace.to>r.trace.from)
 A.deepEqual(r.trace.repeat,['structure','identity','dc','step','db','phase'])
 run.after=r
 const saved=a.action(s,'e-bsave:project')
 const loaded=a.restoreD(JSON.parse(saved.body))
 A(a.benchFactsE(loaded.w).accepted)
 refuse('repeat the accepted survey',()=>a.addSurveyE(s,a.action(s,'e-bsave:survey').body))
 if(demo==='ad2'){
    A.deepEqual(r.trace.failed,['step','db','phase'])
    const trace=a.benchTraceE(s.w,'step',19)
    A(Math.abs(trace.prior[19]-trace.observed[19])>.5)
    for(const [factor,w] of [[10,u],[1,s.w]]){
       const fit=a.equivalentShuntE(w)
       const actual=w.evidence.readings.C1*factor
       A.equal(fit.status,'equivalent')
       A(Math.abs(fit.estimate/actual-1)<limit.fitRelativeError)
       A.equal(fit.excess,factor===10)
       A(!fit.deficit)
       const {predicted,...data}=fit
       report.fits.push({...data,simulatorTruth:actual})
    }
    for(const perturb of [q=>q.samples.db[2]=10,q=>q.samples.phase[0]+=180,q=>q.samples.step[30]+=.05,q=>q.samples.phase[2]+=30,q=>q.samples.dc[0]*=.85]){
       const test=clone(after)
       perturb(test.raw.capture)
       const w=a.importedSurvey(a.initial(),test)
       A.equal(a.equivalentShuntE(w).status,'ambiguous')
    }
 }
 report.replays.push(run)
}
// Replay an actual file pair without using demo buttons. Compare the original plan and
// an alternate observation. A positional label alone must never produce a netlist.
const real=a.load(read('examples/passive.asc'),'passive.asc')
play(real,'e-bench:file')
const oldPlan=json(real.w.plan.map)
a.addSurveyE(real,read('reve/examples/before.json').toString())
A.notEqual(json(real.w.placed),oldPlan)
play(real,'e-bench:edit')
a.addSurveyE(real,read('reve/examples/after.json').toString())
A(a.benchFactsE(real.w).accepted)
const untrusted=clone(after)
const pos=untrusted.raw
delete pos.capture;delete pos.pairs;delete pos.cold;pos.contacts={};pos.positionOnly=true
const item=a.importedSurvey(a.initial(),untrusted)
const partial=a.benchFactsE(item)
A(!partial.full&&!partial.signals&&!partial.accepted&&!partial.netlist&&!partial.good)
for(let q of [0,1,2,3]){
 const z=bench('e-menu:make','e-draft:'+q,'e-plan')
 const spec=z.e.proposal
 A(spec.result.pass);A.equal(spec.result.bounds.length,4)
 const prev=z.w
 play(z,'e-accept');A.notEqual(z.w,prev);A.equal(z.w.report,null)
 report.runs.push({goal:spec.text,spec:spec.spec,nominal:spec.result.nominal,min:spec.result.min,max:spec.result.max})
}
for(const prompt of ['motor at 1 V','-2 V','10 V','switch at 50 Hz and 10 kHz','mains filter at 50 Hz','output 1/2 V','band-pass 440 Hz'])refuse(prompt,()=>a.proposeE(prompt))
const rank=bench('e-bench:ad2','e-bench:edit','e-bench:fresh')
play(rank,'e-btab:plan','e-bpin:C1.1','e-menu:try-part')
a.assignField(rank,'spares','47n, 100nF, 220n')
play(rank,'e-rank')
const best=rank.e.spares.result.rows[0]
A(best.robust&&Math.abs(best.value-1e-7)<1e-15)
A(rank.e.spares.result.usesReadings)
const prior=rank.w
play(rank,'e-option:1','e-keep')
A(!rank.w.report&&!rank.w.readOnly&&!rank.w.observed?.length)
A(a.provePlan(rank.w.d,rank.w.plan.map))
A(prior.trace.accepted)
play(rank,'e-menu:studio','e-studio:prior');A(a.benchFactsE(rank.w).accepted)
const alt=bench('e-menu:try-part','e-rank')
alt.w.rev++
refuse('stale spare preview',()=>a.action(alt,'e-keep'))
for(let text of ['12kΩ','0','-3','10n,,1n','2 nF, 1 kH','unknown'])refuse('invalid C list '+text,()=>a.trySparesE(a.initial().w,'C1',text))
console.log(report.ingested.length,'imports,',report.guards.length,'refusals. Paired records, expired evidence, observed SPICE, alternate layout, equivalent fit and component changes passed.')
if(process.argv.includes('--record'))fs.writeFileSync(path.join(__dirname,'../data/bench.json'),json(report)+'\n')
