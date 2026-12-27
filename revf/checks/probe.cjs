'use strict'
// Maximum tap loads and nominal sensor circuits are deliberately separate.
const a=require('../index.cjs'),A=require('node:assert/strict')
const s=a.createF(),f=s.e.product
function click(...keys){
 for(let id of keys){
   const v=a.renderScreen(s,390,true)
   A(v.buttons.some(b=>b.id===id),'Missing '+id)
   if(id.startsWith('f-meter:'))A.equal(v.buttons.filter(b=>b.id===id).length,1)
   a.action(s,id)
 }
}
click('f-page:circuit','f-page:probe')
const initial=JSON.stringify(a.projectF(f))
const p=a.probeSetF(f)
A.equal(p.row.reason,'relative');A(!p.row.withinRaw&&p.row.withinBudget)
A(Math.abs(p.row.raw.phase+5.017)<.001)
A.equal(a.loadingBudgetD(1e5,1e4,1,1).within_reference_assumptions,false)
A.match(a.renderA11y(s,a.renderScreen(s,390)),/Relative bound/)
click('f-meter:extra:0')
A.equal(a.probeSetF(f).row.reason,'within')
click('f-meter:taps:2')
A.equal(a.probeSetF(f).row.reason,'shared')
click('f-meter:taps:1','f-meter:extra:5')
A.equal(a.probeSetF(f).row.reason,'loading')
click('f-meter:hint:5')
A.equal(a.probeSetF(f).row.reason,'within')
click('f-meter:tone:6','f-meter:source:unknown')
A.equal(a.probeSetF(f).examples.length,0)
A(!a.renderScreen(s,390).buttons.some(b=>b.id==='f-meter:save'))
A.throws(()=>a.action(s,'f-meter:save'),/known source/)
a.action(s,'dismiss')
click('f-meter:source:lane')
A.equal(a.probeSetF(f).row.reason,'small')
click('f-channel:1')
A.equal(a.probeSetF(f).row.c,f.d.lanes[1].c)
A.equal(JSON.stringify(a.projectF(f)),initial)
const all=[]
for(const key of ['1','10','47','100'])all.push({id:key,r:+key*1000,c:0})
for(const [id] of a.presetsF)for(const [k,part] of a.presetF(id).lanes.entries())all.push({id:id+'-'+k,r:part.r,c:part.c})
const groups=[],refused=[]
for(const src of all){
 for(let extra of [0,1,2,5])for(let taps of [1,2]){
    const rows=[]
    for(let hz of [10,30,100,300,1000,3000,10000]){
       const q=a.probeStudyF(src.r,src.c,hz,extra,taps)
       if(!src.c){
          const m=a.metersD(src.r,hz,taps,extra)
          A(Math.abs(q.raw.phase-m.now.phase)<1e-10)
          A(Math.abs(q.raw.db-m.now.db)<1e-10)
       }
       A.equal(q.hardware,false)
       rows.push(q)
    }
    groups.push({source:src.id,rows})
 }
}
for(const args of [[0,0,10,0,1],[100001,0,10,0,1],[1000,-1,10,0,1],[10000,1,5000,0,1],[10000,1,10,6,1],[10000,1,10,0,3],[NaN,0,10,0,1]]){
 A.throws(()=>a.probeStudyF(...args));refused.push(args)
}
console.log(JSON.stringify({groups,refused,synthetic:true}))
