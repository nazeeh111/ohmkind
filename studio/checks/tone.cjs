'use strict'
// Synthetic transfer tests. Targets before running on the generated
// traces: <0.05 dB and <0.5 degree, with no accepted malformed records.
// The input sine and output cosine use independent phase conventions.
const A=require('node:assert/strict'),api=require('../api.cjs'),x=api.DockBG
const limits={gainDb:.05,phaseDeg:.5}
function pair({hz=234.56,samples=413,rate=33.83,ratio=.7,phase=-55,noise=.00006,offset=0,damage=null}={}){
 const values=['# Paired synthetic data','Time (s),Channel 1 (V),Channel 2 (V)']
 for(let i=0;i<samples;i++){
    const t=(i-23+.004*Math.cos(i*.19))/(rate*hz),u=2*Math.PI*hz*t+.37
    const a=.8*Math.sin(u)+.03+noise*Math.cos(i*13)
    const b=.8*ratio*Math.cos(u+(phase-90)*Math.PI/180)-.05+noise*Math.sin(i*27)
    values.push((damage?damage(t,a,b,i):[t+offset,a,b]).join(','))
 }
 return values.join('\r\n')
}
let cases=0,refused=0,peakDb=0,peakDeg=0
for(const hz of [1,7.23,100,350.21,1234.6,10000])for(const phase of [-179,-93,-32,0,17.6,179])for(const ratio of [.07,.5,1,2.2]){
 const text=pair({hz,phase,ratio,rate:28.341,offset:3})
 for(const hint of ['',hz]){
    const p=x.toneRead(text,hint)
    A(Math.abs(p.hz/hz-1)<.00015)
    const db=Math.abs(p.db-20*Math.log10(ratio)),deg=Math.abs((p.phase-phase+540)%360-180)
    A(db<limits.gainDb&&deg<limits.phaseDeg)
    peakDb=Math.max(db,peakDb);peakDeg=Math.max(deg,peakDeg)
    cases++
 }
}
const base=pair()
A.equal(x.toneRead(base.replaceAll(',','\t')).count,413)
A.equal(x.toneRead(base.replace('Time (s),Channel 1 (V),Channel 2 (V)','time_s,ch1_v,ch2_v')).count,413)
for(const [input,hint] of [
 ['',0],[base,1e6],[base,700],[base,'NaN'],[base,-2],[base,0],
 [base.replace('Channel 1','Channel 2')],[base.replace('Time (s)','Time (ms)')],
 [base.replace('Channel 2 (V)','Channel 2 (mV)')],[base.replace('Time (s),','')],
 [' '.repeat(1800001)],[base+'\n0,0,0'],[base+'\n50,1e900,0'],[base+'\n3,4,1,2'],
 [base+'\n"end",1,0'],[base+'\nTime (s),Channel 1 (V),Channel 2 (V)'],
 [pair({samples:41})],[pair({samples:16385})],[pair({rate:6})],[pair({samples:62,rate:31})],
 [pair({ratio:.00001})],[pair({noise:.2})],[pair({hz:15300})],[pair({hz:.77})],
 [pair({damage:(t,a,b,i)=>[t+(i>=50?.02:0),a,b]})],
 [pair({damage:(t,a,b)=>[t,0,b]})],[pair({damage:(t,a,b)=>[t,a,Math.min(.28,b)]})],
 [pair({damage:(t,a,b,i)=>[t,a,b+(i===119?.19:0)]})],
 [pair({damage:(t,a,b,i)=>[t,a,b*(i>200?1.035:1)]})],
 [pair({damage:(t,a,b,i)=>[t,a,b+.075*Math.sin(350*t)]})]
]){
 A.throws(()=>x.toneRead(input,hint),'Refuse input '+refused);refused++
}
// The text and file paths share the same UTF-8 byte limit. Do not
// count UTF-16 code units as bytes for a pasted recording.
const decorated='#'+'é'.repeat(900000)+'\n'+x.toneSample()
A(decorated.length<1800000&&Buffer.byteLength(decorated)>1800000)
A.throws(()=>x.toneRead(decorated),/1.8 MB/)
const boundary='#'+' '.repeat(1800000-2-Buffer.byteLength(x.toneSample()))+'\n'+x.toneSample()
A.equal(Buffer.byteLength(boundary),1800000)
A.equal(x.toneRead(boundary).hz,100)
const sample=x.toneRead(x.toneSample())
A.equal(sample.hz,100)
A(Math.abs(sample.phase+58)<.0001)
A(Math.abs(sample.db+6.0206)<.0001)
const scale=x.toneRatio(sample)
A(scale.phase<sample.phase&&scale.db<sample.db)
const u=x.fresh(api.start()),op=(...names)=>names.reduce((_,s)=>x.action(u,s),null)
x.launchStation(u,'passive')
const q=x.currentLab(u),original=JSON.stringify(q.core.w)
op('fx:open','tone:open','tone:demo')
const v=x.fxSession(u)
A(v.tone.answer)
A.match(x.render(u),/0\.5× the input/)
const saved=JSON.parse(op('tone:save').file.body)
A(saved.example&&!saved.hardwarePermit&&!saved.repairEvidence&&!saved.plot)
A.throws(()=>op('tone:use'))
op('tone:exercise')
A.notEqual(q,x.currentLab(u))
A.equal(x.fxSession(u).answer.status,'ambiguous')
A.equal(JSON.stringify(q.core.w),original)
op('close','lab:resume:passive','fx:open','tone:back','tone:open')
v.tone.text=base
op('tone:fit')
A(!JSON.parse(op('tone:save').file.body).example)
op('tone:use')
A.equal(v.rows.length,1)
A.equal(v.rows[0].node,'out')
A(!v.tone&&!v.edit)
const old=JSON.stringify(v.rows)
op('fx:edit','tone:open')
v.tone.text=base
op('tone:fit','tone:use')
A.match(v.tone.error,/earlier reading/)
A.equal(old,JSON.stringify(v.rows))
A.equal(JSON.stringify(q.core.w),original)
const fallback=x.toneRead(pair({damage:(t,a,b)=>[t,.004*a,b]}))
A(fallback.input.peak<.005&&fallback.output.peak>.01)
const ladder=api.parseBench('V09 tap 0 1\nR17 tap link 3300\nC47 link 0 220n\nR42 link ear 6800\nC09 ear 0 82n\n.end','ladder.cir','ear')
const b=x.fxBank(ladder)
const fits=[10,3000,300,49.32,137,30].map(hz=>x.portExample(b,hz))
const reverse=t=>({...t,db:-t.db,phase:-t.phase,input:t.output,output:t.input})
for(const reference of [1,2]){
   const rows=reference===2?fits:fits.map(reverse)
   const first=x.portStudy(b,rows.slice(0,1)),r=x.portStudy(b,rows)
   A.equal(first.status,'ambiguous')
   A.equal(first.next.hz,3000)
   A.equal(r.status,'conditional')
   A.deepEqual(r.possibilities,[{node:'ear',reference,reverse:reference===2}])
   A(!r.next&&!r.hardwarePermit&&!r.repairEvidence&&!r.physical)
   A.deepEqual(x.portRivals(b,rows,r),[])
   for(const f of rows.slice(0,3)){
      const disk=x.portShape(b,'ear',f.hz,reference===2)
      const phase=f.phase*Math.PI/180,v=10**(f.db/20)
      A(Math.hypot(disk.at[0]-v*Math.cos(phase),disk.at[1]-v*Math.sin(phase))<=disk.radius)
   }
}
A.throws(()=>x.portStudy(b,[]))
A.throws(()=>x.portStudy(b,[fits[0],fits[0]]),/another frequency/)
A.throws(()=>x.portStudy(b,[...fits,fits[0]]))
A.equal(x.portStudy(b,[{...fits[0],phase:143,db:19}]).status,'unexplained')
const hi=x.fxBank(api.parseBench('V1 in 0 1\nR9 in out 1meg\nC8 out 0 470p\n.end','high.cir','out'))
const abstain=x.portStudy(hi,[fits[0]])
A.equal(abstain.status,'limited')
A(!abstain.next&&abstain.unknown.length===1)
const equal=x.fxBank(api.parseBench('V1 in 0 1\nR1 in a 10k\nC1 a 0 100n\nR2 in b 10k\nC2 b 0 100n\n.end','equal.cir','a'))
const equiv=x.portStudy(equal,[300,1000].map(h=>x.portExample(equal,h)))
A(equiv.status==='ambiguous'&&!equiv.next&&equiv.possibilities.length===2)
// Drop through the same reader, carry a fit into an imported circuit,
// reject a duplicate without touching the earlier points and undo a trial.
{
 const fs=require('node:fs'),path=require('node:path')
 const file=n=>fs.readFileSync(path.join(__dirname,'../examples/recheck',n),'utf8')
 const desk=x.fresh(api.start()),press=(...a)=>a.reduce((_,id)=>x.action(desk,id),null)
 press('tone:desk')
 const initial=x.fxSession(desk)
 initial.tone.text=file('probes-10.csv')
 press('tone:fit','tone:match')
 desk.outNode='ear'
 x.importData(desk,file('ladder.cir'),'ladder.cir')
 press('confirm-file')
 const z=x.fxSession(desk),rev=z.board.rev
 A(z!==initial&&z.tone.answer&&!z.tone.desk)
 press('tone:locate','tone:another')
 z.tone.text=file('probes-10.csv')
 press('tone:fit','tone:append')
 A.match(z.tone.error,/another frequency/)
 press('tone:back')
 A.equal(z.tone.locator.captures.length,1)
 press('tone:another')
 z.tone.text=file('probes-3000.csv')
 press('tone:fit','tone:append','tone:reviewPoint','tone:applyPoint')
 const used=x.fxSession(desk)
 A.equal(used.rows.length,2)
 A.equal(used.assumed.point.reference,2)
 A(used.rows.every(p=>p.node==='ear'))
 A.equal(z.rows.length,0)
 const saved=JSON.parse(press('fx:export').file.body)
 A(!saved.input.example&&!saved.hardwarePermit&&saved.input.notes.startsWith('ac,ear,10,'))
 A.equal(saved.probeAssumption.comparison.status,'conditional')
 press('fx:unassign')
 A.equal(x.fxSession(desk),z)
 press('tone:cancelPoint','tone:sampleAt:0','tone:undoPoint','tone:returnFit')
 A.equal(z.tone.text,file('probes-10.csv'))
 A.equal(z.tone.answer.hz,10)
 A.equal(z.board.rev,rev)
 A(!z.board.report)
 press('tone:locate')
 z.board.rev++
 A.equal(x.fxSession(desk),null)
 A.throws(()=>press('tone:reviewPoint'))
}
console.log(JSON.stringify({cases,refused,byteLimit:true,limits,maxGainDb:+peakDb.toPrecision(3),maxPhaseDeg:+peakDeg.toPrecision(3),physical:false}))
