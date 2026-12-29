'use strict'
// A second, brute-force orientation check on reference circuits. It knows
// the component terminals but never calls the layout cost or matching code.
const A=require('node:assert/strict'),a=require('../api.cjs'),x=a.DockBG
const fresh=id=>{const u=x.fresh(a.start());x.launchStation(u,id);return u}
const act=(u,...ops)=>ops.reduce((_,k)=>x.action(u,k),null)
const info=u=>x.assessedLab(x.currentLab(u))
let solves=0,accepted=0,options=0,layouts=0,moves=0,spacingChecks=0,targets=0
const column=h=>Number(h.slice(1))
function compatible(d,places){
 // Use only the four test designs without synthesized jumper wires.
 const flexible=d.parts.filter(p=>'RL'.includes(p.kind)||p.kind==='C'&&p.polar===false)
 for(let mask=0;mask<2**flexible.length;mask++){
    const nets=new Map(),columns=new Map()
    let ok=true
    for(const p of d.parts){
       const j=flexible.indexOf(p),reverse=j>=0&&((mask>>j)&1)
       for(let i=0;i<p.nets.length;i++){
          const site=places[p.ref+'.'+(i+1)]
          if(!site)continue
          const c=column(site),n=p.nets[reverse?1-i:i]
          if(nets.has(n)&&nets.get(n)!==c||columns.has(c)&&columns.get(c)!==n)ok=false
          nets.set(n,c);columns.set(c,n)
       }
    }
    if(ok)return true
 }
 return false
}
let state=629
function rand(n){state=(Math.imul(state,1664525)+1013904223)>>>0;return state%n}
for(const family of ['passive','active','coil','multistage']){
 const u=fresh(family),{w}=info(u)
 for(let pass=0;pass<128;pass++){
    const places={},pool=Array.from({length:60},(_,k)=>'ABCDE'[k%5]+(1+Math.floor(k/5)))
    if(pass<96){
       for(const key of w.plan.keys)if(rand(3))places[key]=pool.splice(rand(pool.length),1)[0]
    }else{
       const original={...w.plan.map}
       for(const p of w.d.parts)if('RL'.includes(p.kind)&&rand(2)){
          const k=p.ref+'.1',l=p.ref+'.2'
          ;[original[k],original[l]]=[original[l],original[k]]
       }
       for(const key of w.plan.keys)if(rand(5))places[key]=original[key]
       A(compatible(w.d,places))
    }
    const possible=compatible(w.d,places)
    let plan
    try{plan=x.anchoredLayoutBG(w.d,places,pass%2,w.plan)}catch(err){
       A.match(err.message,/different signals|same strip|must share/)
    }
    A.equal(!!plan,possible,family+' '+JSON.stringify(places))
    if(plan){
       accepted++
       A(a.provePlan(w.d,plan.map));A(compatible(w.d,plan.map))
       for(const [pin,site] of Object.entries(places))A.equal(plan.map[pin],site)
    }
    solves++
 }
 // Check row separation in the rendered interactive schematic.
 for(const small of [false,true]){
    u.narrow=small
    act(u,'compare:open')
    const t=x.render(u)
    const rects=[...t.matchAll(/<button [^>]*data-do="compare:(?:part|net):[^"]+" style="left:([.\d]+)%;top:([.\d]+)%;width:([.\d]+)%;height:([.\d]+)%"/g)].map(m=>m.slice(1).map(Number))
    A(rects.length>=2,'Missing interactive symbols on '+family)
    for(const [i,[l,t,width,h]] of rects.entries()){
       A(l>=0&&t>=0&&l+width<=100.01&&t+h<=100.01)
       for(const [x,y,w,h2] of rects.slice(0,i))A(l>=x+w||l+width<=x||t>=y+h2||t+h<=y,'Targets overlap')
    }
    targets+=rects.length
    act(u,'close')
 }
 const before=JSON.stringify(w)
 act(u,'arrange:open')
 for(const [index,minimum] of [0,7.62,10.16,12.7].entries()){
    act(u,'arrange:space:'+index)
    A(u.arrange.options.length>1)
    for(const v of u.arrange.options.slice(1)){
       const gap=Math.min(...w.d.parts.filter(p=>p.kind==='R').map(p=>{
          const [s,t]=['.1','.2'].map(k=>v.map[p.ref+k])
          return Math.hypot((column(s)-column(t))*5.08,(s.charCodeAt(0)-t.charCodeAt(0))*2.54)
       }))
       A.equal(+gap.toFixed(2),v.metrics.resistor)
       A(gap>=minimum-1e-6&&a.provePlan(w.d,v.map))
       spacingChecks++
    }
 }
 A(u.arrange.index>0)
 A.throws(()=>act(u,'arrange:space:9'))
 act(u,'close')
 A.equal(JSON.stringify(w),before)
 act(u,'arrange:open')
 const list=u.arrange.options
 A(list.length>=2&&list.length<=3)
 A.equal(JSON.stringify(w),before)
 for(const [index,p] of list.entries()){
    act(u,'arrange:choose:'+index)
    A.match(x.render(u),/Connections match/)
    A(a.provePlan(w.d,p.map));A(compatible(w.d,p.map))
    const columns=Object.values(p.map).map(column)
    A.equal(p.metrics.width,Math.max(...columns)-Math.min(...columns)+1)
    if(!index)A.throws(()=>act(u,'arrange:apply'))
    if(family==='passive'&&p.kind==='short')A(p.metrics.span<list[0].metrics.span)
    if(p.probes){
       A.equal(new Set(p.probes).size,3)
       A(!p.probes.some(h=>Object.values(p.map).includes(h)))
    }
    options++
 }
 act(u,'close');A.equal(JSON.stringify(w),before)
 act(u,'arrange:open','arrange:choose:1')
 const chosen=u.arrange.options[1],map=structuredClone(chosen.map)
 const keys=w.plan.keys,prev=structuredClone(w.plan.map)
 const revision=w.rev
 act(u,'arrange:apply')
 A.deepEqual(w.plan.map,map);A.equal(w.rev,revision+1);A.equal(info(u).q.tab,'Assemble')
 A.equal(Object.keys(w.placed).length,0);A(!info(u).facts.current)
 act(u,'lab:undo');A.deepEqual(w.plan.map,prev);A(!info(u).facts.current)
 act(u,'arrange:open','arrange:choose:1','arrange:focus:'+keys[0].split('.')[0],'arrange:apply','lab:fill')
 A.deepEqual(w.placed,map)
 const saved=act(u,'lab:save:project').file.body
 const reopened=x.fresh(a.start())
 x.importData(reopened,saved,'layout.json');act(reopened,'confirm-file')
 A.deepEqual(info(reopened).w.placed,map)
 act(reopened,'lab:inspect')
 A(info(reopened).facts.matched&&info(reopened).facts.netlist)
 A.throws(()=>act(reopened,'arrange:open'))
 layouts++;moves+=chosen.changed.length
}
A(accepted>100&&accepted<solves)
// A reversible resistor can enter with its labelled ends exchanged.
// This used to be accepted at placement and rejected on replanning.
{
 const u=fresh('passive')
 act(u,'lab:tab:Assemble','lab:select:V1.1','lab:socket:A5','lab:select:C1.1','lab:socket:E7','lab:select:R1.1','lab:socket:B7')
 const {w}=info(u),locked=structuredClone(w.placed)
 A(!w.conflict)
 act(u,'lab:replan')
 A.deepEqual(w.placed,locked)
 A.equal(column(w.plan.map['R1.2']),5)
 act(u,'arrange:open')
 for(const v of u.arrange.options)for(const [k,h] of Object.entries(locked))A.equal(v.map[k],h)
 const previous=structuredClone(w.plan.map)
 if(u.arrange.options.length>1){
    act(u,'arrange:choose:1')
    w.rev++
    A.throws(()=>act(u,'arrange:apply'));A.deepEqual(w.plan.map,previous)
    w.rev--
    const candidate=u.arrange.options[1],prior=candidate.map['V1.1']
    candidate.map['V1.1']='D5'
    A.throws(()=>act(u,'arrange:apply'));A.deepEqual(w.plan.map,previous)
    candidate.map['V1.1']=prior
    act(u,'arrange:apply')
 }else act(u,'close')
 act(u,'lab:fill','lab:probes')
 const sites=info(u).s.probeSites
 A.deepEqual(sites.map(column),[5,7,column(w.placed['C1.2'])])
 act(u,'lab:probes','lab:inspect')
 A(info(u).facts.matched)
}
// A short resistor cannot be lengthened by shifting a seated pair.
{
 const u=fresh('passive')
 act(u,'lab:tab:Assemble','lab:select:R1.1','lab:socket:C5','lab:select:R1.2','lab:socket:C6')
 const {w}=info(u),before=JSON.stringify(w)
 act(u,'arrange:open','arrange:space:3')
 A.equal(u.arrange.options.length,1)
 A.match(x.render(u),/No layout in this search reaches/)
 A.throws(()=>act(u,'arrange:apply'))
 act(u,'close')
 A.equal(JSON.stringify(w),before)
}
// Every one of nine resistors is reversed, including those after the old
// seven-part limit. None of the capacitors or supply pins can flip.
{
 const chain=Array.from({length:9},(_,i)=>'R'+(i+1)+' n'+i+' n'+(i+1)+' 1k')
 const source=['V1 n0 0 1',...chain,'C1 n9 0 100n','.end'].join('\n')
 const d=a.parseBench(source,'reversed ladder','n9')
 const fixed={'V1.1':'A1','V1.2':'A11','C1.1':'C10'}
 for(let i=0;i<9;i++){
    fixed['R'+(i+1)+'.1']='D'+(i+2)
    fixed['R'+(i+1)+'.2']='B'+(i+1)
 }
 const t=x.anchoredLayoutBG(d,fixed,1)
 A.equal(column(t.map['C1.2']),11)
 A(a.provePlan(d,t.map))
 for(const [k,h] of Object.entries(fixed))A.equal(t.map[k],h)
 A.throws(()=>x.anchoredLayoutBG(d,{...fixed,'C1.2':'E10'}))
}
for(const id of ['case','contact','ad2']){
 const u=fresh(id),raw=JSON.stringify(info(u).w)
 A.throws(()=>act(u,'arrange:open'));A.equal(JSON.stringify(info(u).w),raw)
}
console.log(JSON.stringify({solves,accepted,options,layouts,moves,spacingChecks,targets,reversed:9,hardware:false}))
