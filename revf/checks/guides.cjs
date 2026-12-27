'use strict'
// Replay both the in-scene control and the guided shortcut. Check the real
// underlying circuit, trace or evidence at each consequential transition.
const a=require('../index.cjs'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const sha=b=>crypto.createHash('sha256').update(b).digest('hex')
const root=path.resolve(__dirname,'../..')
const report={sha:sha(fs.readFileSync(path.join(root,'Ohmkind.html'))),browser:false,hardware:false,refused:[],runs:[],checks:0}
const guides=Object.keys(a.liveGuidesF)
A.equal(guides.length,9)
const book=fs.readFileSync(path.join(root,'Ohmkind-Lab.html'),'utf8')
const targets=[...book.matchAll(/href="Ohmkind.html#try-([a-z]+)"/g)].map(m=>m[1])
A.deepEqual(targets.sort(),guides.toSorted())
const fresh=(name,w)=>{
 const s=a.createF()
 s.screenHeight=w<600?780:w===1024?640:768
 A(a.startGuideF(s,'#try-'+name))
 return s
}
for(let hash of ['','#try-','#try-../open','#try-__proto__','#try-constructor','#try-REPAIR','#try-repair?file=x','#try-repair:5','#try-%63ontact','#try-\u0001','#try-f-page:files']){
 const s=a.createF(),f=s.e.product
 A(!a.startGuideF(s,hash))
 A.equal(s.e.product,f)
 A(!f.guide&&!f.checked&&!f.boards)
 report.refused.push(hash)
}
function evidence(s,id,j){
 const f=s.e.product,g=a.guideReadF(f)
 A.equal(g.name,id)
 A.equal(g.at,j)
 A(!a.checkedF(f))
 A(!s.live)
 if(id==='timer'){
    const trace=a.traceForF(f)
    if(j)A.deepEqual(a.firstTimingF(trace).map(r=>trace[r.at].ms),[510,520,670])
    if(j===2||j===3){A.equal(trace[f.at].ms,520);A.equal(trace[f.at].adc[0],1006)}
    if(j>=3)A(f.inside)
    if(j===4)A(trace[f.at].on&&trace[f.at].ms===670)
    return {time:trace[f.at].ms,inside:!!f.inside}
 }
 if(id==='shadow'){
    A.equal(f.at,51,'The original cursor must stay at 520 ms')
    const q=a.experimentF(f),times=a.trialStepsF(q).map(([i])=>q.other[i].ms)
    if(j)A.deepEqual(times,[540,640,790])
    if(j>=2)A.equal(q.other[q.at].ms,times[j-2])
    return {time:q.other[q.at].ms,times}
 }
 if(id==='response'||id==='contact'){
    const w=a.recordSourceF(s).w,info=a.benchFactsE(w)
    A.notEqual(w,s.w)
    const stale=j===(id==='contact'?1:3),fixed=j>=(id==='contact'?2:4)
    A.equal(!!info.current,!stale)
    A.equal(!!info.accepted,fixed)
    if(stale){A(!info.signals);return {expired:true}}
    if(id==='contact'){
       A.equal(w.report.graph.leads['R1.1'],'B5')
       A.equal(info.occupied,6)
       A.equal(info.poor,fixed?0:1)
       const r=w.report.graph.status['R1.1'].r
       A.equal(r.toFixed(3),fixed?'0.234':'12.404')
       A.equal(r.toPrecision(3),fixed?'0.234':'12.4')
       return {hole:'B5',r}
    }
    const v=w.report.samples.step[19]
    A.equal(v.toFixed(3),fixed?'0.637':'0.096')
    return {accepted:fixed,step1ms:v}
 }
 if(id==='probe'){
    const row=a.probeSetF(f).row
    A.equal(row.extra,[1,0,5,5][j]);A.equal(row.hz,j===3?3000:10000)
    if(j===0)A(Math.abs(row.raw.phase)>5&&row.bound.phase<5)
    if(j===2)A(Math.abs(row.tap.phase)>5)
    return {hz:row.hz,extra:row.extra,phase:row.tap.phase}
 }
 if(id==='mask'){
    const {v,item}=a.receiverInfoF(f)
    A(!item.permit&&!item.hardware)
    if(j)A(item.reason==='masked'&&Math.abs(item.node.phase)>5&&Math.abs(item.lead.phase)<5)
    if(j>=3)A.equal(v.stage,'board')
    if(j===4)A.equal(v.strip,6)
    return {node:item.node.phase,lead:item.lead.phase,path:v.strip,stage:v.stage}
 }
 if(id==='rule'){
    const q=a.lessonF(f)
    A.equal(q.compatible.length,[8,4,2,1,0][j])
    if(j===4)A.deepEqual(q.state.answers,[0,1,1,0])
    A.equal(f.rev,1)
    return {answers:q.state.answers.slice(),matches:q.compatible.length}
 }
 if(id==='placement'){
    const r=a.currentE(a.practiceF(f)).s,w=r.w
    A(a.provePlan(w.d,w.plan.map))
    if(j>=2)A.equal(w.placed['R1.1'],'C5')
    A.equal(Object.keys(w.placed).length,[0,0,1,6,6,6][j])
    if(j<4)A(!w.report)
    else A(a.benchFactsE(w).matched)
    if(j===5){
       A.equal(new Set(r.probeSites).size,3)
       A(!r.probeSites.some(q=>Object.values(w.placed).includes(q)))
    }
    return {pins:{...w.placed},checked:!!w.report,probes:r.probeSites?.slice()||[]}
 }
 if(id==='repair'){
    const q=a.challengeF(f),w=q.s.w
    A.equal(q.stage,['look','found','found','edited','found','edited','done'][j])
    if(j===0)A(w.report.checks.dc.pass&&!w.report.checks.db.pass)
    if(j===3||j===5)A(!w.report&&!w.evidence&&!a.benchFactsE(w).current)
    if(j===4)A(!w.trace.accepted)
    if(j===6)A(w.trace.accepted&&w.trace.repeat.length===6&&w.report.finding==='healthy')
    return {stage:q.stage,revision:w.rev,accepted:!!w.trace?.accepted,tests:w.trace?.repeat||[]}
 }
 throw Error('Missing criterion '+id)
}
const sizes=[320,390,800,1024,1440]
for(const width of sizes){
 const m=a.createF()
 a.action(m,'f-page:help')
 const index=a.renderScreen(m,width,true)
 A.deepEqual(index.buttons.filter(b=>b.id.startsWith('guide-link:')).map(b=>b.id.slice(11)).sort(),guides.toSorted())
 for(const id of guides){
    const s=fresh(id,width),rows=[]
    const n=a.liveGuidesF[id].steps.length
    for(let j=0;j<=n;j++){
       const f=s.e.product,g=a.guideReadF(f)
       const v=a.renderScreen(s,width,true)
       const has=k=>v.buttons.some(b=>b.id===k)
       const reader=a.renderA11y(s,v)
       A(reader.includes(g.count))
       A.equal(has('walk:next'),j<n)
       A.equal(has('walk:previous'),j>0)
       A.equal(has('walk:restart'),j===n)
       const point=evidence(s,id,j)
       rows.push(point)
       if(j===n)break
       A(v.buttons.some(b=>b.id===g.target&&b.label.startsWith('Current step.')))
       const next=sizes.indexOf(width)%2?'walk:next':g.target
       a.action(s,next)
       report.checks++
    }
    if(width===390){
       for(let j=n-1;j>=0;j--){
          a.action(s,'walk:previous')
          a.renderScreen(s,width,true)
          A.deepEqual(evidence(s,id,j),rows[j],id+' previous '+j)
       }
       a.action(s,'reader')
       A(a.renderA11y(s,a.renderScreen(s,1080,true)).includes('Step 1 of'))
       a.action(s,'reader')
    }
    const doc=JSON.stringify(a.projectF(s.e.product))
    A(!doc.includes('"guide":'))
    a.action(s,'walk:leave')
    A(!a.guideReadF(s.e.product))
    A.equal(JSON.stringify(a.projectF(s.e.product)),doc)
    report.runs.push({id,width,rows})
    const free=fresh(id,width)
    a.action(free,'f-page:rule')
    A(!free.e.product.guide)
    A.equal(free.e.product.page,'rule')
 }
 console.log(width,'all guide outcomes agree')
}
A.equal(report.checks,185)
if(process.argv.includes('--record'))fs.writeFileSync(path.join(root,'revf/data/guides.json'),JSON.stringify(report,null,2)+'\n')
console.log(report.checks,'observed transitions across',report.runs.length,'guided simulations. Previous step, reader, fresh links, free exploration and refusals verified.')
