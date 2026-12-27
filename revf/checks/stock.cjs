'use strict'
const a=require('../index.cjs'),A=require('node:assert/strict')
const s=a.createF(),f=s.e.product
const run=(...keys)=>{for(const k of keys)a.action(s,k)}
run('f-test','f-page:circuit','f-page:stock')
const before=a.projectF(f),snapshot=JSON.stringify(before)
const field=(key,value)=>a.assignField(s,key,value)
const reports=[],refusals=[]
for(const target of [1,10,100,1000]){
 run('f-target:'+target)
 const o=a.partDrawerF(f)
 A.equal(o.results.items.length,80)
 reports.push(o.results)
 A.equal(o.pick,0)
 for(let i=1;i<80;i++)A(o.results.items[i].score>=o.results.items[i-1].score)
 run('f-pair:4','f-pair:0','f-preview-pair')
 A.equal(f.page,'trial');A(a.checkedF(f));A.equal(f.change.source,'stock')
 A.equal(JSON.stringify(a.projectF(f)),snapshot)
 run('f-back')
}
const input=(key,v)=>{
 field(key,v);A(!f.stock.results)
 A(!a.renderScreen(s,1440,true).buttons.some(b=>b.id==='f-preview-pair'))
}
for(const [key,val] of [['shelfRF',''],['shelfCF','1n'],['shelfRF','101'],['shelfRF','0'],['shelfRF','3e4'],['shelfRF','2,'.repeat(17)],['cutoffF','0.01'],['cutoffF','Infinity'],['shelfCF','1000001']]){
 run('f-standard')
 input(key,val);a.handle(s,'f-rank')
 A(s.alert);refusals.push({key,value:val,error:s.alert})
 a.handle(s,'f-preview-pair');A(s.alert);A.equal(f.page,'stock')
 run('dismiss')
}
run('f-standard')
input('shelfRF','1, 4.7, 12, 12')
input('shelfCF','10 100 1000 2200 2200')
input('cutoffF','9.5')
run('f-rank')
A.equal(f.stock.results.items.length,12)
const personal=f.stock.results
const best=personal.items[0]
run('f-preview-pair')
A.equal(f.change.next.lanes[0].r,best.r)
A.equal(f.change.next.lanes[0].c,best.c)
A(!f.change.b.hardware)
run('f-use')
A.equal(f.rev,2);A.equal(f.d.lanes[0].c,best.c);A(!a.checkedF(f))
A.throws(()=>a.filesF(f),/current simulation/)
run('f-test','f-page:stock','f-channel:1')
A.equal(a.partDrawerF(f).channel,1)
A.equal(a.partDrawerF(f).results.items.length,80)
A.equal(f.d.lanes[1].r,10000)
run('f-undo')
A.deepEqual(f.d,before.device);A(!a.checkedF(f))
console.log(JSON.stringify({personal,reports,refusals,load:a.defaultLoad}))

