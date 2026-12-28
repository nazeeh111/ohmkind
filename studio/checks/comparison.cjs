'use strict'
// Comparison on real imports, all supported linear families and ngspice
// waveforms retained with the project. Never open an instrument.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const api=require('../api.cjs'),x=api.DockBG
const cases=[]
const u=()=>x.fresh(api.start())
let rendered=0
const render=v=>{
 const t=x.render(v)
 A(!/\b(?:NaN|undefined|Infinity)\b/.test(t),'Invalid text on '+v.modal)
 rendered++
 return t
}
const test=(name,fn)=>{fn();cases.push(name)}
const action=(v,...ids)=>ids.reduce((_,id)=>x.action(v,id),null)
const close=(a,b,tol)=>A(Math.abs(a-b)<tol,JSON.stringify({a,b,tol}))
let maxStep=0,maxDb=0,maxPhase=0,maxDC=0,references=0
test('Same effective load on both model traces and a separate plan without readings',()=>{
 for(const name of ['passive','active','multistage','coil','ad2']){
   const v=u()
   action(v,'lab:launch:'+name)
   const q=x.currentLab(v),before=JSON.stringify(q.core.w)
   action(v,'compare:open')
   for(const mode of ['step','gain','phase']){
      action(v,'compare:mode:'+mode)
      render(v);v.narrow=true;render(v);v.narrow=false
   }
   const m=v.comparison.m,fit=x.componentSearch(q.core.w.d,v.comparison.source.load,m.node,m.part.ref,m.after.step[19])
   A.equal(fit.corners,2**q.core.w.d.parts.filter(p=>p.tol>0).length)
   action(v,'compare:fit')
   const value=v.comparison.m.value
   A.notEqual(value,m.part.value)
   A.equal(v.comparison.fit.shortlist[0].value,value)
   action(v,'compare:copy')
   const fresh=x.currentLab(v)
   A.notEqual(fresh,q)
   const ctx=x.assessedLab(fresh)
   A(ctx.planned);A(!ctx.facts.current);A.equal(Object.keys(ctx.w.placed).length,0)
   A.equal(ctx.w.selected,m.part.ref+'.1')
   A.equal(ctx.w.d.parts.find(p=>p.ref===m.part.ref).value,value)
   A.equal(before,JSON.stringify(q.core.w));render(v)
   action(v,'lab:tab:Plan')
   A.match(render(v),/cp-map/)
 }
})
test('At 1 ms the RC example responds to a new resistor even when DC barely changes',()=>{
 const v=u()
 action(v,'lab:launch:passive','compare:open')
 const q=x.currentLab(v),m=v.comparison.m
 close(m.before.step[19],1-Math.exp(-1),.0002)
 close(m.after.step[19],1-Math.exp(-10/22),.0002)
 close(m.after.dc,m.before.dc,.0001)
 v.comparison.goal='0.35'
 action(v,'compare:fit')
 const report=JSON.parse(action(v,'compare:export').file.body)
 A.equal(report.hardware,false);A.equal(report.proposed,22000)
 A.equal(report.search.corners,4);A.equal(report.search.choices,25)
 A(report.search.shortlist.length===5)
 const expected=[1/(22000*.99*1e-7*.95),1/(22000*1.01*1e-7*1.05)].map(t=>1-Math.exp(-.001*t))
 close(report.search.shortlist[0].range[0],expected[1],.0002)
 close(report.search.shortlist[0].range[1],expected[0],.0002)
 v.comparison.text='47k'
 A.throws(()=>action(v,'compare:copy'),/Try value/)
 action(v,'compare:value')
 v.comparison.goal='8'
 action(v,'compare:fit')
 A(v.comparison.fit.shortlist[0].error>6)
 const {w}=x.assessedLab(q)
 w.rev++
 A.throws(()=>action(v,'compare:copy'))
 A.throws(()=>action(v,'compare:export'))
})
test('An editable drawing supports a reversible choice and a separate assembly',()=>{
 const v=u()
 action(v,'sketch','compare:open:drawing','compare:part:C1')
 v.comparison.text='470nF';action(v,'compare:value')
 A(v.comparison.m.after.step[19]<.2);render(v)
 action(v,'compare:adopt')
 A.equal(v.modal,'sketch')
 A.equal(x.ink(v).edit.doc.pieces[2].value,470e-9)
 action(v,'draft:undo','compare:open:drawing','compare:copy')
 const q=x.currentLab(v);A(q.sketch);A(!q.core.w.report)
 A.equal(q.sketch.pieces[1].value,22000)
 A.equal(x.ink(v).edit.doc.pieces[1].value,10000)
 action(v,'lab:editDrawing')
 A.equal(x.ink(v).edit.doc.pieces[1].value,22000)
})
test('Branch labels, source scaling and unsupported connections stay explicit',()=>{
 const v=u()
 x.importData(v,'V1 in 0 2\nR1 in mid 10k\nC1 mid 0 100n\nR2 mid out 4.7k\nC2 out 0 47n\n.end','ladder.cir')
 action(v,'confirm-file','compare:open')
 const q=x.currentLab(v),d=q.core.w.d
 const out=v.comparison.m.before
 action(v,'compare:net:'+d.nets.indexOf('mid'))
 A.notDeepEqual(out,v.comparison.m.before);render(v)
 x.action(v,'close')
 action(v,'lab:tab:Assemble','lab:fill','lab:inspect','lab:tab:Signals','lab:plot:db')
 const trace=x.prepareSignals(q)
 A(trace)
 const raw=q.core.w.report.model.nominal.db
 for(let i=0;i<7;i++)close(trace.ref[i],raw[i]-20*Math.log10(2),1e-8)
 A.equal(q.core.w.report.model.nominal.db,raw)
 const csv=action(v,'lab:save:readings').file.body.trim().split('\n')
 close(Number(csv[1].split(',')[1]),trace.ref[0],1e-8)
 action(v,'compare:open')
 const unit=api.parseBench(d.source.replace('in 0 2','in 0 1'),'one','out')
 const ref=x.studyResponse(unit,api.defaultLoad,'out')
 out.gain.forEach((db,i)=>close(db,ref.gain[i],1e-7))
 out.step.forEach((z,i)=>close(z,2*ref.step[i],1e-8))
 A.throws(()=>action(v,'compare:net:'+d.nets.indexOf('0')))
 A.throws(()=>action(v,'compare:part:V1'))
 v.comparison.text='4k\nV2 out 0 9'
 A.throws(()=>action(v,'compare:value'))
 A.equal(x.unwrapChain(api.parseBench(d.source.replace('.end','R3 in out 20k\n.end'),'bridge','out')),null)
 const huge=api.parseBench(d.source.replace('4.7k','4700.123456789012'),'precision','out')
 const vv=u()
 x.importData(vv,huge.source,'precise.cir')
 action(vv,'confirm-file','compare:open')
 A.throws(()=>action(vv,'compare:copy'),/precise/)
})
test('Room temperature and light commands use the stated thresholds, unsupported requests stay editable',()=>{
 for(const msg of ['Turn on a fan when the room gets above 28 °C','A fan over 28C','Run a fan when temperature > 28 °C']){
    const d=x.plainIdea(msg).device
    A.equal(d.output,'fan');A.equal(d.lanes[0].trip,28);A.equal(d.lanes[0].id,'heat')
 }
 const door=x.plainIdea('Turn on a light when the door opens in the dark').device
 A.equal(door.output,'lamp');A.equal(door.logic,'all');A.deepEqual(door.lanes.map(l=>l.id),['door','light'])
 for(const msg of ['Run a heater over 28 C','A 230V lamp in the dark','A fan when humidity is over 75%','Blink a red LED when the door opens','Make a lamp turn off in the dark']){
   const v=u()
   v.idea=msg;action(v,'start','table:propose')
   A(v.ideaError,msg);A(!v.trial);A.equal(v.idea,msg)
 }
})
test('Loaded comparison matches the 12 retained ngspice networks and 36 baseline, larger and parallel traces',()=>{
 const name=path.resolve(__dirname,'../../revf/receiver/sequence/inputs.json.gz')
 const archive=JSON.parse(zlib.gunzipSync(fs.readFileSync(name)))
 A.equal(Object.keys(archive).length,12)
 for(const row of Object.values(archive)){
   for(const state of ['restored','large','parallel']){
      const data=row[state],raw=data.raw,design=api.parseBench(data.source,'Retained record',data.out)
      const values=new Map(raw.bodies.map(t=>[t.ref,t.value]))
      for(const p of design.parts){
         A(values.has(p.ref))
         p.value=values.get(p.ref)
      }
      const factor=state==='restored'?1:3.3
      const m=x.studyModel({d:design,load:raw.load},'C1',design.out,values.get('C1')*factor)
      const observed=raw.capture.samples
      A.equal(observed.step.length,60);A.equal(observed.db.length,7)
      maxStep=Math.max(maxStep,...m.after.step.map((v,i)=>Math.abs(v-observed.step[i])))
      maxDb=Math.max(maxDb,...m.after.gain.map((v,i)=>Math.abs(v-observed.db[i])))
      maxPhase=Math.max(maxPhase,...m.after.phase.map((v,i)=>Math.abs(v-observed.phase[i])))
      maxDC=Math.max(maxDC,Math.abs(m.after.dc-observed.dc[0]))
      references++
   }
 }
 A.equal(references,36)
 if(process.argv.includes('--errors'))console.error(JSON.stringify({maxStep,maxDb,maxPhase,maxDC}))
 A(maxStep<.0001&&maxDb<.00001&&maxPhase<.0001&&maxDC<.000001,JSON.stringify({maxStep,maxDb,maxPhase,maxDC}))
})
console.log(JSON.stringify({tests:cases,rendered,references,stepSamples:60*references,tones:7*references,
 within:{stepVolts:.0001,db:.00001,phaseDegrees:.0001,dcVolts:.000001},physical:false}))
