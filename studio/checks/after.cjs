'use strict'
const A=require('node:assert/strict'),api=require('../api.cjs'),x=api.DockBG
const u=x.fresh(api.start()),act=(...ids)=>ids.reduce((_,key)=>x.action(u,key),null)
x.launchStation(u,'passive')
const q=x.currentLab(u),w=q.core.w,original=JSON.stringify(w)
act('fx:open','fx:list')
const v=x.fxSession(u)
const marked='ac,out,100,-6,-58\npart,R1,10k'
const after='part,R1,10k\ndc,out,1\nac,out,100,-1.445,-32.14'
v.notes=marked
act('fx:read')
A.equal(v.answer.status,'isolated')
const check=(value,status)=>{
 const t=x.followCompare(v,value)
 A.equal(t.verdict,status)
 A(!t.repairEvidence&&!t.hardwarePermit)
 return t
}
const complete=check(after,'compatible')
A.equal(complete.checks.length,3)
A.deepEqual(complete.checks.map(t=>t.key),['ac,out,100','part,R1','dc,out'])
A(complete.checks.every(t=>t.status==='within'))
A.equal(complete.checks[0].after.hz,100)
A.equal(complete.checks[1].after.part,'R1')
check('dc,out,1','partial')
check('part,R1,10k\ndc,out,1\nac,out,200,-4.12,-51.49','partial')
check('ac,out,100,-1.445,-32.14\ndc,out,1','partial')
check(marked+'\ndc,out,1','outside')
check(after+'\npart,C1,220n','outside')
for(const txt of [' ',after+'\ndc,out,1','ac,in,100,0,3','dc,out,NaN','volts,out,100,1e500,0']){
 A.throws(()=>x.followCompare(v,txt))
}
act('fx:after')
A.match(x.render(u),/Readings after the change/)
v.follow.text='dc,out,1';act('fx:check')
A.equal(v.follow.result.verdict,'partial')
act('fx:revise');v.follow.text='bad';act('fx:check')
A(v.follow.error&&!v.follow.result)
v.follow.text=after;act('fx:check')
A.equal(v.follow.result.verdict,'compatible')
A.match(x.render(u),/Back inside the modeled limits/)
A.equal(JSON.stringify(w),original)
A.equal(v.notes,marked)
const data=JSON.parse(act('fx:export').file.body)
A.equal(data.input.follow,after)
A(!data.hardwarePermit&&!data.repairEvidence)
data.comparison.verdict='outside'
const again=x.fresh(api.start())
x.importData(again,JSON.stringify(data),'notes.json');x.action(again,'confirm-file')
A.equal(x.fxSession(again).follow.result.verdict,'compatible')
A(!x.assessedLab(x.currentLab(again)).facts.current)
act('fx:prior','fx:after')
A.equal(v.follow.text,after)
act('fx:prior','fx:edit','fx:list')
v.notes=after;act('fx:read')
A(!v.followDraft)
check(after,'unclear')
act('close','lab:tab:Assemble','lab:place')
A.equal(x.fxSession(u),null);A.throws(()=>act('fx:check'))
for(const route of ['ad2','multistage']){
 const t=x.fresh(api.start());x.launchStation(t,route)
 x.action(t,route==='ad2'?'fx:open':'fx:demo')
 A.throws(()=>x.action(t,'fx:after'))
}

