'use strict'
// Conditional inference only. No device, hidden label or repair acceptance
// is available to the search. Use a separate real block solver as an oracle.
const A=require('node:assert/strict'),api=require('../api.cjs'),x=api.DockBG
const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../../docs/index.html'),'utf8')
const {loadedModel,ac,mna}=new Function(source.split('<script>')[1].split('</script>')[0].replace(/\nmountD\(\)\s*$/,'')+
  '\nreturn {loadedModel,ac,mna}')()
const act=(u,...ops)=>ops.reduce((_,s)=>x.action(u,s),null)
const fresh=id=>{const u=x.fresh(api.start());x.launchStation(u,id);return u}
const session=u=>{const v=x.fxSession(u);A(v);return v}
const render=u=>{
 const html=x.render(u)
 A(!/NaN|Infinity|\bundefined\b|<script/.test(html))
 return html
}
// A changed resistor in parallel with an ideal voltage source cannot
// disturb any node voltage. Replacing a different part does nothing.
// A passing output before and after cannot establish a repair.
let unobservable=0
for(const source of [
 'V1 i 0 1|R1 i out 10k|C1 out 0 100n|R2 i 0 330',
 'V7 drive 0 .7|R3 drive out 3k|C5 out 0 10n|C9 drive 0 47n'
]){
 const u=x.fresh(api.start())
 x.importData(u,source.replaceAll('|','\n')+'\n.end\n','unobservable.cir')
 act(u,'confirm-file','fx:open','fx:practice')
 const v=session(u)
 for(let k=0;v.example.index!==2&&k<3;k++)act(u,'fx:again')
 A.equal(v.example.index,2)
 const filter=v.bank.parts[0].ref
 const index=v.answer.groups.findIndex(g=>g.ref===filter)
 A(index>=0)
 act(u,'fx:try:'+index)
 const s=v.repair
 A.deepEqual(s.before,s.after)
 A(s.covered&&!s.pass&&!s.demonstrated&&!s.responseFailed)
 A(s.repeat.every(t=>t.inBand)&&Object.values(s.checks).every(t=>t.pass))
 A.match(render(u),/No failure to verify/)
 const saved=JSON.parse(act(u,'fx:export').file.body)
 A(!saved.repair.pass&&!saved.repairEvidence)
 unobservable++
}
let verified=0,negatives=0,intervals=0,screened=0,pruned=0
for(const n of [320,390,1280]){
 const u=fresh('passive'),q=x.currentLab(u)
 const before=JSON.stringify(q.core.w)
 u.narrow=n<=690;u.compact=n<1024
 act(u,'fx:demo')
 const original=x.currentLab(u),initial=JSON.stringify(original.core.w)
 const labels=['R1','C1','R2','C2']
 for(const [i,ref] of labels.entries()){
    const v=session(u)
    A.equal(v.rows.length,1);A(v.answer.groups.length>1)
    A.match(render(u),/Possible (amplitudes|voltages|[A-Z0-9]+ readings)/)
    if(i===0){
       A.deepEqual(v.answer.groups.map(g=>g.ref),['R1','C1','C2'])
       A.equal(v.answer.choice.node,'mid')
       A.equal(v.answer.choice.hz,1000)
       act(u,'fx:try:1')
       A(!v.repair.pass);A.match(render(u),/fault is still here/)
       act(u,'fx:skip')
       A.notEqual(v.answer.choice?.node,'mid');A(!v.repair)
       act(u,'fx:restore','fx:next')
       A.equal(v.answer.choice.part,'C1')
       act(u,'fx:undo');A.equal(v.rows.length,1)
       const file=act(u,'fx:export').file
       A(!file.body.includes('example')&&!file.body.includes('model":'))
       A.equal(JSON.parse(file.body).next.remainingBound,2)
    }
    for(let k=0;v.answer.choice&&k<6;k++)act(u,'fx:next')
    A.equal(v.answer.status,'isolated');A.equal(v.answer.groups[0].ref,ref)
    act(u,'fx:try:0')
    A(v.repair.pass);A(v.repair.repeat.every(t=>t.inBand))
    A.equal(v.repair.repeat.length,v.rows.length)
    for(const c of ['dc','step','db','phase'])A(v.repair.checks[c].pass)
    const report=JSON.parse(act(u,'fx:export').file.body)
    A(!report.hardwarePermit&&!report.repairEvidence&&report.repair.pass)
    A.match(render(u),/signal is back/)
    A.equal(JSON.stringify(original.core.w),initial)
    verified++
    act(u,'fx:again')
 }
 act(u,'fx:locate:0')
 A.equal(original.core.w.selected,'R1.1');A.equal(original.tab,'Assemble')
 act(u,'lab:place');A.equal(x.fxSession(u),null)
 A.throws(()=>act(u,'fx:export'))
 A.equal(JSON.stringify(q.core.w),before)
}
{
 const u=fresh('ad2'),w=x.currentLab(u).core.w,stored=JSON.stringify(w)
 act(u,'fx:open')
 const v=session(u)
 A(v.record&&v.split);A.equal(v.rows.length,8)
 A.deepEqual(v.answer.groups.map(g=>g.ref),['R1','C1'])
 A.match(render(u),/See a hidden path/)
 A.throws(()=>act(u,'fx:edit'))
 A.throws(()=>act(u,'fx:try:0'))
 A.equal(JSON.stringify(w),stored)
 const ref=w.report.samples.db[1];w.report.samples.db[1]=ref+1
 A.equal(x.fxSession(u),null);A.throws(()=>act(u,'fx:export'))
 w.report.samples.db[1]=ref
 act(u,'close','lab:edited')
 A.equal(x.fxSession(u),null);A.throws(()=>act(u,'fx:open'))
 A.throws(()=>act(fresh('case'),'fx:open'))
}
{
 const u=fresh('passive'),q=x.currentLab(u),d=q.core.w.d
 act(u,'fx:open')
 A.match(render(u),/What did you record/)
 const v=session(u)
 for(const data of ['', 'part,C1,NaN','part,C1,0','part,R1,Infinity','part,xx,2',
    'ac,out,0,0,0','ac,out,10,,-2','dc,out,','ac,out,440,0,361','dc,in,1',
    'dc,0,0','dc,out,1\ndc,out,0','ac,out,1,-1,2\nac,out,1.0,0,0',
    'ac,out,11000,0,0','part,R1,1k\npart,R1,100','dc,out,0,0','a'.repeat(4097),
    Array.from({length:9},(_,i)=>'ac,out,'+(i+11)+',0,0').join('\n')]){
    v.notes=data;act(u,'fx:read')
    A(v.error&&v.edit&&!v.answer);negatives++
 }
 const text='ac,out,100,-6,-58'
 v.notes=text;act(u,'fx:read')
 A.equal(v.answer.status,'ambiguous')
 act(u,'fx:edit');v.notes+='\npart,R1,10kΩ\npart,C1,100nF';act(u,'fx:read')
 A.equal(v.answer.status,'unexplained')
 A(v.answer.revisit.includes(0));A.match(render(u),/readings disagree/)
 act(u,'fx:undo')
 A.equal(v.answer.status,'isolated');A.equal(v.answer.groups[0].ref,'C1')
 act(u,'fx:edit','fx:cancel');A(!v.notes.includes('100n'))
 const pair=x.fxParse(d,'ac,out,220.5,-5,-40')
 A(pair.bank.tests.some(t=>t.hz===220.5))
 const high=api.parseBench('V4 drive 0 1\nR7 drive out 1meg\nC8 out 0 100p\n.end','high.cir','out')
 const bank=x.fxBank(high)
 A.equal(x.fxScreen(bank,bank.boxes[0],0),'impedance')
 A.throws(()=>x.fxBank(d,{...api.defaultLoad,rin:0}))
 A.throws(()=>x.fxBank({...d,parts:d.parts.concat(d.parts.find(p=>p.kind==='V'))}))
}
let seed=4053
const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32)
for(const name of ['active','passive','multistage','coil']){
 const b=x.fxBank(x.currentLab(fresh(name)).core.w.d,api.defaultLoad,[241.3,1017])
 for(const family of b.family){
    const sub=b.boxes.filter(q=>b.family[q.family]===family)
    for(let k=0;k<9;k++){
       const box=sub[Math.floor(sub.length*random())]
       const d=structuredClone(b.d)
       for(const p of d.parts){
          if(p.ref===family.ref)p.value=box.range[0]+random()*(box.range[1]-box.range[0])
          else if(p.tol)p.value*=1+(random()*2-1)*p.tol
       }
       const model=loadedModel(d,b.load),bare=mna(d.parts),rows=[]
       for(const [test,t] of b.tests.entries()){
          const [p,q]=ac(model.m,t.hz)[model.targets[t.node]]
          const [br,bi]=ac(bare,t.hz)[bare.names.indexOf(t.node)]
          const disk=x.fxGet(b,box,test)
          if(disk){
             A(Math.hypot(disk.at[0]-p,disk.at[1]-q)<=disk.radius+1e-10);intervals++
          }
          const screen=x.fxScreen(b,box,test)
          if(typeof screen==='object'){
             A(Math.hypot(br-p,bi-q)<=screen.volts+1e-9);screened++
          }
          const volts=t.hz?Math.hypot(p,q)*10**((random()-.5)*.05):p+.03*(random()-.5)
          rows.push({...t,test,volts,deg:Math.atan2(q,p)*180/Math.PI+(random()-.5)*9})
       }
       const {groups,joint}=x.fxAnalyze(b,rows)
       A(groups.some(g=>g.ref===family.ref&&g.boxes.includes(box)))
       pruned+=joint
    }
 }
}
A(intervals>=1000&&screened>=800&&pruned>0)
console.log(JSON.stringify({verified,negatives,intervals,screened,pruned,unobservable,physical:false,hardwarePermit:false}))
