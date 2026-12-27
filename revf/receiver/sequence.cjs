'use strict'
// Play each model from a new fixture session. The clocks below are synthetic,
// solely to exercise channel order and chronology. Never open a real device.
const a=require('../index.cjs'), {observe,doc}=require('../study/load.cjs')
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path')
const out=path.resolve(process.argv[2])
const jobs=doc(path.join(out,'jobs.json')),inputs={}
const initial={}
const result={receiverWithheld:0,contact:0,blocked:0,repaired:0,controls:0,refused:0,cases:{},errors:[]}
function record(id,q,model,index){
 const stage=q.stages[index]
 const {raw}=observe({...stage,samples:model?q.values[model]:null},id)
 if(raw.capture){
    raw.capture.serial='SIMULATION-NGSPICE'
    raw.capture.pair=q.pair
    raw.capture.blockTimes=Array.from({length:10},(_,j)=>String(Math.round(10e9*raw.revision+j*500e6)))
 }
 return {format:'BenchGuide-D-survey',title:'Simulation '+id,source:stage.source,out:'out',raw}
}
function intake(s,page){
 const bytes=Buffer.from(JSON.stringify(page))
 a.fileReadE(s,bytes,'inspection-'+page.raw.revision+'.json')
}
function change(s,page){
 a.action(s,'f-survey:edit')
 const f=a.benchFactsE(s.w)
 assert(!f.accepted&&!f.current&&!f.netlist&&!f.signals&&s.w.waitingE)
 assert.throws(()=>intake(s,page),/predate|reuse|revision|earlier|edit/i)
 assert(!a.benchFactsE(s.w).current&&s.w.waitingE)
 s.alert=''
 result.refused++
}
function entry(s){
 const w=s.w,audit=a.benchFactsE(w)
 return {rev:w.rev,finding:audit.finding,origin:audit.origin,accepted:audit.accepted,occupied:audit.occupied,
         good:audit.good,pin:w.report.pin||null,timed:audit.timed,trace:w.trace?structuredClone(w.trace):null,
         checks:Object.fromEntries(Object.entries(w.report.checks).map(([k,c])=>[k,c.pass])),
         step1msV:w.report.samples?.step[19]??null,dcV:w.report.samples?.dc[0]??null}
}
function check(id,q,model,files,log){
 const s=a.createF()
 a.action(s,'f-page:open')
 intake(s,files.contact)
 a.action(s,'f-open')
 a.action(s,'f-inspect-file')
 assert.equal(a.recordSourceF(s),s)
 let z=a.benchFactsE(s.w)
 const lead=entry(s)
 log.push(lead)
 assert.equal(lead.finding,'contact')
 assert.equal(lead.pin,q.site)
 assert(z.poor===1&&z.occupied===z.n&&z.good===z.n-1&&!z.accepted&&!z.signals&&!z.netlist)
 if(model==='restored')result.contact++
 change(s,files.contact)
 intake(s,files[model])
 const mid=entry(s)
 log.push(mid)
 z=a.benchFactsE(s.w)
 const ideal=files[model].raw.bodies.some(b=>b.kind==='E')
 assert.equal(z.timed,!ideal)
 assert.equal(s.w.report.receiver.qualified,!ideal)
 assert(z.signals&&z.matched&&z.netlist&&z.good===z.n&&z.origin==='simulated')
 if(model==='restored'){
    assert(mid.accepted&&mid.finding==='healthy'&&mid.trace.from===1)
    assert.deepEqual(mid.checks,{dc:true,step:true,db:true,phase:true})
    result.controls++
    return
 }
 assert.equal(mid.finding,'performance')
 assert(!mid.accepted&&!mid.trace.accepted&&mid.checks.dc&&!mid.checks.step&&(!mid.checks.db||!mid.checks.phase))
 result.blocked++
 change(s,files[model])
 intake(s,files.final)
 const done=entry(s)
 log.push(done)
 assert.deepEqual(done.checks,{dc:true,step:true,db:true,phase:true})
 assert(done.accepted&&done.finding==='healthy'&&done.trace.from===1&&done.trace.to===3)
 assert.deepEqual(done.trace.repeat,['structure','identity','dc','step','db','phase'])
 const rows=a.inspectionListF(s.w)
 assert.deepEqual(a.historyPairF(s.w,rows,rows[2]).map(r=>r.rev),[2,3])
 const paper=a.action(s,'e-bsave:sheet').body
 assert(paper.includes('Before edit · revision 2 to 3'))
 for(let j=1;j<=2;j++){
    const v=q.values[j===1?model:'restored'].step[19]
    assert.equal(log[j].step1msV,v)
    assert(paper.includes(v.toFixed(3)+' V'))
 }
 const file=JSON.parse(a.action(s,'e-bsave:project').body)
 assert.deepEqual(file.surveys.map(q=>q.revision),[1,2,3])
 result.repaired++
}
for(const [id,q] of Object.entries(jobs)){
 const files=inputs[id]={contact:record(id,q,null,0),large:record(id,q,'large',1),
    parallel:record(id,q,'parallel',1),restored:record(id,q,'restored',1),final:record(id,q,'restored',2)}
 // Preserve the originally submitted synthetic receiver cases. Evaluate
 // their eligibility before using the separate model-only fixture.
 initial[id]=structuredClone(files)
 if(files.contact.raw.bodies.some(b=>b.kind==='E')){
    for(const role of ['large','parallel','restored']){
       const guard=a.createF()
       a.action(guard,'f-page:open')
       intake(guard,initial[id].contact)
       a.action(guard,'f-open')
       a.action(guard,'f-inspect-file')
       a.action(guard,'f-survey:edit')
       intake(guard,initial[id][role])
       const f=a.benchFactsE(guard.w)
       assert(f.finding==='unknown'&&f.timed&&!f.accepted&&!guard.w.report.receiver.qualified)
       assert.match(guard.w.report.receiver.why,/passive circuit/)
       result.receiverWithheld++
    }
    // New simulation fixture only. Never downgrade receiver data on import.
    for(const key of ['large','parallel','restored','final']){
       const c=files[key].raw.capture
       assert.equal(files[key].raw.origin,'simulated')
       delete c.serial
       delete c.pair
       delete c.blockTimes
    }
 }
 const branch=result.cases[id]={}
 for(const model of ['restored','large','parallel']){
    const log=branch[model]=[]
    try{check(id,q,model,files,log)}
    catch(err){result.errors.push({id,model,message:err.message.slice(0,320),stage:log.length})}
 }
}
fs.writeFileSync(path.join(out,'initial.json'),JSON.stringify(initial)+'\n',{flag:'wx'})
fs.writeFileSync(path.join(out,'inputs.json'),JSON.stringify(inputs)+'\n',{flag:'wx'})
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(result)+'\n',{flag:'wx'})