// Start with two observations. Fill a new checklist from an independent
// pair of raw sine columns. An old, clipped or differently timed file must
// not silently satisfy a new requirement.
const pair=(hz,gain,phase,noise=0)=>{
 const lines=['time_s,ch1_v,ch2_v']
 for(let i=0;i<321;i++){
    const t=(i-5)/4000,s=2*Math.PI*hz*t+.12
    lines.push([t,.6*Math.cos(s)+.17+noise*Math.sin(87*i),.6*gain*Math.cos(s+phase*Math.PI/180)-.02].join(','))
 }
 return lines.join('\n')
}
const fresh=x.fresh(api.start()),tap=(...ids)=>ids.reduce((_,s)=>x.action(fresh,s),null)
x.launchStation(fresh,'passive')
tap('fx:open','fx:list')
const edit=x.fxSession(fresh)
edit.notes=marked
tap('fx:read','fx:after')
const t=edit.follow
A.equal(t.sheet.length,3)
A.match(x.render(fresh),/out at 100 Hz/)
A.match(x.render(fresh),/R1 value/)
A(!t.sheet.some(f=>f.level||f.phase))
const enter=(i,key,value)=>{t.sheet[i][key]=value;t.dirty=true}
enter(2,'level','1')
tap('fx:pair:0')
A(!/tone:demo|tone:match|fx:node|tnHz/.test(x.render(fresh)))
A.throws(()=>tap('tone:demo'))
for(const data of [pair(200,.84,-32),pair(100.02,.84,-32),pair(100,.84,-32,.15),pair(100,.84,-32).replace('ch2_v','ch2_mv')]){
 edit.tone.text=data;tap('tone:fit')
 A(!edit.tone.answer&&edit.tone.error)
 A.throws(()=>tap('tone:use'))
 A(!t.sheet[0].level&&!t.sheet[0].phase)
}
edit.tone.text=pair(100,10**(-1.445/20),-32.14)
tap('tone:fit')
A(edit.tone.answer)
const before=edit.tone.answer
A.match(x.render(fresh),/aria-label="Inspect plotted samples"/)
A.match(x.render(fresh),/Different input level/)
A.match(x.render(fresh),/Scale to 1 V and use/)
const preview=before.plot
A.equal(preview[0][3],0)
A(preview.at(-1)[3]>=.025)
for(const [fraction,first,second,time] of preview){
 const angle=2*Math.PI*100*(time-5/4000)+.12
 A(Math.abs(first-Math.cos(angle))<1e-9&&Math.abs(second-Math.cos(angle-32.14*Math.PI/180))<1e-9)
 A(Math.abs(fraction-time/preview.at(-1)[3])<1e-13)
}
tap('tone:scale','tone:use')
A(edit.follow===t&&!edit.tone)
A(Math.abs(Number(t.sheet[0].level)+1.445)<.05&&Math.abs(Number(t.sheet[0].phase)+32.14)<.5)
A.equal(t.sheet[2].level,'1')
A.equal(edit.notes,marked)
tap('fx:pair:0');A(!edit.tone&&t.error)
enter(1,'level','10kΩ')
tap('fx:check')
A.equal(t.result.verdict,'compatible')
A.match(x.render(fresh),/Nominal prediction/)
const saved=JSON.parse(tap('fx:export').file.body)
A(!saved.repairEvidence&&!saved.hardwarePermit&&!JSON.stringify(saved).includes('ch1_v'))
A.equal(saved.input.notes,marked)
const reopened=x.fresh(api.start())
x.importData(reopened,JSON.stringify(saved),'check.json')
x.action(reopened,'confirm-file')
A.equal(x.fxSession(reopened).follow.result.verdict,'compatible')
tap('fx:revise')
enter(0,'phase','')
tap('fx:bulk')
A(t.sheet&&t.error&&!t.result)
enter(0,'phase','−32.14')
enter(1,'level','20k,\ndc,out,1')
tap('fx:check');A(!t.result&&t.error)
enter(1,'level','10k');tap('fx:bulk')
A(!t.sheet&&!t.error)
const csv=t.text
t.text+=' \npart,R1,30k';tap('fx:grid')
A(!t.sheet&&t.error)
t.text=csv+'\nvolts,out,375.125,0.45,-67.04'
tap('fx:grid')
A(!t.error&&t.sheet.length===4)
A.equal(t.sheet[3].prefix[0],'volts')
A.equal(t.sheet[3].phase,'-67.04')
enter(1,'level','10k');tap('fx:check')
A(t.text.includes('volts,out,375.125,0.45,-67.04'))
tap('fx:revise')
enter(0,'level','');enter(0,'phase','')
tap('fx:pair:0','tone:back')
A(!edit.tone&&t.sheet.length===4)
tap('fx:pair:0')
edit.tone.text=pair(100,.84,-32)
tap('tone:fit','close','lab:tab:Assemble','lab:place')
A.equal(x.fxSession(fresh),null)
A.throws(()=>tap('tone:use'))

