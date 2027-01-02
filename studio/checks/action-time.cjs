'use strict'
// Wall and process CPU samples in ms. Intentionally includes cold calls,
// the checks of returned markup and any preemption of the node process.
// No browser layout, acquisition, animation, device or participant timing.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const home=path.resolve(__dirname,'../..')
const read=name=>fs.readFileSync(path.join(home,name))
const hash=name=>crypto.createHash('sha256').update(read(name)).digest('hex')
const file='studio/bench-times.json',count=100
const limits={home:250,import:250,place:250,suggest:1000,move:250,locate:250,checklist:250,fit:250,repeat:250,compareCases:1000,ninthReading:250,plan:1000,replan:250,locatePair:1000,secondTone:250,alternatives:1000,joint:1000,simulate:250,recheckPart:250}
const names=Object.keys(limits)
function summarize(runs,keys=names){
 assert.deepEqual(Object.keys(runs),keys)
 const stats={}
 for(const key of keys){
    const rows=runs[key]
    assert.equal(rows.length,count)
    assert(rows.every(r=>r.length===2&&r.every(n=>Number.isFinite(n)&&n>=0)))
    const [wall,cpu]=[0,1].map(j=>rows.map(row=>row[j]).sort((a,b)=>a-b))
    const p=Math.ceil(.95*count)-1
    stats[key]={p50:wall[Math.ceil(.5*count)-1],p95:wall[p],cpu95:cpu[p],target:limits[key],met:wall[p]<limits[key]}
 }
 return stats
}
function benchmark(){
 const api=require('../api.cjs'),d=api.DockBG
 api.loadIllustrations()
 const circuit=read('examples/passive.asc').toString()
 const pair=['time_s,ch1_v,ch2_v']
 for(let i=0;i<=256;i++){
    const a=i*Math.PI/20
    pair.push([i/4000,Math.sin(a),Math.sin(a-.561)/1.181].join(','))
 }
 const runs=Object.fromEntries(names.map(name=>[name,[]]))
 const newDesk=()=>d.fresh(api.start())
 const doAll=(u,...steps)=>{for(const id of steps)d.action(u,id)}
 function time(action,invoke){
    const wall=performance.now(),start=process.cpuUsage()
    invoke()
    const elapsed=performance.now()-wall,cpu=process.cpuUsage(start)
    runs[action].push([+elapsed.toFixed(3),+((cpu.user+cpu.system)/1000).toFixed(3)])
 }
 const table=newDesk(),trace=newDesk()
 doAll(table,'start')
 doAll(trace,'split:example')
 for(let i=0;i<count;i++){
    const u=newDesk()
    u.compact=u.narrow=!!(i%2)
    time('home',()=>{doAll(table,'table:wet');assert.match(d.render(table),/Flag (up|down)/)})
    time('import',()=>{
       doAll(u,'open');u.paste=circuit;doAll(u,'review-text')
       assert.match(d.render(u),/Equivalent/)
    })
    doAll(u,'confirm-file','lab:tab:Assemble')
    time('place',()=>{doAll(u,'lab:place');assert.match(d.render(u),/1 \/ 6 leads/)})
    doAll(u,'compare:open');u.comparison.text=String(20000+i);doAll(u,'compare:value')
    time('suggest',()=>{doAll(u,'compare:separate');assert.match(d.render(u),/Sample comparison/)})
    const share=17*i%101
    time('move',()=>{doAll(trace,'split:share:'+share);assert.equal(d.splitView(trace).share,share)})
    doAll(trace,'split:pin')
    time('locate',()=>{
       const ref=i%2?'C1.1':'R1.2'
       doAll(trace,'lab:select:'+ref)
       const html=d.render(trace)
       assert(html.includes(ref)&&html.includes('C7'))
    })
    doAll(trace,'split:open')
    const project=newDesk()
    project.compact=project.narrow=!!(i%2)
    d.launchStation(project,'passive');doAll(project,'fx:open','fx:list')
    const v=d.fxSession(project)
    v.notes='ac,out,100,-6,-58'
    doAll(project,'fx:read')
    time('checklist',()=>{doAll(project,'fx:after');assert.match(d.render(project),/out at 100 Hz/)})
    doAll(project,'fx:pair:0');v.tone.text=pair.join('\n')
    time('fit',()=>{doAll(project,'tone:fit');assert.match(d.render(project),/Use as a buffered pair/)})
    doAll(project,'tone:use');v.follow.sheet[1].level='1';v.follow.dirty=true
    time('repeat',()=>{doAll(project,'fx:check');assert.equal(v.follow.result.verdict,'compatible')
       assert.match(d.render(project),/Back inside the modeled limits/)})
    const trial=newDesk()
    trial.compact=trial.narrow=!!(i%2)
    time('compareCases',()=>{
       doAll(trial,'fx:dispute')
       assert.match(d.render(trial),/Independent C47 value/)
    })
    time('ninthReading',()=>{
       doAll(trial,'fx:samplePair')
       assert.match(d.render(trial),/No single change remains/)
    })
    const map=newDesk()
    map.compact=map.narrow=!!(i%2)
    time('plan',()=>{
       doAll(map,'fx:choose')
       assert.match(d.render(map),/31 of 36 pairings/)
    })
    const find=newDesk()
    find.compact=find.narrow=!!(i%2)
    time('locatePair',()=>{
       doAll(find,'tone:probeLesson')
       assert.match(d.render(find),/2 possible connections remain/)
    })
    time('secondTone',()=>{
       doAll(find,'tone:probeDemo')
       assert.match(d.render(find),/Channel 2 fits the input/)
    })
    time('alternatives',()=>{
       doAll(find,'tone:twins')
       assert.match(d.render(find),/Two connections can look the same/)
       doAll(find,'tone:reviewPoint')
       assert.match(d.render(find),/100 nF → 220 nF/)
    })
    doAll(find,'tone:cancelPoint')
    time('joint',()=>{
       doAll(find,'tone:checkAll')
       assert.match(d.render(find),/Run virtual test/)
    })
    time('simulate',()=>{
       doAll(find,'fx:simulateCap')
       assert.match(d.render(find),/Only blue/)
    })
    time('recheckPart',()=>{
       doAll(find,'fx:clue:220')
       assert.match(d.render(find),/C1 is the only remaining part/)
    })
    time('replan',()=>{
       doAll(map,'fx:reveal')
       assert.match(d.render(map),/R17 appears in all 4/)
    })
 }
 return runs
}
const mode=process.argv[2]
assert(['--time','--record','--check'].includes(mode))
const identity={program:hash('docs/index.html'),runner:hash('studio/checks/action-time.cjs'),
 input:hash('examples/passive.asc'),scope:'Node actions and markup. No DOM, browser or hardware.',
 columns:['wallMs','cpuMs'],samples:count,participants:0,hardware:false}
