'use strict'
// Fresh station, two channel files, four order/point hypotheses. Check
// both UI decisions and archived inputs. No attachment or instrument.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const api=require('../api.cjs'),x=api.DockBG
const fresh=()=>x.fresh(api.start())
const view=u=>x.render(u),station=u=>x.fxSession(u)
const step=(u,...ids)=>ids.reduce((_,k)=>x.action(u,k),null)
const save=u=>JSON.parse(step(u,'fx:export').file.body)
const reopen=data=>{
 const u=fresh()
 x.importData(u,JSON.stringify(data),'saved.json')
 step(u,'confirm-file')
 return u
}
const u=fresh()
step(u,'tone:twins')
const original=station(u),board=JSON.stringify(original.board)
step(u,'tone:checkAll')
const v=station(u)
const m=x.jointCurrent(v),obs=v.assumed.comparison.observations
A.equal(m.status,'ambiguous')
A.equal(m.all.length,4)
A(m.refs.includes(null)&&!m.assignment)
const best=x.branchPlan(v.bank,m,obs)
A.equal(best.addedNF,470)
A.equal(best.hz,300)
A.equal(best.node,'blue')
A(best.separate&&best.modelOnly&&!best.hardwarePermit)
const bands={}
for(const delta of [47,100,220,470]){
 const t=x.branchTrial(v.bank,m,obs[0],'blue',delta)
 A.equal(t.separate,delta===470)
 A.deepEqual(t.bands.map(q=>q.reason),['R1','C1','other'])
 bands[delta]=t
}
const native=process.argv.includes('--native')
const reference=JSON.parse(require('node:child_process').execFileSync('python3',['-B',path.join(__dirname,'branch-reference.py'),...(native?['--native']:[])],{encoding:'utf8'}))
A.equal(reference.rows.length,54)
if(native)A(reference.maxErrorV!==null&&reference.maxErrorV<1e-10)
A(!reference.physical&&!reference.hardwarePermit)
for(const {scenario,addedNF,after} of reference.rows){
 const predictions=bands[addedNF].bands
 const p=predictions.find(t=>t.reason===(scenario==='gold'?'other':scenario))
 A(p&&p.low<=after&&after<=p.high)
 if(addedNF===470)A.equal(predictions.filter(t=>t.low<=after&&after<=t.high).length,1)
}
step(u,'fx:setCap:100')
A.match(view(u),/Ranges overlap/)
step(u,'fx:setCap:470','fx:simulateCap')
const played=v.assumed.played
A.equal(played.hits.length,1)
A.equal(played.hits[0].reason,'C1')
A(Math.abs(played.after-.07665874311)<1e-9)
A.equal(JSON.stringify(v.board),board)
A.equal(x.jointCurrent(v).status,'ambiguous')
A.deepEqual(save(u).jointDiagnosis,m)
step(u,'fx:repairCap')
const fix=v.assumed.repairTrial
A.deepEqual(fix.map(t=>t.beforeFit),['within','outside','outside'])
A.deepEqual(fix.map(t=>t.afterFit),['within','within','within'])
A.deepEqual(save(u).simulation.repair,fix)
step(u,'fx:clue:100')
A(!v.assumed.played&&!v.assumed.repairTrial&&!view(u).includes('jt-verdict'))
step(u,'fx:clue:reset','fx:simulateCap','fx:rewindCap')
A(!v.assumed.played)
step(u,'fx:edit')
Object.assign(v.form,{mode:'part',id:'R1',level:'10k'})
step(u,'fx:add')
A(view(u).includes('fx:undo'))
step(u,'fx:undo')
A.equal(v.rows.length,2)
A.throws(()=>step(u,'fx:undo'))
const cases=[['100','ambiguous',null,null],['220','isolated','C1',null],['150','isolated','C1','gold'],['2000','unexplained',null,null]]
const records=[]
for(const [nf,status,cause,point] of cases){
 step(u,'fx:clue:'+nf)
 const e=save(u),r=e.jointDiagnosis
 A.equal(r.status,status)
 A.equal(r.cause,cause)
 A.equal(r.assignment?.node||null,point)
 A(!e.repairEvidence&&!e.hardwarePermit)
 A.equal(e.status,status)
 A.equal(e.next,null)
 if(nf==='100'){
    A(r.refs.includes(null))
    A.deepEqual(r.all.find(t=>t.node==='blue'&&t.reference===2).causes.map(t=>t.ref),['R1'])
    A.doesNotMatch(view(u),/R1 is the only/)
 }
 if(nf==='220')A.deepEqual(r.all.filter(p=>p.causes.length).map(p=>p.node).sort(),['blue','gold'])
 const fake=structuredClone(e)
 fake.status='isolated';fake.jointDiagnosis={cause:'R1'}
 fake.probeAssumption.comparison.status='conditional'
 fake.probeAssumption.comparison.possibilities=[]
 const z=reopen(fake)
 A.deepEqual(save(z).jointDiagnosis,r)
 A(!view(z).includes('fx:simulateCap'))
 A.throws(()=>step(z,'fx:simulateCap'))
 A.throws(()=>step(z,'fx:unassign'))
 A.throws(()=>reopen({...e,probeAssumption:undefined}))
 const altered=structuredClone(e)
 altered.probeAssumption.comparison.observations[0].phase+=1
 A.throws(()=>reopen(altered))
 A.equal(JSON.stringify(v.board),board)
 records.push({nf,status,cause,point})
}
step(u,'fx:clue:reset','fx:unassign')
A.equal(station(u),original)
step(u,'tone:reviewPoint','tone:tryPoint:2','tone:applyPoint')
const trial=station(u)
const add=(z,id,value)=>{
 step(z,'fx:edit')
 Object.assign(station(z).form,{mode:'part',id,level:value})
 step(z,'fx:add')
 A(!station(z).edit)
}
add(u,'C1','100nF')
A.equal(save(u).status,'ambiguous')
A.match(view(u),/As drawn/)
const back=reopen(save(u))
add(back,'R1','22k')
A.equal(save(back).jointDiagnosis.cause,'R1')
A.equal(save(back).jointDiagnosis.assignment,null)
A.equal(save(back).probeAssumption.assignment.node,'blue')
step(back,'fx:undo')
A.equal(save(back).status,'ambiguous')
trial.board.rev++
A.equal(station(u),null)
A.throws(()=>save(u))
// Rename every net and component, change source and frequency and swap
// channels. No dependence on the built-in circuit ID or truth labels.
const renamed=api.parseBench('V4 send 0 0.71\nR37 send x 10k\nC18 x 0 100n\nR75 send y 10k\nC66 y 0 220n\n.end','unknown.cir','y')
const bank=x.fxBank(renamed)
const data=[280,880].map(h=>x.portExample(bank,h)).map(t=>({...t,input:t.output,output:t.input,db:-t.db,phase:-t.phase}))
const input=x.portStudy(bank,data).observations
const amb=x.jointReport(bank,input)
const clue=x.jointReport(bank,input,x.fxParse(renamed,'part,C18,220n').rows)
A(!clue.assignment&&clue.cause==='C18')
A(!amb.assignment&&amb.refs.includes(null))
const test=x.branchPlan(bank,amb,input)
A(test&&test.node==='x'&&test.reference===1&&test.addTo==='C18')
const ladder=x.fxBank(api.parseBench(fs.readFileSync(path.join(__dirname,'../examples/recheck/ladder.cir'),'utf8'),'ladder.cir','ear'))
A.equal(x.branchTrial(ladder,m,obs[0],'link',470),null)
const report={observations:obs.map(q=>q.hz),cases:records,additionNF:best.addedNF,hz:best.hz,
 ranges:best.bands,gapV:best.gap,virtual:played.after,repair:fix,retained:reference.rows.length,renamed:true,
 unchanged:true,reopened:cases.length,hardwarePermit:false,physical:false}
console.log(JSON.stringify(report))