// A previously unsuitable measurement cannot be hidden by omitting it.
const high=api.parseBench('V4 drive 0 1\nR7 drive top 1meg\nR6 drive out 1k\nR3 out 0 1k\nC8 top 0 100p\n.end','high.cir','out')
const bad=x.fxParse(high,'dc,top,.2')
const held=x.followCompare({...bad,answer:x.fxAnalyze(bad.bank,bad.rows)},'dc,out,.5\nac,out,100,-6,0')
A.equal(held.verdict,'loading')
A.equal(held.checks[0].reason,'impedance')
A.equal(held.checks[0].status,'unsuitable')
const noDrive=api.parseBench('V4 drive 0 1\nR7 drive out 1meg\nC8 out 0 100p\n.end','weak.cir','out')
const weak=x.fxParse(noDrive,'part,R7,5meg')
const noTone=x.followCompare({...weak,answer:x.fxAnalyze(weak.bank,weak.rows)},'part,R7,1meg\ndc,out,1')
A.equal(noTone.verdict,'loading')
A(noTone.noTone)
// Solve each pair of impedances directly, independently of both app
// solvers. The reader sees only a planned netlist and sample columns.
const inputs=[
 // drive V, stage V/V, Hz, series impedance, shunt, output name
 [.73,1,67.245,['R',8120],['C',220e-9],'ear'],
 [1.42,1,420.5,['C',22e-9],['R',15000],'sense'],
 [.83,1,2651.75,['L',.012],['R',200],'coil'],
 [.46,-1.65,983.75,['R',1600],['C',100e-9],'quad'],
 [1.75,.66,182.25,['C',220e-9],['R',3900],'stage'],
 [.37,2.2,5112.4,['L',.0033],['R',100],'link']
]
const mul=([a,b],[c,d])=>[a*c-b*d,b*c+a*d]
const add=([a,b],[c,d])=>[a+c,b+d]
const inv=([a,b])=>[a/(a*a+b*b),-b/(a*a+b*b)]
const value=([type,n],w)=>type==='L'?[0,n*w]:type==='C'?[0,-1/(w*n)]:[n,0]
const strip=w=>{
 const y=[1e-9,w*8e-12],transfer=inv(add([1,0],mul([4700,0],y)))
 return {transfer,load:add([0,w*1.8e-12],mul(y,transfer))}
}
let recovered=0,wrongRejected=0,maxVolts=0,maxPhase=0
for(const [source,g,hz,series,shunt,node] of inputs){
 const head=g===1?'drive':'buf'
 const deck=['* independent recheck','V7 drive 0 '+source,...(head==='buf'?['E26 buf 0 drive 0 '+g]:[]),
   series[0]+'32 '+head+' '+node+' '+series[1],shunt[0]+'93 '+node+' 0 '+shunt[1],'.end'].join('\n')
 const w=2*Math.PI*hz,{transfer,load}=strip(w)
 const response=factor=>{
   const lead=value([series[0],series[1]*factor],w)
   const ratio=mul([g,0],inv(add([1,0],mul(lead,add(inv(value(shunt,w)),load)))))
   const v=mul([source,0],mul(transfer,ratio))
   const ref=mul([source,0],transfer)
   const raw=['Time (s),Channel 1 (V),Channel 2 (V)']
   for(let i=0;i<384;i++){
     const time=(i-38)/(hz*37.125),a=w*time+.3
     const read=([a1,b1])=>a1*Math.cos(a)-b1*Math.sin(a)
     raw.push([time,read(ref)+.023,read(v)-.051].join(','))
   }
   return {text:raw.join('\n'),volts:Math.hypot(...v),phase:Math.atan2(v[1],v[0])*180/Math.PI}
 }
 const dc=series[0]==='C'?0:g*source/(1+(series[0]==='R'?series[1]:0)*
    ((shunt[0]==='R'?1/shunt[1]:0)+strip(0).load[0]))*strip(0).transfer[0]
 const correct=response(1),changed=response(4)
 const state=x.fresh(api.start()),step=(...args)=>args.reduce((_,id)=>x.action(state,id),null)
 x.importData(state,deck,'stage.cir');step('confirm-file','fx:open','tone:open')
 const view=x.fxSession(state)
 view.tone.text=changed.text;view.tone.hz=String(hz)
 step('tone:fit','tone:use')
 A.equal(view.rows.length,1)
 A(!view.answer.groups.some(q=>!q.ref),node+' is not distinguishable from normal')
 A(view.answer.groups.some(q=>q.ref===series[0]+'32'))
 for(const [rec,expected] of [[changed,'outside'],[correct,'compatible']]){
   step('fx:after')
   const follow=view.follow
   if(follow.result)step('fx:revise')
   follow.sheet[0].level=follow.sheet[0].phase=''
   step('fx:pair:0')
   view.tone.text=rec.text
   step('tone:fit')
   A(view.tone.answer,node+' '+view.tone.error)
   A.match(x.render(state),/Use as a buffered pair/)
   A(Math.abs(x.toneRatio(view.tone.answer).inputPeak-source)<1e-9)
   step('tone:use')
   follow.sheet[1].level=String(dc);follow.dirty=true
   step('fx:check')
   A.equal(follow.result?.verdict,expected,node+' '+JSON.stringify(follow.result?.checks))
   const r=follow.result.checks[0].after
   maxVolts=Math.max(maxVolts,Math.abs(r.volts-rec.volts))
   maxPhase=Math.max(maxPhase,Math.abs((r.deg-rec.phase+540)%360-180))
   if(expected==='compatible')recovered++
   else wrongRejected++
   step('fx:prior')
 }
}
A.equal(recovered,6);A.equal(wrongRejected,6)
A(maxVolts<1e-8&&maxPhase<1e-6)
const nonUnit={recovered,wrongRejected,maxVolts:+maxVolts.toPrecision(3),maxDegrees:+maxPhase.toPrecision(3)}
// The teaching example uses the regular comparison engine. The labels
// cannot turn a missing or incorrect check into a successful result.
const demo=x.fresh(api.start()),practice=(...ids)=>ids.reduce((_,id)=>x.action(demo,id),null)
practice('fx:recheck')
const exercise=x.fxSession(demo),prior=exercise.notes
const trials=[]
for(const [step,expected] of [['dc','partial'],['wrong','outside'],['right','compatible']]){
 practice('fx:trial:'+step)
 const v=exercise.follow
 A.equal(v.result.verdict,expected)
 A.equal(x.followCompare(exercise,v.text).verdict,expected)
 A.equal(v.result.checks[1].before.volts,v.result.checks[1].after.volts)
 A.equal(exercise.notes,prior)
 const shown=x.render(demo)
 A.match(shown,/Simulated repair/)
 A(!/NaN|undefined|Infinity/.test(shown))
 A.throws(()=>practice('fx:revise'))
 const report=JSON.parse(practice('fx:export').file.body)
 A(report.input.example&&!report.hardwarePermit&&!report.repairEvidence)
 report.comparison.verdict='edited'
 const opened=x.fresh(api.start())
 x.importData(opened,JSON.stringify(report),'example.json')
 x.action(opened,'confirm-file')
 const note=x.fxSession(opened)
 A.equal(note.follow.result.verdict,expected)
 A(note.generated&&!note.workshop)
 A.throws(()=>x.action(opened,'fx:trial:right'))
 const reading=v.result.checks[0]
 const amplitude=reading.after&&+reading.after.volts.toPrecision(5)
 trials.push({step,verdict:expected,before:+reading.before.volts.toPrecision(5),after:amplitude,dc:+v.result.checks[1].after.volts.toPrecision(6)})
}
A(trials[0].before<.16&&trials[1].after>.58&&trials[1].after<.59&&trials[2].after>.84&&trials[2].after<.85)
practice('fx:prior','fx:edit','fx:list')
exercise.notes='ac,out,100,-6,-58\nac,out,440,-16,-78'
practice('fx:read','fx:after','fx:bulk')
A(!exercise.workshop)
exercise.follow.text='ac,out,440,-9,-70\nac,out,100,-1.445,-32.14\ndc,out,1'
practice('fx:check')
A.match(x.render(demo),/out at 100 Hz/)
practice('fx:curve:next')
A.match(x.render(demo),/fr-title"><b>out at 440 Hz/)
A.throws(()=>practice('fx:curve:next'))
practice('fx:curve:prev')
A.match(x.render(demo),/fr-title"><b>out at 100 Hz/)
A.throws(()=>practice('fx:trial:right'))
console.log(JSON.stringify({trials,nonUnit,checks:8,invalid:5,repeatFiles:5,repeatRefused:4,grid:true,joint:true,edited:true,acknowledgedHardware:false,physical:false}))
