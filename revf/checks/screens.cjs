'use strict'
const a=require('../index.cjs'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const dest=process.argv[2]
if(!dest||fs.existsSync(dest)&&fs.readdirSync(dest).length)throw Error('Provide an empty directory for UI output.')
fs.mkdirSync(dest,{recursive:true})
const fast=process.argv.includes('--quick'),assertions=process.argv.includes('--record')
const sizes=fast?[320,390,710,850,1100,1440]:[320,336,365,374,390,412,431,480,535,600,629,630,680,705,709,710,719,720,721,768,784,785,812,822,823,839,840,858,859,959,960,1009,1010,1024,1059,1060,1099,1100,1120,1180,1260,1279,1280,1339,1340,1370,1440,1640]
const project=require('./projection.cjs')
let total=0,items=0,labels=0,transformed=0
const issues=[],ellipses=[],actions=new Set(),states=[]
const test=(name,s,partial=false)=>{
 const record={name,views:{}}
 const widths=!partial||fast?sizes:[320,390,710,799,800,840,1100,1180,1365,1440,1640]
 for(let width of widths){
   const v=a.renderScreen(s,width,true),list=v.buttons.concat(v.fields)
   const fail=(...msg)=>issues.push([name,width,...msg])
   const lesson=a.guideReadF(s.e.product)
   if(lesson&&!lesson.done){
      if(!v.buttons.some(b=>b.id===lesson.target&&b.label.startsWith('Current step.')))fail('Missing guided control',lesson.target)
      if(!v.buttons.some(b=>b.id==='walk:next'))fail('Missing duplicate action')
   }
   if(/\bNaN\b|\bundefined\b|\bInfinity\b/.test(v.svg))fail('invalid numeric or string')
   for(let q of v.svg.matchAll(/ (?:x|y|width|height|r|rx|ry|cx|cy|stroke-width)="([^"]+)"/g))if(!Number.isFinite(Number(q[1])))fail('SVG coordinate',q[0])
   const reading=a.renderA11y(s,v)
   if(!reading.includes('id="heading"')||/<script/i.test(reading))fail('text equivalent')
   for(let [i,b] of list.entries()){
      const id=b.id||b.key
      for(let key of ['x','y','w','h'])if(!Number.isFinite(b[key]))fail('number',id,key)
      if(!id||!b.label||b.w<43.995||b.h<43.995||b.x<-.01||b.y<-.01||b.x+b.w>v.w+.01||b.y+b.h>v.h+.01)fail('bounds',id,b)
      for(let o of list.slice(0,i)){
         const dx=Math.min(o.x+o.w,b.x+b.w)-Math.max(b.x,o.x)
         const dy=Math.min(o.y+o.h,b.y+b.h)-Math.max(b.y,o.y)
         if(dx>.51&&dy>.51)fail('overlap',id,o.id||o.key,dx,dy)
      }
      actions.add(id.split(':')[0])
   }
   const tested=project(v,a.widthOf,fail)
   labels+=tested.count;transformed+=tested.projected
   const boxes=[]
   for(const q of v.texts){
      const w=a.widthOf(q.t,q.z,q.weight>=550,q.mono),x=q.x-(q.anchor==='middle'?w/2:q.anchor==='end'?w:0)
      if(q.t.includes('…'))ellipses.push([name,width,q.t])
      if(q.z<12||q.t.length<2)continue
      // Estimate collision risk for neighboring labels sharing a baseline.
      for(let b of boxes){
         if(Math.abs(b.y-q.y)>Math.min(q.z,b.z)*.44)continue
         const overlap=Math.min(x+w,b.right)-Math.max(x,b.x)
         if(overlap>4)fail('text overlap',b.t,q.t,Math.round(overlap))
      }
      boxes.push({x,right:x+w,t:q.t,y:q.y,z:q.z})
   }
   total++;items+=list.length
   if([390,1440].includes(width)){
      fs.writeFileSync(path.join(dest,name+'-'+width+'.svg'),v.svg)
      record.views[width]={h:v.h,controls:list.length}
   }
 }
 states.push(record)
}
const step=(s,...seq)=>{for(let id of seq)a.action(s,id);return s}
const view=(name,...seq)=>test(name,step(a.createF(),...seq))
for(let [id] of a.presetsF){
   const s=a.createF(id)
   test(id,s,id!=='fern')
   test(id+'-pulse',step(s,'f-world:pulse'),true)
}
for(let page of ['rule','circuit','card','code','check','new','shelf','open','files','more','timeline','insight','agent','help','lab','tune'])view(page,'f-page:'+page)
view('sensors','f-page:rule','f-input:1')
for(const [page,name,k,raw] of [['new','not-yet','ideaF','Lamp on my desk'],['new','draft','ideaF','Fan when temperature is above 29 °C or the door opens'],['more','lookup','searchF','ad2'],['more','empty-search','searchF','noresults12345']]){
 const box=step(a.createF(),'f-page:'+page)
 a.assignField(box,k,raw);test(name,box)
}
view('practice','f-page:practice')
view('practice-holes','f-page:practice','e-board:map')
view('practice-checked','f-page:practice','e-board:assemble','e-board:inspect')
view('practice-probes','f-page:practice','e-board:mini','e-board:assemble','e-board:inspect','e-board:probes')
view('practice-b','f-page:practice','f-channel:1','e-board:place')
view('stage-ready','f-hot:0')
const fileShelf=step(a.createF(),'f-hot:0','f-page:new','f-seed:path','f-create','f-page:shelf')
const packedShelf=a.action(fileShelf,'f-save-shelf').body
step(fileShelf,'f-page:open')
a.assignField(fileShelf,'textF',packedShelf)
step(fileShelf,'f-open')
test('shelf-preview',fileShelf)
step(fileShelf,'f-resume:all','f-page:shelf')
test('shelf-reopened',fileShelf)
view('from-asc','f-page:open','f-file:passive')
view('from-spice','f-page:open','f-file:ladder')
view('from-sdk','f-page:open','f-file:scope')
view('recent','f-page:new','f-seed:door','f-create','f-page:new','f-seed:desk','f-create','f-page:shelf')
view('teach','f-page:rule','f-page:teach')
view('teach-chosen','f-page:teach','f-show:answer:0','f-show:answer:1')
const learnF=(...choices)=>{
 const s=a.createF()
 step(s,'f-page:teach')
 choices.forEach((v,j)=>step(s,'f-show:pick:'+j,'f-show:answer:'+v))
 return s
}
test('teach-same',learnF(0,0,1,0))
test('teach-conflict',learnF(0,1,1,0))
test('teach-offer',learnF(0,1,0,0))
test('teach-diff',step(learnF(0,1,0,0),'f-show:use'))
view('inside','f-look')
view('inside-b','f-hot:0','f-channel:1','f-look')
view('probe','f-page:circuit','f-page:probe')
view('probe-filter','f-page:probe','f-meter:source:lane')
view('probe-unknown','f-page:probe','f-meter:source:unknown')
view('probe-tied','f-page:probe','f-meter:taps:2','f-meter:extra:5')
view('probe-margin','f-page:probe','f-meter:extra:5')
view('probe-okay','f-page:probe','f-meter:extra:0')
view('stock','f-page:circuit','f-page:stock')
view('stock-end','f-page:stock','f-target:1000','f-pair:79')
view('stock-compare','f-page:stock','f-preview-pair')
const partSession=step(a.createF(),'f-page:stock')
a.assignField(partSession,'shelfRF','1, 4.7, 12')
test('stock-edited',partSession)
step(partSession,'f-rank')
test('stock-personal',partSession)
for(const [key,ops] of [
 ['ad2-view',[]],['ad2-fit',['f-fit-evidence']],['ad2-pending',['f-survey:edit']],['ad2-repaired',['f-survey:edit','f-survey:fresh']],
 ['ad2-nets',['f-record-view:nets']],['contact-view',['f-series:contact']],['contact-fixed',['f-series:contact','f-survey:edit','f-survey:fresh']],['contact-nets',['f-series:contact','f-record-view:nets']]
]){
    const s=a.createF()
    step(s,'f-page:records')
    a.renderScreen(s,390,true)
    step(s,...ops);test(key,s)
}
for(const [name,ids] of [
  ['repair-choose',[]],['repair-before',['f-fault:contact','e-reveal:look']],
  ['repair-contact',['f-fault:contact','f-find']],['repair-gain',['f-fault:capacitance','f-find']],
  ['repair-invalid',['f-fault:capacitance','f-find','e-fix:1']],
  ['repair-retry',['f-fault:capacitance','f-find','e-fix:0.1','e-recheck']],
  ['repair-success',['f-fault:capacitance','f-find','e-fix:1','e-recheck','f-probe:step']],
  ['repair-b',['f-channel:1','f-fault:polarity','f-find']]
]){
 const s=a.createF()
 test(name,step(s,'f-page:debug',...ids))
}
for(const [name,ids] of [['hold',['f-mark:1']],['command',['f-mark:2']],['finish',[]],['gap',['f-zoom']]]){
 const s=a.createF();s.e.reduce=true
 test(name,step(s,'f-hot:0',...ids))
}
const greeting=a.createF();greeting.e.reduce=true
test('hello-on',step(greeting,'f-page:welcome','f-demo-toggle:0'))


view('hello','f-page:welcome')
view('hello-desk','f-page:welcome','f-demo-pick:desk')
view('hello-dark','f-page:welcome','f-demo-toggle:1')
view('hello-path','f-page:welcome','f-demo-pick:path')
view('replay-empty','f-page:replay')
view('replay','f-page:replay','f-sample')
view('replay-compare','f-page:replay','f-sample','f-fit')
view('replay-home','f-page:replay','f-sample','f-record')
view('custom','f-page:timeline','f-bit:0:5')
view('handmade','f-page:timeline','f-bit:0:5','f-world:custom')
view('angle','f-page:card','f-turn:25','f-explode','f-part:C1')
view('traces','f-page:card','f-face:top','f-layer:back')
view('resize','f-page:card','f-size:wide')
view('locked','f-page:card','f-lock')
view('circuit-math','f-page:circuit','f-more')
view('intro','f-page:new','f-plan')
view('limits','f-page:rule','f-side:high','f-wait:1','f-threshold:1')
const q=a.createF()
step(q,'f-test');test('passed',q)
step(q,'f-cases:last');test('slowest',q)
step(q,'f-case:corner:next','f-case:burst');test('transient-test',q)
step(q,'f-back')
step(q,'f-page:files');test('checked-export',q)
step(q,'f-page:tune');a.assignField(q,'xwait','0');step(q,'f-apply','f-test')
test('failed',q)
step(q,'f-cases:first');test('pulse-test',q)
step(q,'f-back')
step(q,'f-suggest');test('comparison',q)
step(q,'f-use');test('stale',q)
step(q,'f-test','f-page:shelf');test('history',q)
step(q,'f-page:new','f-seed:door','f-create','f-page:shelf');test('projects',q)
step(q,'f-page:rule');test('one-input',q)
step(q,'f-page:open')
a.assignField(q,'textF',fs.readFileSync(path.join(__dirname,'../../examples/passive.asc'),'utf-8'))
step(q,'f-open');test('ltspice',q)
step(q,'f-back');a.assignField(q,'textF','D9 in out MISSING_MODEL');a.handle(q,'f-open')
assert(q.alert);test('error',q)
a.assignField(q,'textF',JSON.stringify(a.projectF(a.createF('desk').e.product)))
step(q,'f-open');test('project',q)
const savedView=(name,height,...actions)=>{
 const s=a.createF()
 s.screenHeight=height
 test(name,step(s,...actions))
}
savedView('fit-home',810)
savedView('fit-arrived',810,'f-hot:0')
savedView('fit-inside',720,'f-hot:0','f-mark:1','f-look')
savedView('experiment-default',768,'f-try')
savedView('experiment-shadow',768,'f-hot:0','f-mark:1','f-try','f-alt:duration:10')
savedView('experiment-hold',768,'f-try','f-alt:find')
savedView('experiment-below',840,'f-try','f-alt:find','f-alt:duration:prev')
savedView('experiment-step',768,'f-hot:0','f-mark:1','f-try','f-alt:duration:10','f-alt:story:1')
savedView('experiment-same',760,'f-try','f-alt:level:1')
savedView('experiment-copy',810,'f-try','f-alt:keep')
const tiny=a.createF('door')
step(tiny,'f-hot:0')
a.action(tiny,'cursor',1)
step(tiny,'f-try','f-alt:find')
test('experiment-end',tiny)
savedView('receiver',750,'f-page:probe','f-page:receiver')
savedView('receiver-masked',750,'f-page:receiver','f-lead:case:1','f-lead:bar:0')
savedView('receiver-load',750,'f-page:receiver','f-lead:case:2','f-lead:bar:1')
savedView('receiver-board',750,'f-page:receiver','f-lead:view:board')
savedView('receiver-end',750,'f-page:receiver','f-lead:case:2','f-lead:tone:0','f-lead:view:board','f-lead:strip:12')
for(const [id,path] of Object.entries(a.liveGuidesF)){
 const s=a.createF()
 s.screenHeight=768
 assert(a.startGuideF(s,'#try-'+id))
 for(let i=0;i<=path.steps.length;i++){
    const step=a.guideReadF(s.e.product)
    assert.equal(step.at,i)
    test('lesson-'+id+'-'+i,s,true)
    if(!step.done)a.action(s,'walk:next')
 }
}
const chain=a.createF()
a.openCaseF(chain)
test('case-first',chain,true)
test('case-pending',step(chain,'f-survey:edit'),true)
test('case-hidden',step(chain,'f-survey:fresh','f-fit-evidence'),true)
test('case-history',step(chain,'f-survey:edit','f-survey:fresh'),true)
test('case-early',step(chain,'f-revision:6'),true)
test('case-review',step(chain,'f-revision:7'),true)
test('case-final',step(chain,'f-record-view:signals'),true)
const long=a.createF()
step(long,'f-page:rule');a.assignField(long,'nameF','Night lights for a long garden path')
step(long,'f-name','f-page:home');test('long-name',long)
assert(transformed>0&&labels>transformed&&states.length>=100)
const details={total,items,labels,transformed,count:states.length,states,actions:[...actions].sort(),issues,ellipses}
const data=JSON.stringify(details,null,2)+'\n'
fs.writeFileSync(path.join(dest,'screen-check.json'),data)
console.log(total,'layouts over',states.length,'states and',items,'controls.',issues.length,'issues and',ellipses.length,'ellipses.')
console.log('First issues',JSON.stringify(issues.slice(0,9)).slice(0,1000))
if(issues.length)process.exitCode=1
else if(assertions&&!fast)fs.writeFileSync(path.join(__dirname,'../data/screens.json'),data)
