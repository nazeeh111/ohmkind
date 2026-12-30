'use strict'
const A=require('node:assert/strict'),api=require('../api.cjs'),x=api.DockBG
const fresh=id=>{const u=x.fresh(api.start());x.launchStation(u,id);return u}
const act=(u,...ops)=>ops.reduce((_,s)=>x.action(u,s),null)
const session=u=>x.fxSession(u)
const render=u=>{
 const html=x.render(u)
 A(!/NaN|Infinity|\bundefined\b|<script/.test(html))
 return html
}
let cases=0,plateaus=0,maxDifference=0,intervals=0
for(const id of ['passive','coil','active','multistage']){
 const u=fresh(id),d=x.currentLab(u).core.w.d,b=x.fxBank(d)
 for(const p of b.parts.filter(t=>t.kind!=='E'))for(const k of [.38,1.9]){
    const alt=x.fxAlias(b,{kind:p.kind,value:k*p.value,nominal:p.value,ref:p.ref,rest:{}})
    A(alt&&alt.peak<1e-9)
    A.equal(alt.count,b.tests.length)
    if(alt.dcReduction)plateaus++
    const total=(p.kind==='C')!==alt.parallel?1/(1/p.value+1/alt.extra):p.value+alt.extra
    A(Math.abs(total/alt.value-1)<1e-10)
    maxDifference=Math.max(maxDifference,alt.peak);cases++
 }
 for(let i=0;i<b.boxes.length;i+=3)for(const [test] of b.tests.entries()){
    const box=b.boxes[i]
    const points=x.fxReferenceRows(b,box,test)
    const packed=x.fxRows(b,box,test)
    for(const [field,den] of [['y','t'],['n','b'],['a','t'],['z0','b']]){
       A.deepEqual(x.fxBand(packed,field,den),x.fxReferenceBand(points,field,den));intervals++
    }
 }
}
A.equal(plateaus,5)
{
 const u=fresh('passive'),q=x.currentLab(u)
 const old=JSON.stringify(q.core.w)
 act(u,'fx:demo')
 for(let i=0;i<4;i++){
    const v=session(u)
    for(let j=0;j<6&&v.answer.choice;j++)act(u,'fx:next')
    A.equal(v.answer.status,'isolated')
    const start=JSON.stringify(v.rows)
    act(u,'fx:challenge:0')
    A.match(render(u),/Two circuits, the same signal/)
    const proof=v.theory.fit
    A(proof.relative<=1&&proof.peak<1e-9)
    A.equal(proof.ref,v.answer.groups[0].ref)
    A(Math.abs(proof.value/v.example.model.parts.find(p=>proof.ref===p.ref).value-1)<.00001)
    act(u,'fx:swap')
    A.match(render(u),/Only one signal changes/)
    const file=JSON.parse(act(u,'fx:export').file.body)
    A(!file.hardwarePermit&&!file.repairEvidence)
    A(file.alternative.after&&file.alternative.parts.length===5)
    A(file.alternative.fit.strongest.gap>1e-6)
    act(u,'fx:back')
    A(!v.theory&&!v.repair)
    A.equal(JSON.stringify(v.rows),start)
    act(u,'fx:again')
 }
 A.equal(JSON.stringify(q.core.w),old)
}
{
 const u=fresh('passive')
 act(u,'fx:open')
 const v=session(u)
 A.match(render(u),/Try a mystery here/)
 const original=JSON.stringify(v.board)
 act(u,'fx:practice')
 A(v.example&&v.rows.length===1)
 act(u,'fx:notes')
 A(!v.example&&v.edit&&!v.rows.length)
 v.form.level='-6';v.form.phase='-58'
 act(u,'fx:add')
 A.equal(v.answer.status,'ambiguous')
 act(u,'fx:edit')
 x.change(u,'fx:mode','part')
 x.change(u,'fx:id','R1')
 v.form.level='10k';act(u,'fx:add')
 A.equal(v.answer.status,'isolated')
 act(u,'fx:challenge:0')
 const p=v.theory.fit
 A(p.extra>150e-9&&p.extra<180e-9&&p.parallel&&p.direct==='missing')
 act(u,'fx:back','fx:edit')
 x.change(u,'fx:mode','part')
 x.change(u,'fx:id','C1')
 v.form.level='270nF';act(u,'fx:add','fx:challenge:0')
 A.equal(v.theory.fit.direct,'different')
 A.match(render(u),/rules out B/)
 A.equal(JSON.stringify(v.board),original)
 const a=x.fxParse(v.bank.d,'volts,out,500,0.3,-72')
 A.equal(a.rows[0].volts,.3)
 A.throws(()=>x.fxParse(v.bank.d,'volts,out,500,0,-72'))
 A.throws(()=>x.fxParse(v.bank.d,'volts,out,500,0.3,-72\nac,out,500,0,-72'))
}
console.log(JSON.stringify({cases,plateaus,intervals,maximumV:+maxDifference.toPrecision(3),physical:false}))
