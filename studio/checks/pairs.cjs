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
A.match(valid(u),/Independent C47/)
const next=s.duo.proposal
A(next.aim[0]<92e-9&&next.aim[1]>92e-9&&next.other[0]>190e-9&&next.other[1]<250e-9)
A.equal(x.pairNext(s,0,['part/C47'])?.part,'R17')
A(!x.pairNext(s,0,['part/C47','part/R17']))
A.deepEqual(s.pairResult.examples.map(h=>h.values),reported.answers[30].pairs)
const start=JSON.stringify(s.board)
act(u,'fx:pairPoint:3','fx:restorePart:2')
A.match(valid(u),/link at 100 Hz/)
const file=JSON.parse(act(u,'fx:export').file.body)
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
 act(z,'fx:open','fx:pairs')
}
act(z,'fx:takePair')
A.equal(restored.form.id,'C47')
restored.form.level='220nF'
act(z,'fx:add')
A(restored.duo.update.includes('At most one change'))
A(restored.answer.groups.length)
A.equal(restored.pairResult.examples.length,0)
act(z,'close','lab:tab:Assemble','lab:place')
A.equal(x.fxSession(z),null)
A.throws(()=>act(z,'fx:takePair'))
act(u,'fx:samplePair')
A.equal(s.answer.groups.length,0)
A.equal(s.pairResult.examples.length,1)
A.equal(s.rows.length,9)
A.equal(JSON.stringify(s.board),start)
A.match(valid(u),/No single change remains/)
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
const ordinary=fresh()
x.launchStation(ordinary,'passive')
act(ordinary,'fx:open','fx:list')
const clean=x.fxSession(ordinary)
clean.notes='ac,out,100,-1.445,-32.14'
act(ordinary,'fx:read','fx:pairs')
A(clean.pairResult.normalAllowed&&clean.pairResult.examples.length)
A.match(valid(ordinary),/No fault is required/)
A(JSON.parse(act(ordinary,'fx:export').file.body).twoParts.normalAllowed)
console.log(JSON.stringify({recovered:[8,11],normalWarning:true,outsideByMask:reset,dispute:31,readings:s.rows.length,skips:2,checkedPins:2,
  thresholdNanofarads:[next.aim,next.other].map(a=>a.map(y=>+(y*1e9).toFixed(2))),edited:true,tamperRecomputed:true,physical:false}))
