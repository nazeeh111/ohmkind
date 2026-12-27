'use strict'
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),a=require('../index.cjs')
const file=name=>fs.readFileSync(path.join(__dirname,'../examples',name),'utf8')
const raw=name=>fs.readFileSync(path.join(__dirname,'../../examples',name),'utf8')
const evidence={simulation:true,physical:false,refusals:[],samples:[],route:null,transfers:[],replay:null}
function nope(reason,call){A.throws(call,undefined,reason);evidence.refusals.push(reason)}
function press(s,...commands){
 for(const name of commands){
   const v=a.renderScreen(s,1400,true)
   A(v.buttons.some(b=>b.id===name),name+' unavailable on '+s.e?.product?.page+' '+s.page)
   a.action(s,name)
 }
 return s
}
function read(s,src){a.assignField(s,'textF',src);a.action(s,'f-open')}
for(const [id,name] of a.presetsF){
 const s=a.createF(id),f=s.e.product,d=f.d
 const copy=a.open(JSON.parse(file(id+'.json')))
 A.deepEqual(copy.e.product.d,d)
 A(!a.checkedF(copy.e.product))
 const on=[]
 for(let bits=0;bits<1<<d.lanes.length;bits++){
    const state=d.lanes.map((_,i)=>+!!(bits&(1<<i)))
    const row=a.presetTraceF(d,'hands',null,state).at(-1)
    const expected=d.logic==='any'?state.some(Boolean):state.every(Boolean)
    A.equal(row.on,expected,id+' mask '+bits)
    on.push(+row.on)
 }
 for(let i=0;i<d.lanes.length;i++){
    const v=a.parseBench(a.deckF(d.lanes[i]),name)
    const model=a.importLaneF(d,i,v)
    A.deepEqual(model,d)
 }
 const ads=a.createF()
 press(ads,'f-page:new','f-seed:'+id,'f-create')
 A.deepEqual(ads.e.product.d,d)
 evidence.samples.push({id,on})
}
const base=a.presetF(),changed=a.copyF(base)
changed.lanes[0].polar=false
const b=a.cardF(base),locked={...base,locked:['J1','C2']}
const opt=a.autoCardF(locked),short=a.cardF(opt)
A(short.passed&&short.length<=b.length);A(!opt.moves.J1&&!opt.moves.C2)
nope('locked position',()=>a.shiftedF(locked,'J1',0,1))
nope('body collision',()=>a.shiftedF(base,'C1',8,0))
nope('edge collision',()=>a.shiftedF(base,'J1',-5,0))
const bridge=a.copyF(b)
bridge.tracks.push({side:0,x1:5,y1:10,x2:5,y2:14,net:'A_IN',width:.3})
A(a.checkCardF(base,bridge).length)
A(a.checkCardF(changed,b).length)
const open=a.copyF(b);open.tracks=[]
A(a.checkCardF(base,open).length)
evidence.route={length:b.length,shorter:short.length,moves:opt.moves,locked:locked.locked}
const work=a.createF(),f=work.e.product
press(work,'f-page:card','f-route','f-use','f-test')
A(a.checkedF(f))
A(a.boardForF===undefined||a.boardForF(f).passed)
press(work,'f-page:rule','f-remove')
A(!a.checkedF(f)&&!f.checked)
nope('export after edit',()=>a.filesF(f))
press(work,'f-undo')
A.equal(f.d.lanes.length,2);A(!f.checked)
press(work,'f-page:rule','f-input:0','f-sensor:level','f-threshold:1')
A.equal(f.d.lanes[0].trip,75)
press(work,'f-page:home','f-page:timeline','f-bit:0:0','f-world:custom','f-test')
const before=a.copyF(f.checked.logic)
press(work,'f-page:timeline','f-pattern:off','f-world:custom')
A.deepEqual(f.checked.logic,before)
A(!a.traceForF(f).some(q=>q.on))
const prior=a.projectF(f)
for(const [label,key,val] of [['arbitrary score','passed',true],['inherited evidence','observed',[]],['unbounded revision','revision',Infinity],['extra samples','pattern',['11']],['missing device','device',{}],['oversized notes','note','z'.repeat(801)]]){
  nope(label,()=>a.validateBookF({...prior,[key]:val}))
}
for(const [field,value] of [['deadline',15],['wait',-50],['logic','maybe'],['moves',{R2:['a',0]}],['locked',['J9']],['output','mains'],['output','constructor']]){
  nope(field+' '+JSON.stringify(value),()=>a.validateBookF({...prior,device:{...prior.device,[field]:value}}))
}
const reload=a.open(prior).e.product
A(!reload.checked);A.deepEqual(reload.past,f.past);A.deepEqual(reload.pattern,f.pattern)
const receiver=a.createF()
press(receiver,'f-page:open')
for(let [src,lane] of [[raw('passive.asc'),0],['V1 x 0 1\nR1 x y 47k\nC1 0 y 2.2u ; nonpolar\n.end',1]]){
 read(receiver,src)
 const cf=receiver.e.product
 press(receiver,'f-channel:'+lane,'f-adapt:import','f-use')
 A(!cf.checked)
 if(lane===1)A(!cf.d.lanes[1].polar)
 press(receiver,'f-page:circuit','f-walk:to-card')
 const evidence2=a.benchFactsE(receiver.w)
 A(!evidence2.current&&evidence2.planned&&evidence2.netlist===null)
 evidence.transfers.push({lane,values:cf.d.lanes[lane],equivalent:evidence2.planned,readings:evidence2.current})
 press(receiver,'f-return','f-page:open')
}
const q=a.createF(),cf=q.e.product
press(q,'f-page:open');read(q,file('fern-sensors.csv'))
A.equal(cf.page,'replay')
const opt2=a.fitWaitF(cf.d,cf.csv),r1=a.replayF(cf.d,cf.csv)
A.equal(opt2.device.wait,190)
press(q,'f-fit','f-use','f-test')
A(cf.checked.pass)
const r2=a.replayF(cf.d,cf.csv)
A.equal(r2.errors.length,1)
A(r2.errors.length<r1.errors.length)
evidence.replay={first:r1.errors,after:r2.errors,rows:r1.trace.length,wait:cf.d.wait,referencePass:cf.checked.pass}
press(q,'f-page:rule','f-input:0','f-sensor:door')
A(!cf.csv);A(!cf.checked)
for(const body of ['time_ms,A_V','time_ms,A_V,B_V\n0,1,0\n20,1,0','time_ms,A_V,B_V\n10,1,0\n10,1,0',
 'time_ms,A_V,B_V\n10,0,1.2\n20,0,0','time_ms,A_V,B_V\n10,,1\n20,0,0','time_ms,A_V,B_V\n10,NaN,1\n20,0,0',
 'time_ms,A_V,B_V\n10,0,0\n18,0,1','time_ms,A_V,B_V,want\n10,0,1,2\n30,0,0,1']){
   nope('reject CSV '+body.slice(0,42),()=>a.parseDriveF(body,base))
}
const p=a.createF(),pf=p.e.product
press(p,'f-page:open')
const item=JSON.parse(file('fern-change.json'));item.edits[0].value='0'
read(p,JSON.stringify(item))
A(!pf.change.b.pass)
A(!a.renderScreen(p,400).buttons.some(x=>x.id==='f-use'))
nope('failed suggestion',()=>a.action(p,'f-use'))
A.equal(pf.rev,1)
const demo=a.createF()
press(demo,'f-page:help','f-page:welcome','f-demo-toggle:0','f-demo-pick:path','f-demo-toggle:1','f-demo-start:home')
A.equal(demo.e.product.d.name,'Path light')
A.equal(a.pointNowF(demo.e.product).on,false)
A(!demo.e.product.checked)
if(process.argv.includes('--record'))fs.writeFileSync(path.join(__dirname,'../data/journeys.json'),JSON.stringify(evidence,null,2)+'\n')
console.log('Device journeys passed.',evidence.refusals.length,'refusals, eight truth tables, timeline, repair guards, route constraints, transfer and CSV fit.')

