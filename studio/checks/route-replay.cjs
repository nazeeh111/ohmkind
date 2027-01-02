'use strict'
// Drive the actual import, fit, assignment, note, undo and stale-edit
// actions. The cases are built from saved simulator voltages in route-replay.py.
const api=require('../api.cjs'),x=api.DockBG,assert=require('node:assert/strict')
const lines=require('node:readline').createInterface({input:process.stdin,crlfDelay:Infinity})
lines.on('line',line=>{
 const {circuit,output,files,phone}=JSON.parse(line)
 const u=x.fresh(api.start()),session=()=>x.fxSession(u)
 u.compact=u.narrow=phone
 let clicks=0
 const act=(...ids)=>ids.reduce((_,k)=>{clicks++;return x.action(u,k)},null)
 const show=()=>{
   const s=x.render(u)
   assert(!/\bNaN\b|Infinity|undefined/.test(s))
   return s
 }
 act('tone:desk')
 const reader=session()
 reader.tone.text=files[0]
 act('tone:fit','tone:match')
 u.outNode=output
 x.importData(u,circuit,'plan.cir')
 act('confirm-file')
 const v=session(),original=JSON.stringify(v.board)
 assert(v&&v!==reader&&v.tone.answer)
 act('tone:locate')
 for(const text of files.slice(1)){
   assert(show().includes('tone:another'))
   act('tone:another')
   session().tone.text=text
   act('tone:fit','tone:append')
 }
 const page=show(),report=JSON.parse(act('tone:savePoints').file.body)
 assert.equal(report.observations.length,files.length)
 assert(!report.physical&&!report.repairEvidence&&!report.hardwarePermit&&!report.example)
 const options=report.possibilities.map(p=>[p.node,p.reference])
 const rivals=report.counterexamples||[]
 const warning=page.includes('class="pf-risk"')
 assert.equal(warning,!!rivals.length)
 if(warning)assert(page.includes('Compare explanations'))
 const joint=x.jointReport(v.bank,report.observations)
 const kept=joint.all.flatMap(p=>p.causes.map(c=>[p.node,p.reference,c.ref]))
 let tries=0
 if(report.status==='conditional'){
   assert(page.includes('tone:reviewPoint'))
   act('tone:reviewPoint')
   for(let i=0;i<=rivals.length;i++){
      const p=i?rivals[i-1]:report.possibilities[0]
      assert(show().includes('tone:tryPoint:'+i))
      act('tone:tryPoint:'+i,'tone:applyPoint')
      assert(show().includes('fx:unassign'))
      const z=session()
      assert(z!==v&&z.rows.length===files.length&&z.rows.every(row=>row.node===p.node))
      const result=JSON.parse(act('fx:export').file.body)
      assert.deepEqual(result.probeAssumption.assignment,p)
      assert.deepEqual(result.jointDiagnosis,joint)
      assert.equal(result.status,joint.status)
      assert(!result.hardwarePermit&&!result.input.example)
      assert(result.input.notes.split('\n').every(s=>s.startsWith('ac,'+p.node+',')))
      act('fx:unassign')
      assert.equal(session(),v)
      tries++
   }
   act('tone:cancelPoint')
 }
 assert.equal(JSON.stringify(session().board),original)
 assert.equal(v.rows.length,0)
 assert.equal(v.tone.locator.captures.length,files.length)
 assert.equal(reader.tone.text,files[0])
 v.board.rev++
 assert.equal(session(),null)
 assert.throws(()=>act('tone:savePoints'))
 console.log(JSON.stringify({status:report.status,options,warning,tries,kept,joint:joint.status,actions:clicks-1,
    rivals:rivals.map(p=>[p.node,p.reference,p.ref])}))
})
