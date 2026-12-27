'use strict'
// Exercise the production application. The small DOM checks in mount.cjs cover
// the classic instruments separately. No fixture represents physical evidence.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const a=require('../api.cjs'),x=a.DockBG
const examples=path.resolve(__dirname,'../../revf/examples')
const read=name=>fs.readFileSync(path.join(examples,name),'utf8')
const work=(id='fern')=>x.fresh(a.start(id))
const send=(u,...ids)=>ids.reduce((_,id)=>x.action(u,id),undefined)
const testNames=[]
function check(name,test){test();testNames.push(name)}
function clean(u,where){
 const html=x.render(u).replace(/data:image\/[^"']*/g,'')
 A.doesNotMatch(html,/\b(?:NaN|Infinity|undefined)\b/,where)
 A.doesNotMatch(html,/<(?:iframe|script)\b|(?:src|href)="https?:/i)
 for(const [,attrs,label] of html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)){
   A.match(attrs,/data-do=/)
   A(attrs.includes('aria-label=')||label.replace(/<[^>]*>/g,'').trim().length>0,'Empty control at '+where)
 }
 return html
}
let views=0,netTrials=0
check('Real presets render in every stage and camera',()=>{
 for(const [id] of a.presetsF){
    const u=work(id)
    for(const page of x.pages){
       send(u,'page:'+page)
       clean(u,page);views++
    }
    for(const mode of x.views){
       send(u,'view:'+mode)
       for(const [width,height] of [[325,304],[890,475],[1560,810]]){
          u.width=width;u.height=height
          clean(u,id+'/'+mode);views++
          if(mode!=='wires')A.equal(u.canvas.points.filter(p=>p.p).length,a.boardForF(x.product(u)).parts.length)
       }
    }
 }
})
check('All virtual patch permutations use nets rather than wire color or order',()=>{
 for(const id of ['door','fern']){
   const u=work(id),f=x.product(u),patch=x.harness(f)
   const ref=x.inspect(f,patch)
   A(ref.complete)
   const used=new Set()
   function walk(w){
      if(w.length===patch.length){
         const result=x.inspect(f,w)
         const correct=w.every(([pin,t])=>ref.points.find(p=>p.name===pin).net===ref.points.find(p=>p.remote===t).net)
         A.equal(result.complete,correct);netTrials++
         return
      }
      for(const [,remote] of patch)if(!used.has(remote)){
         used.add(remote);walk([...w,[patch[w.length][0],remote]]);used.delete(remote)
      }
   }
   walk([])
   for(const bad of [null,[[1,2]],[patch[0],patch[0]],[[patch[0][0],'bad']],[[null,null]]])A.throws(()=>x.inspect(f,bad))
 }
})
check('Miswire, block playback, repair and expire a review',()=>{
 const u=work('door'),f=x.product(u)
 send(u,'review','view:wires','clear','clear-now')
 A(!x.currentReview(u))
 send(u,'end:SA.2','end:J1.1')
 A.match(x.inspect(f,u.build.wires).bad[0].reason,/return/)
 A.throws(()=>send(u,'run'),/wiring/)
 A.throws(()=>send(u,'download:packet'))
 send(u,'removebad','hint','hint','hint','hint')
 A(x.inspect(f,u.build.wires).complete)
 send(u,'review','view:wires','end:J1.2','patch-undo')
 A(!x.currentReview(u));A(x.inspect(f,u.build.wires).complete)
})
check('Guide proposals are bounded, inspectable and reversible',()=>{
 const u=work(),f=x.product(u),start=a.copyF(f.d)
 x.talk(u,'set R1 to 13 kΩ and C2 to 470 nF and wait 180 ms')
 A.equal(f.rev,1);A.deepEqual(f.d,start)
 A.equal(u.trial.next.lanes[1].c,470)
 send(u,'accept');A.equal(f.d.lanes[0].r,13000);A.equal(f.d.wait,180)
 send(u,'undo');A.deepEqual(f.d,start)
 send(u,'redo');A.equal(f.d.lanes[1].c,470)
 send(u,'part:C2','page:Schematic','view:assembled','panel:inspect')
 A.match(clean(u,'inspector'),/C2\.1/);A.equal(f.ref,'C2')
 const before=a.stampF(f.d)
 for(const command of ['C2 -1 nF','R2 2M','R3 20k','C2 100 nF and wait 18 ms','R1 10k then R1 15k','a mains relay','make a robot']){
    x.talk(u,command);A(!u.trial,command);A.equal(a.stampF(f.d),before)
 }
 x.talk(u,'Why C2?');A.match(u.chat.at(-1).text,/positive/)
 x.talk(u,'move R1 right')
 A.equal(f.d.moves.R1,undefined)
 A(u.trial.card.passed);send(u,'accept');A.deepEqual(f.d.moves.R1,[1,0])
 x.talk(u,'wait 200 ms')
 a.action(u.s,'f-lock')
 A.throws(()=>send(u,'accept'),/changed/)
 x.synchronize(u);A.equal(u.trial,null)
})
check('A brief becomes a device, with a local path back',()=>{
 const u=work(),prior=x.product(u)
 x.talk(u,'Run a fan when temperature is above 28 °C for 200 ms')
 A.equal(u.trial.kind,'new')
 send(u,'accept');const f=x.product(u)
 A.equal(f.d.output,'fan');A.equal(f.d.lanes[0].trip,28)
 send(u,'page:Brief','add');x.change(u,'sensor:1','motion')
 x.change(u,'logic','any');send(u,'plan','accept')
 A.equal(f.d.lanes[1].id,'motion');A.equal(u.build.wires.length,0)
 send(u,'connectall','review');A(x.currentReview(u))
 send(u,'older:0');A.equal(x.product(u),prior)
 A.equal(x.currentReview(u),null)
})
check('Sheet totals, prices by specification, adversarial saves and export boundaries',()=>{
 const u=work(),f=x.product(u)
 x.change(u,'count','5');x.change(u,'bare','3.50')
 A.equal(x.stock(f,u.build).parts,660)
 A.equal(x.stock(f,u.build).total,2410)
 x.change(u,'price:0','0.20')
 A.equal(x.stock(f,u.build).parts,700)
 A.throws(()=>x.change(u,'count','0'))
 A.throws(()=>x.change(u,'price:0','0.001'))
 x.talk(u,'this local text stays out of my save')
 send(u,'part:C2','view:copper')
 const saved=x.portable(u)
 A(!saved.body.includes('local text'));A(!saved.body.includes('checked'))
 const data=JSON.parse(saved.body)
 const again=x.restore(data)
 A.deepEqual(again.build,u.build);A.equal(again.f.ref,'C2');A(!a.checkedF(again.f))
 for(const inject of [v=>v.checked=true,v=>v.build.count=-1,v=>v.build.wires[0][1]='XXX',v=>v.build.prices.fake=0,v=>v.page='!']){
    const q=structuredClone(data);inject(q);A.throws(()=>x.restore(q))
 }
 x.importData(u,saved.body,'received.json')
 A.equal(u.modal,'reviewFile');send(u,'confirm-file');A.equal(u.view,'copper')
 A.throws(()=>send(u,'download:packet'))
})
check('Part values, sensor actions and evidence states stay separate',()=>{
 const u=work(),f=x.product(u)
 const first=a.practiceF(f)
 send(u,'part:C2')
 const second=a.practiceF(f)
 u.component='470 nF';send(u,'value','accept')
 A.equal(f.d.lanes[1].c,470);A.notEqual(a.practiceF(f),second)
 send(u,'part:R1');A.equal(a.practiceF(f),first)
 send(u,'page:Simulate','drive:0:1')
 A.equal(f.mode,'hands');A(a.pointNowF(f).drive[0]>.5)
 send(u,'mode:recorded');A.equal(f.mode,'recorded')
 const csv=read('fern-sensors.csv')
 x.importData(u,csv,'fern-sensors.csv');A.equal(u.imported.kind,'csv')
 send(u,'confirm-file');A.equal(f.csv.text,csv)
 A.equal(u.page,'Simulate')
})
check('A pasted netlist enters the existing reviewer with no implied adoption',()=>{
 const u=work(),f=x.product(u),deck='* Example\nV1 in 0 1\nR1 in out 10k\nC1 out 0 220n\n.end\n'
 x.importData(u,deck,'filter.cir');A.equal(f.text,'')
 const event=send(u,'confirm-file')
 A.equal(event.external,'prepared');A.equal(f.text,deck)
 a.action(u.s,'f-open');A.equal(f.offer.type,'bench');A.equal(f.rev,1)
})
check('Untrusted text cannot add markup or actions',()=>{
 const u=work(),attempt='<img src=x onerror=alert(1)>'
 send(u,'page:Brief');x.change(u,'name',attempt);send(u,'plan')
 A(!x.render(u).includes(attempt));send(u,'accept')
 x.talk(u,attempt);A(!x.render(u).includes(attempt))
 send(u,'code');A(!x.render(u).includes(attempt))
})
check('Desired output repair and reviewed package',()=>{
 const u=work(),f=x.product(u)
 send(u,'review')
 A(!x.currentReview(u).pass);A.equal(a.recordResultF(f).errors.length,9)
 A.throws(()=>send(u,'download:packet'))
 send(u,'error');A.equal(a.pointNowF(f).ms,970)
 send(u,'fit');A.equal(u.trial.replay.errors.length,0);A.equal(f.rev,1)
 send(u,'accept');A.equal(f.rev,2);A(!x.currentReview(u))
 send(u,'review');A(x.currentReview(u).pass)
 A.deepEqual(f.d.lanes.map(l=>l.r),[13000,15000])
 const file=send(u,'download:packet').file
 A.equal(file.mime,'application/zip');A(file.body.length>20000)
 x.change(u,'count','3');A.throws(()=>send(u,'download:packet'))
 send(u,'review','undo');A(!x.currentReview(u))
})
console.log(JSON.stringify({groups:testNames.length,views,netTrials,physical:false,tests:testNames}))
