'use strict'
const a=require('../index.cjs'),A=require('node:assert/strict')
const designs=[],s=a.createF(),f=s.e.product
function step(...actions){
 for(const id of actions){
    const v=a.renderScreen(s,390,true)
    A(v.buttons.some(q=>q.id===id),'Missing '+id)
    a.action(s,id)
 }
}
step('f-page:circuit','f-page:probe')
const original=a.probeSetF(f).row
A(!original.withinRaw)
A(!a.loadingBudgetD(100000,10000,1,1).within_reference_assumptions)
const saved=JSON.stringify(a.projectF(f))
step('f-page:receiver')
const outcomes=['improved','masked','loading']
for(let i=0;i<3;i++){
 step('f-lead:case:'+i)
 const result=a.receiverInfoF(f).item
 A.equal(result.reason,outcomes[i])
 A.equal(result.hz,10000)
 for(let b=0;b<3;b++)step('f-lead:bar:'+b)
 A(a.renderA11y(s,a.renderScreen(s,390,true)).includes('Simulated single channel'))
 for(let tone=6;tone>=0;tone--){
    if(tone<6)step('f-lead:tone:'+tone)
    const p=a.receiverInfoF(f).item
    A(p.hardware===false&&p.permit===false)
    designs.push(p)
 }
}
const csv=a.action(s,'f-lead:save')
A.equal(csv.body.trim().split('\n').length,22)
A(csv.body.trim().split('\n').slice(1).every(r=>r.endsWith(',false')))
step('f-lead:view:board')
for(let n=1;n<=12;n++){
 step('f-lead:strip:'+n)
 const v=a.renderScreen(s,1366,true)
 for(const p of ['RF','RG','CF','RI'])A(v.svg.includes('>'+p+n+' '),p+n)
 A(a.renderA11y(s,v).includes('Receiver strip '+n+' uses buffer U'+Math.ceil(n/4)))
}
for(let id of ['strip:13','strip:0','tone:7','bar:a','case:4','qualify','drive','order','start','view:power']){
 A.throws(()=>a.action(s,'f-lead:'+id))
 a.action(s,'dismiss')
}
step('f-back')
A.equal(f.page,'probe')
A.deepEqual(a.probeSetF(f).row,original)
A(!a.loadingBudgetD(100000,10000,1,1).within_reference_assumptions)
A.equal(JSON.stringify(a.projectF(f)),saved)
console.log(JSON.stringify({designs,refusals:10,csv:csv.body,board:a.draftReceiverF}))
