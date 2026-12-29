'use strict'
// No survey attachment, lamps, power, camera or AD2 on an ordinary board.
// All observations in this check are simulated and tied to this revision.
const A=require('node:assert/strict'),a=require('../api.cjs'),x=a.DockBG
const fresh=(name='passive')=>{const u=x.fresh(a.start());x.launchStation(u,name);return u}
const act=(u,...ops)=>ops.reduce((unused,k)=>x.action(u,k),null)
const info=u=>x.assessedLab(x.currentLab(u))
const col=h=>Number(h.slice(1))
const render=u=>{
 const content=x.render(u)
 const bad=content.match(/NaN|Infinity|\bundefined\b/)
 A(!bad,bad?.[0]);return content
}
let copied=0,saved=0,refused=0,mechanical=0
for(const id of ['passive','active','multistage','coil']){
 const u=fresh(id)
 act(u,'lab:tab:Assemble','lab:place')
 const {q:first,w:original}=info(u)
 const old=JSON.stringify(original)
 act(u,'arrange:open','lab:surface')
 A(!u.modal&&!u.arrange)
 const {q:sibling,w}=info(u)
 A.notEqual(sibling,first)
 A.equal(w.surface,'mini');A.equal(sibling.tab,'Assemble')
 A(sibling.scene)
 A.equal(w.d.normalized,original.d.normalized)
 A(!Object.keys(w.placed).length&&!w.report&&!w.evidence)
 A.equal(JSON.stringify(original),old)
 A.match(render(u),/170-point mini breadboard/)
 A(!x.lampState(u).eligible)
 A.throws(()=>act(u,'lab:attach'))
 A(!u.lab.attachment)
 for(const name of ['Inspect','Signals','History','Tester','Plan','Assemble']){
   act(u,'lab:tab:'+name)
   A(!/data-do="lab:attach"|data-do="lights"/.test(render(u)))
 }
 act(u,'arrange:open','arrange:space:2')
 for(const o of u.arrange.options){
    A(a.provePlan(w.d,o.map))
    const gap=Math.min(...w.plan.pieces.filter(p=>p.kind==='R').map(p=>{
       const a=o.map[p.ref+'.1'],b=o.map[p.ref+'.2']
       return 2.54*Math.hypot(col(a)-col(b),a.charCodeAt(0)-b.charCodeAt(0))
    }))
    A.equal(o.metrics.resistor,+gap.toFixed(2))
    if(o.changed.length)A(gap>10.15999)
 }
 act(u,'close','lab:fill')
 const placed=structuredClone(w.placed)
 A(a.provePlan(w.d,placed))
 if(w.d.canSim&&!w.d.acPractice){
    act(u,'lab:inspect')
    A(info(u).facts.matched)
    A(!info(u).physical)
 }
 const body=act(u,'lab:save:project').file.body
 const reopened=x.fresh(a.start())
 x.importData(reopened,body,'mini.json');act(reopened,'confirm-file')
 const again=info(reopened)
 A.equal(again.w.surface,'mini')
 A.deepEqual(again.w.placed,placed)
 A.throws(()=>act(reopened,'lab:attach'))
 A(!x.lampState(reopened).eligible)
 saved++
 act(u,'lab:surface')
 A.equal(info(u).q,first)
 A.equal(JSON.stringify(info(u).w),old)
 act(u,'lab:surface')
 A.equal(info(u).q,sibling)
 A.deepEqual(info(u).w.placed,placed)
 A.equal(u.lab.states.size,2)
 copied++
}
{
 const u=fresh('mini'),q=info(u).q
 A.equal(q.core.w.surface,'mini')
 act(u,'lab:toggle','lab:place','lab:surface')
 A.equal(info(u).w.surface,'guide')
 A.equal(Object.keys(info(u).w.placed).length,0)
 act(u,'lab:launch:mini')
 A.equal(info(u).q,q);A.equal(Object.keys(q.core.w.placed).length,1)
}
for(const name of ['ad2','case','contact']){
 const u=fresh(name),before=JSON.stringify(info(u).w)
 A.throws(()=>act(u,'lab:surface'))
 A.equal(JSON.stringify(info(u).w),before)
 refused++
}
{
 const u=fresh('passive')
 u.lightState='linked';A.throws(()=>act(u,'lab:surface'));refused++
 u.lightState='';u.s.live=true;A.throws(()=>act(u,'lab:surface'));refused++
}
// The 10.16 mm resistor used to hide the return probe in the compact
// layout. Check its screen position against the socket list, independent
// of the distance function in the program.
let shown
{
 const u=fresh()
 act(u,'arrange:open','arrange:space:2')
 const n=u.arrange.options.findIndex(o=>o.kind==='short')
 const planned=u.arrange.options[n]
 A.equal(planned.map['R1.1'],'B5')
 A.equal(planned.map['R1.2'],'B7')
 A.equal(planned.map['C1.2'],'D6')
 A.deepEqual(planned.probes,['C5','A7','C6'])
 act(u,'arrange:choose:'+n,'arrange:focus:C1','arrange:apply','lab:place','arrange:open')
 A.equal(u.arrange.min,10.16)
 A(u.arrange.options.every(q=>q.map['C1.1']==='D7'))
 act(u,'close','lab:fill','lab:probes')
 const {s}=info(u)
 A.deepEqual(s.probeSites,planned.probes)
 A.deepEqual(x.lampState(u).sites,planned.probes)
 A.match(render(u),/Input C5 · Output A7 · Return C6/)
 act(u,'lab:toggle')
 A.match(render(u),/Return C6/)
 act(u,'lab:inspect')
 A(info(u).facts.matched&&info(u).facts.netlist)
 shown=planned.probes
}
// A free hole hidden under the only crossing resistor is unavailable.
{
 const u=x.fresh(a.start())
 x.importData(u,'V1 in 0 1\nR1 in out 10k\nC1 out 0 100n\nR2 out 0 22k\nR3 out 0 47k\n.end\n','tight.cir')
 act(u,'confirm-file','lab:tab:Assemble')
 const {w}=info(u)
 const map={'V1.1':'A5','V1.2':'A6','R1.1':'B5','R1.2':'B7','C1.1':'D7','C1.2':'D6',
    'R2.1':'C7','R2.2':'C6','R3.1':'E7','R3.2':'E6'}
 A(a.provePlan(w.d,map))
 w.plan.map=map
 act(u,'lab:fill')
 A.throws(()=>act(u,'lab:probes'),/clears the planned spans/)
 A(!info(u).s.probes)
 A.match(render(u),/No free hole for 0 clears the planned spans/)
 refused++
}
for(const board of ['passive','mini']){
 const u=fresh(board),{w}=info(u),original=JSON.stringify(w)
 act(u,'arrange:open','arrange:focus:R1','arrange:package:mrs25')
 const peek=()=>x.sizingData(u.arrange)
 const mini=board==='mini'
 A.equal(peek().leadOk,mini);A(peek().spanOk)
 act(u,'arrange:package:mrs16')
 A(peek().leadOk&&peek().spanOk)
 act(u,'arrange:package:mine')
 A.equal(peek().leadOk,null);A.equal(peek().spanOk,null)
 x.sizingEdit(u,'fitPitch','10,16')
 const [low,high]=mini?[.4,.7]:[.38,.56]
 for(const v of [low-.001,low,high,high+.001]){
    x.sizingEdit(u,'fitLead',String(v))
    A.equal(peek().leadOk,v>=low&&v<=high)
    mechanical++
 }
 for(const s of ['0','-0.3','0.5x','4e-1','...','0x5']){
    x.sizingEdit(u,'fitLead',s);A(peek().error)
    mechanical++
 }
 x.sizingEdit(u,'fitLead','0.44')
 act(u,'arrange:package:mrs25','arrange:space:2','arrange:package:mine')
 A.equal(peek().dia,.44);A.equal(peek().gap,10.16)
 A(!peek().error)
 act(u,'arrange:space:0')
 const index=u.arrange.options.findIndex(v=>v.kind==='short')
 A(index>0)
 act(u,'arrange:choose:'+index)
 A.equal(peek().spanOk,false)
 act(u,'arrange:room')
 A.equal(u.arrange.min,10.16);A(peek().spanOk)
 A.throws(()=>act(u,'arrange:room'))
 act(u,'arrange:package:mrs25')
 if(!mini)A.throws(()=>act(u,'arrange:room'))
 A.throws(()=>act(u,'arrange:package:unknown'))
 act(u,'close')
 A.throws(()=>x.sizingEdit(u,'fitLead','0.4'))
 A.equal(JSON.stringify(w),original)
}
{
 const u=fresh('multistage')
 act(u,'arrange:open','arrange:focus:R1','arrange:package:mrs16','arrange:focus:R2')
 A.equal(x.sizingData(u.arrange).dia,null)
 act(u,'arrange:package:mrs25','arrange:focus:R1')
 A.equal(x.sizingData(u.arrange).profile.model,'mrs16')
}
console.log(JSON.stringify({copied,saved,refused,shown,mechanical,physical:false}))