if(mode==='--record')assert(!fs.existsSync(path.join(home,file)))
const saved=mode==='--check'?JSON.parse(read(file)):null
const runs=saved?saved.runs:benchmark()
const summary={...identity,stats:summarize(runs)}
const out={...summary,runs}
if(saved){
 assert.deepEqual(saved,out)
 const joint=JSON.parse(read('studio/joint-times.json'))
 assert.deepEqual(joint,{...identity,program:'f45add817b7de7dab5ead9e18dba694fc239131695f5d5a8bab130b5b8d4c190',
   runner:'aef1b51ff938d2c9df7662d034aeb610398bead3a81c73f204238af277368f26',stats:summarize(joint.runs),runs:joint.runs})
 const probe=JSON.parse(read('studio/probe-times.json'))
 assert.deepEqual(probe,{...identity,program:'651bf3636e69a6059cb636d54845af17b5457b019098918c755f68392e5dbeff',
   runner:'52a41e5b7ae139c87713e5c87d1c6ff7e970e2899886afa18f48274ef29fff42',
   stats:summarize(probe.runs,names.slice(0,16)),runs:probe.runs})
 const early=JSON.parse(read('studio/location-times.json'))
 assert.deepEqual(early,{...identity,program:'357dce3906aee4128e18cfead2d2a5c73b52d5b93020789807a031ebab903725',
   runner:'b722d28a511e4efb130aee7a5e7c23f6bdbf1747dc956854c0e8088946a69461',
   stats:summarize(early.runs,names.slice(0,16)),runs:early.runs})
 const prior=JSON.parse(read('studio/interface-times.json'))
 assert.deepEqual(prior,{...identity,program:'c4cbf1afe1cfbc0fb754529992017c985b3c47fc16f7fa131ebc37b3fac1380a',
   runner:'73c12c28562b21f36ce1717a798cf07d8fd6ded88f0db09235cb520a584b20ed',
   stats:summarize(prior.runs,names.slice(0,13)),runs:prior.runs})
 const recorded=JSON.parse(read('studio/tolerance-times.json'))
 assert.deepEqual(recorded,{...identity,program:'c7d9664164f21106f5da78d3f810f57a9ce24e3b0d836f121ef1476a8784d40c',
   runner:'befc4730d4c7f6164eaa627ba1b1c5a53786da99c91b78bacf9c7479246aa3d8',
   stats:summarize(recorded.runs,names.slice(0,11)),runs:recorded.runs})
 const baseline=JSON.parse(read('studio/pair-times.json'))
 assert.deepEqual(baseline,{...identity,program:'7255617a60ee3ae54257bdda87661e44d598a6ba3fc31e59585067176bc4fc45',
   runner:'8c19c43110f0d7a353806da8da3ed36d3b75b790f9456a335e39b6ed05af0909',
   stats:summarize(baseline.runs,names.slice(0,11)),runs:baseline.runs})
 const previous=JSON.parse(read('studio/action-times.json'))
 assert.deepEqual(previous,{...identity,program:'eed66c37255336a9e40306d2481bb4f2292dcdf14782abefe67f519110aeb370',
   runner:'247d69f9f44bac6ee4be6d9d4ac42c40097bae8d3a3d29f0ab40e7fbb51dd7d4',
   stats:summarize(previous.runs,names.slice(0,9)),runs:previous.runs})
}
if(mode==='--record')fs.writeFileSync(path.join(home,file),JSON.stringify(out)+'\n',{flag:'wx'})
console.log(JSON.stringify(summary))
