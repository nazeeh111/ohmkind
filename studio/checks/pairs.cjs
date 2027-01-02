'use strict'
// Exercise the actual UI actions and compiled reader, without hardware.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const api=require('../api.cjs'),x=api.DockBG
const fresh=()=>x.fresh(api.start()),act=(u,...ids)=>ids.reduce((a,k)=>x.action(u,k),null)
const valid=u=>{const h=x.render(u);A(!/\bNaN\b|undefined|Infinity/.test(h));return h}
const reported=require('../pair-rows.json')
const read=n=>fs.readFileSync(path.join(__dirname,'../examples/recheck',n),'utf8')
const old=reported.cases[30]
A.equal(old.family,'ladder')
A.equal(read('ladder.txt').trim(),old.notes)
const styles=fs.readFileSync(path.join(__dirname,'../design/fault.css'),'utf8')
// Applying the plot dimensions to nested button icons squeezed every
// character of Previous and Next onto its own line on a real screen.
A.doesNotMatch(styles,/\.fr-plot\s+svg\b/)
A.match(styles,/\.fr-plot>svg\{[^}]*width:100%/)
const u=fresh()
act(u,'fx:balance')
const v=x.fxSession(u)
const original=JSON.stringify(v.board)
A.equal(v.pairResult.examples.length,1)
A.equal(v.answer.status,'unexplained')
A.deepEqual(v.pairResult.conflict,{lines:[2,4],revisit:[4]})
const reset=[]
for(let mask=0;mask<4;mask++){
 act(u,'fx:restorePart:'+mask)
 const fit=x.pairPreview(v.bank,v.rows,v.pairResult.examples[0].values,mask)
 reset.push(fit.outside)
 valid(u)
 A.equal(JSON.stringify(v.board),original)
}
A.deepEqual(reset,[0,2,2,0])
A.throws(()=>act(u,'fx:restorePart:4'))
A.throws(()=>act(u,'fx:pairPoint:3'))
A.throws(()=>act(u,'fx:choosePair:1'))
A.equal(v.duo.proposal.part,'C1')
act(u,'fx:passPair')
A.match(valid(u),/No clear separation/)
A(!v.duo.proposal)
act(u,'fx:returnPoints')
valid(u)
A.equal(v.duo.proposal.part,'C1')
act(u,'fx:dispute')
const s=x.fxSession(u)
A.notEqual(s,v)
A.equal(s.notes,old.notes)
A.equal(s.answer.status,'isolated')
A.equal(s.answer.groups[0].ref,'R17')
const comparison=valid(u)
A.match(comparison,/Independent C47/)
A(comparison.indexOf('Independent C47')<comparison.indexOf('fr-plot'))
A.equal(comparison.match(/class="pr-track"/g).length,2)
A(!comparison.includes('<em style="left:'))
const next=s.duo.proposal
A(next.aim[0]<92e-9&&next.aim[1]>92e-9&&next.other[0]>190e-9&&next.other[1]<250e-9)
A.equal(x.pairNext(s,0,['part/C47'])?.part,'R17')
A(!x.pairNext(s,0,['part/C47','part/R17']))
A.deepEqual(s.pairResult.examples.map(h=>h.values),reported.answers[30].pairs)
const start=JSON.stringify(s.board)
act(u,'fx:pairPoint:3','fx:restorePart:2')
A.match(valid(u),/link at 100 Hz/)
A(!u.fxJump)
const file=JSON.parse(act(u,'fx:export').file.body)
A.throws(()=>act(u,'fx:resume'))
A.throws(()=>act(u,'fx:samplePair:other'))
act(u,'fx:samplePair:marked')
A.match(valid(u),/R17 alone still fits/)
A.equal(s.pairResult.examples.length,0)
A.equal(s.rows.length,9)
A.match(s.saved,/part,C47,220nF$/)
A.equal((valid(u).match(/<em style="left:/g)||[]).length,2)
act(u,'fx:undoPair')
A.equal(s.saved,old.notes)
A.deepEqual(JSON.parse(act(u,'fx:export').file.body),file)
A.match(valid(u),/Try 92 nF/)
act(u,'fx:takePair')
s.form.level='150nF'
act(u,'fx:add')
A.match(valid(u),/outside both earlier ranges/)
A(!valid(u).includes('Try 92 nF'))
act(u,'fx:undoPair')
A.deepEqual(JSON.parse(act(u,'fx:export').file.body),file)
valid(u)
A.throws(()=>act(u,'fx:undoPair'))
A(!file.hardwarePermit&&!file.repairEvidence&&!file.twoParts.exhaustive)
file.twoParts.examples[0].values.R17=10
file.twoParts.examples.push({values:{R17:0,C47:0}})
file.status='nominal'
const z=fresh()
x.importData(z,JSON.stringify(file),'notes.json');act(z,'confirm-file')
const restored=x.fxSession(z)
A.equal(restored.answer.status,'isolated')
A.deepEqual(restored.duo,{index:0,mask:2,signal:3})
A.equal(restored.pairResult.examples.length,1)
A(restored.pairResult.examples[0].values.R17>900)
A.throws(()=>act(z,'fx:samplePair'))
A(!x.assessedLab(x.currentLab(z)).facts.current)
const a=valid(z)
for(const [pin,expected] of [['R17.1','B3'],['C47.1','A5']]){
 A(a.includes(expected))
 const k=pin.startsWith('R')?0:1
 act(z,'fx:locatePair:'+k)
 A.equal(restored.board.selected,pin)
 A.equal(restored.board.plan.map[pin],expected)
 A.match(valid(z),/Back to comparison/)
 act(z,'fx:resume')
 A.match(valid(z),/link at 100 Hz/)
 A.equal(restored.duo.mask,2)
 A.equal(restored.duo.signal,3)
 A.equal(restored.fromBoard,null)
 A.throws(()=>act(z,'fx:resume'))
}
act(z,'fx:takePair')
A.equal(restored.form.id,'C47')
restored.form.level='220nF'
act(z,'fx:add')
A(restored.duo.update.includes('At most one change'))
A(restored.answer.groups.length)
A.equal(restored.pairResult.examples.length,0)
act(z,'fx:undoPair')
A.match(valid(z),/link at 100 Hz/)
act(z,'fx:locatePair:0','lab:place')
A.doesNotMatch(valid(z),/Back to comparison/)
A.throws(()=>act(z,'fx:resume'))
A.equal(x.fxSession(z),null)
A.throws(()=>act(z,'fx:takePair'))
act(u,'fx:samplePair')
A.equal(s.answer.groups.length,0)
A.equal(s.pairResult.examples.length,1)
A.equal(s.rows.length,9)
A.equal(JSON.stringify(s.board),start)
const checked=valid(u)
A.match(checked,/No single change remains/)
A.match(checked,/Back to 8 readings/)
A.match(checked,/>92 nF</)
A.equal((checked.match(/<em style="left:/g)||[]).length,2)
A.throws(()=>act(u,'fx:samplePair'))
const net=api.parseBench(read('ladder.cir'),'ladder.cir','ear')
function compare(notes){
 const {bank,rows}=x.fxParse(net,notes)
 const answer=x.fxAnalyze(bank,rows)
 return x.pairStudy(bank,rows,answer)
}
const blocked=compare('part,R17,1k\npart,C47,470n')
A(blocked.screened&&!blocked.examples.length)
const bad=compare('dc,link,-2\ndc,ear,3\npart,R17,1k\npart,C47,470n')
A(!bad.examples.length&&!bad.conflict.revisit.length)
A.equal(bad.conflict.lines.length,1)
const bySignal=compare('dc,ear,1\nvolts,link,100,.0005,-20')
A(bySignal.screened&&!bySignal.examples.length)
const h=api.parseBench('V1 tap 0 1\nR2 tap ear 1meg\nC4 ear 0 450p\n.end','weak.cir','ear')
const weak=x.fxParse(h,'dc,ear,.6')
A(x.pairStudy(weak.bank,weak.rows).screened)
const rejected=x.readingPlan({...weak,answer:x.fxAnalyze(weak.bank,weak.rows),pairResult:x.pairTolerance(weak.bank,weak.rows)})
A(rejected.screened&&!rejected.steps.length)
// The reference band can dip below 1 mV even when the stored sample is
// much larger. Suppress advice, keep all input lines and identify the point.
const noGo=x.fxReport(weak.bank,weak.rows)
A.equal(noGo.review.why,'impedance')
A.equal(noGo.next,null)
const cases=require('../reading-rows.json').cases
const twins=cases.filter(t=>t.family==='twin')
A.equal(twins.length,4)
for(const row of twins){
 const station=fresh()
 station.outNode='tail'
 x.importData(station,'V09 tap 0 .83\nR61 tap mid 3300\nR28 mid tail 3300\nC24 mid 0 94n\nC52 tap side 47n\nC37 side tail 47n\nR46 side 0 1650\n.end','twin.cir')
 act(station,'confirm-file','fx:open','fx:list')
 const current=x.fxSession(station),notes=row.fixed.notes.join('\n')
 current.notes=notes
 act(station,'fx:read')
 A.match(valid(station),/Review line 2 · tail · 1 kHz/)
 const report=JSON.parse(act(station,'fx:export').file.body)
 A.equal(report.status,'review')
 A(!report.next&&!report.candidates.length)
 A.equal(report.review.why,'level')
 A.equal(report.input.notes,notes)
 act(station,'fx:blocked')
 A.equal(station.fxLine,2)
 A.equal(current.notes,notes)
 act(station,'fx:cancel','fx:blocked')
 current.notes=row.extended.notes.join('\n')
 act(station,'fx:read','fx:overview')
 A(!current.review)
 A.equal(current.duo.plan.result.names.length,row.extended.steps.at(-1).candidates.length)
 valid(station)
}
const timed=fresh()
x.launchStation(timed,'ad2')
act(timed,'fx:open')
A.throws(()=>act(timed,'fx:pairs'))
A(!x.fxSession(timed).pairResult)

// An ordinary value is allowed when the indicated interval intersects
// tolerance, including when the indication excludes the marking itself.
// Check agreement of all points, the displayed warning and file re-open.
const held=require('../adaptive-rows.json')
const examples=[
 [8,'link','V09 tap 0 .44\nL73 tap link .022\nR25 link 0 270\nR15 link desk 180\nC46 desk 0 470n\n.end','L73'],
 [11,'read','V09 tap 0 .52\nR45 tap entry 4700\nR50 entry 0 18000\nC17 entry 0 68n\nE06 gain 0 entry 0 -1.2\nR37 gain read 2200\nC29 read 0 56n\n.end','C17']
]
for(const [trial,node,deck,ref] of examples){
 const user=fresh(),row=held.traces[trial-1]
 user.outNode=node
 x.importData(user,deck,'circuit.cir')
 act(user,'confirm-file','fx:open','fx:list')
 const s=x.fxSession(user)
 s.notes=row.notes.join('\n')
 act(user,'fx:read','fx:pairs')
 const opened=valid(user)
 A.equal(s.bank.d.out,node)
 A.match(opened,/Within tolerance and the independent reading/)
 const before=x.pairStudy(s.bank,s.rows,s.answer)
 A.equal(before.examples.length,0)
 const fit=s.pairResult.examples.find(e=>row.changed.join('/')===Object.keys(e.values).sort().join('/'))
 A(fit)
 const value=fit.neighbors[ref],observed=s.rows.find(r=>r.part===ref)
 const marked=s.bank.parts.find(p=>p.ref===ref)
 A(value>=observed.low&&value<=observed.high)
 A(!(marked.value>=observed.low&&marked.value<=observed.high))
 A(Math.abs(value/marked.value-1)<=marked.tol)
 const index=s.pairResult.examples.indexOf(fit)
 act(user,'fx:choosePair:'+index)
 const projected=x.pairPreview(s.bank,s.rows,fit.values,0,fit.neighbors)
 for(const {before,after} of projected.checks){
    if(!before.hz)A(Math.abs(after.volts-before.volts)<=.02)
    else{
       A(Math.abs(20*Math.log10(after.volts/before.volts))<=.5)
       A(Math.abs((after.deg-before.deg+540)%360-180)<=5)
    }
 }
 const again=JSON.parse(act(user,'fx:export').file.body)
 again.twoParts.examples[index].neighbors[ref]=9
 const other=fresh()
 x.importData(other,JSON.stringify(again),'tampered.json');act(other,'confirm-file')
 const over=x.fxSession(other)
 A.equal(over.pairResult.examples[over.duo.index].neighbors[ref],value)
 A(!x.assessedLab(x.currentLab(other)).facts.current)
}
// Enumerate every pair of available observations independently from the
// planner. Treat exact ties at the edges as overlap and count each pair once.
function auditPlan(v,skip=[]){
 const plan=x.readingPlan(v,skip),offers=x.readingOffers(v,skip)
 const first=offers.some(p=>!p.part)?offers.filter(p=>!p.part):offers
 const split=t=>{
    const rows=t.ranges,pairs=[]
    A.equal(rows.length,plan.names.length)
    if(!t.part){
       A(t.screen.ohms<=100000.01&&t.screen.volts>=0)
       A(!v.rows.some(q=>q.hz===t.hz&&q.node===t.node))
    }else A(!v.rows.some(q=>q.part===t.part))
    let overlap=0
    for(const val of rows.flat()){
       A(Number.isFinite(val))
       overlap=Math.max(overlap,rows.filter(([a,b])=>val>=a&&val<=b).length)
    }
    A.equal(t.worst,overlap)
    for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
       const [a,b]=rows[i],[l,h]=rows[j]
       A(b>=a&&h>=l)
       const padding=Math.max(1e-16,...[a,b,l,h].map(Math.abs))*1e-5
       if(b+padding<l||h+padding<a)pairs.push(i+'-'+j)
    }
    A.deepEqual(pairs,t.apart.map(([a,b])=>a+'-'+b).sort((a,b)=>pairs.indexOf(a)-pairs.indexOf(b)))
    return pairs
 }
 const pairs=new Map(offers.map(t=>[t,split(t)]))
 let most=0
 for(const a of first)for(const b of offers)most=Math.max(most,new Set([...pairs.get(a),...pairs.get(b)]).size)
 A.equal(plan.separated,most)
 A.equal(new Set(plan.steps.flatMap(split)).size,most)
 A(plan.steps.length<=2&&!plan.hardwarePermit&&!plan.exhaustive)
 A(!plan.steps[0]?.part||!offers.some(t=>!t.part))
 A(plan.steps.every(t=>!skip.includes(t.part?'part/'+t.part:'net/'+t.node)))
 return plan
}
const walk=fresh()
act(walk,'fx:choose')
const w=x.fxSession(walk)
A.equal(w.rows.length,1)
A.equal(w.notes,old.notes.split('\n')[1])
const full=auditPlan(w)
A.equal(full.names.length,9)
A.deepEqual(full.common,[])
A.equal(full.steps[0].node,'link')
A.equal(full.steps[0].hz,3000)
A.equal(full.steps[0].apart.length,22)
A.equal(full.steps[0].worst,4)
A.deepEqual([full.separated,full.total],[31,36])
A.deepEqual(full,w.duo.plan.result)
// Maps are projections. Neither inspecting a pin nor changing a hole
// may write into the build, notes, evidence, or exported reading plan.
const beforeMap=JSON.stringify(w.board),firstPlan=act(walk,'fx:export').file.body
const link=x.readingSites(w,full.steps[0]),ear=x.readingSites(w,{node:'ear'})
A.deepEqual(link.rows[0].available,['C5','E5'])
A.deepEqual(ear.rows[0].available,['C7','E7'])
A(ear.rows[0].blocked.includes('A7'))
A.deepEqual(link.rows.map(r=>r.available[0]),['C5','A3','C9'])
A.deepEqual(x.readingSites(w,{part:'C47'}).rows.map(r=>r.available[0]),['A5','A9'])
for(const board of [{conflict:true},{report:{}},{evidence:{}},{observed:[{}]},{readOnly:true},{d:{...w.board.d,modelOnly:true}}]){
   for(const p of [full.steps[0],{part:'C47'}])A.equal(x.readingSites({...w,board:{...w.board,...board}},p),null)
}
A.throws(()=>act(walk,'fx:spot:C5'))
act(walk,'fx:showMap','fx:spot:E5')
for(const hole of ['A5','A7','C7','A3','B5','A9'])A.throws(()=>act(walk,'fx:spot:'+hole))
A.equal(firstPlan,act(walk,'fx:export').file.body)
A.equal(JSON.stringify(w.board),beforeMap)
act(walk,'fx:bands')
{
 const manual=fresh()
 act(manual,'fx:choose','fx:usePoint')
 const z=x.fxSession(manual),draft=z.saved
 for(const [hz,level,phase] of [['3 kHz','0.5058 dB','−54.66°'],['3 kHz','505 m','−54.66°'],
                               ['3 MHz','505 mV','−54.66°'],['3 kHz','505 mV','−54.66ms']]){
    Object.assign(z.form,{hz,level,phase})
    act(manual,'fx:add')
    A(z.edit&&z.error&&z.form.level===level)
    A.equal(z.rows.length,1)
    A.equal(z.saved,draft)
    A.equal(z.notes,draft)
 }
 Object.assign(z.form,{hz:'3 kHz',level:'505879.102369 µV',phase:'−54.6588054475°'})
 act(manual,'fx:add')
 A(!z.edit&&z.rows.length===2)
 A(Math.abs(z.rows[1].volts-.505879102369)<1e-12)
 A.deepEqual(z.duo.plan.result.common,['R17'])
}
const skipped=auditPlan(w,['net/link'])
const both=auditPlan(w,['net/link','net/ear'])
A(both.steps.length&&both.steps.every(t=>t.part))
const none=auditPlan(w,['net/link','net/ear',...w.bank.parts.map(p=>'part/'+p.ref)])
A.deepEqual(none.steps,[])
A.match(valid(walk),/922.6 mV/)
act(walk,'fx:exclude')
A.deepEqual(w.duo.plan.result,skipped)
act(walk,'fx:unskip','fx:switchPoint:1')
const saved=JSON.parse(act(walk,'fx:export').file.body)
A.equal(saved.input.pairView.plan.index,1)
A.deepEqual(saved.readingPlan,full)
saved.readingPlan.steps[0].ranges[0]=[-99,-50]
saved.readingPlan.steps[0].hz=0
saved.readingPlan.hardwarePermit=true
saved.input.pairView.plan.skip=['net/missing']
const replayed=fresh()
x.importData(replayed,JSON.stringify(saved),'tampered.json')
act(replayed,'confirm-file')
A.deepEqual(x.fxSession(replayed).duo.plan.result,full)
A.equal(x.fxSession(replayed).duo.plan.index,1)
A.throws(()=>act(replayed,'fx:allSaved'))
act(replayed,'fx:switchPoint:0','fx:usePoint')
const rerun=x.fxSession(replayed)
A.equal(rerun.form.node,'link')
A.equal(rerun.form.hz,3000)
Object.assign(rerun.form,{level:'0.505879102369',phase:'-54.6588054475'})
act(replayed,'fx:add')
A.deepEqual(rerun.duo.plan.result.common,['R17'])
act(walk,'fx:switchPoint:0','fx:usePoint','fx:cancel')
A.deepEqual(w.duo.plan.result,full)
act(walk,'fx:reveal')
A.equal(w.rows.length,2)
A.deepEqual(w.duo.plan.result,rerun.duo.plan.result)
A.equal(w.duo.plan.result.names.length,4)
A.match(valid(walk),/R17 appears in all 4/)
act(walk,'fx:allSaved')
A.equal(w.notes,old.notes)
act(walk,'fx:samplePair')
A.match(valid(walk),/No single change remains/)
A.equal(w.rows.length,9)
A.equal(auditPlan(w).steps.length,0)
const ordinary=fresh()
x.launchStation(ordinary,'passive')
act(ordinary,'fx:open','fx:list')
const clean=x.fxSession(ordinary)
clean.notes='ac,out,100,-1.445,-32.14'
act(ordinary,'fx:read','fx:pairs')
A(clean.pairResult.normalAllowed&&clean.pairResult.examples.length)
A.match(valid(ordinary),/No fault is required/)
A(JSON.parse(act(ordinary,'fx:export').file.body).twoParts.normalAllowed)
console.log(JSON.stringify({recovered:[8,11],normalWarning:true,blockedLines:twins.length,plan:[full.names.length,full.steps[0].worst,full.separated,full.total],planReplayed:true,reversibleReadings:[92,150,220],returnToBoard:2,staleReturnBlocked:true,outsideByMask:reset,dispute:31,readings:s.rows.length,skips:2,checkedPins:2,
  thresholdNanofarads:[next.aim,next.other].map(a=>a.map(y=>+(y*1e9).toFixed(2))),edited:true,tamperRecomputed:true,physical:false}))
