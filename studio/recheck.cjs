'use strict'
// Private stdin/stdout bridge for recheck.py. Receives only converted
// surveys. Run the same review, revision and readback paths as the browser.
const {readFileSync}=require('node:fs')
const A=require('node:assert/strict'),api=require('./api.cjs'),x=api.DockBG
function importReview(u,body,file,attach=false){
 if(attach)x.action(u,'lab:attach')
 x.importData(u,body,file)
 A.equal(u.imported?.kind,attach?'attach':'circuit','Review the converted survey format')
 x.action(u,'confirm-file')
 return x.assessedLab(x.currentLab(u))
}
function review(u,doc,i){
 const {w,facts,raw,planned,waiting}=importReview(u,JSON.stringify(doc),'survey.json',i===1)
 const pair=x.captureMap(w),m=x.diagnosticMetrics(w)
 A(planned&&!waiting&&facts.current&&w.readOnly&&facts.full&&facts.matched&&facts.netlist&&facts.timed&&pair,
    'Need an equivalent plan, a current, identified circuit and a complete matched pair.')
 A(['outside','inside'].includes(m.status),'Unusable waveform for this revision.')
 A.equal(w.observed.length,i+1,'The two revisions must belong to the same project.')
 A.equal(w.rev,doc.raw.revision,'Unexpected revision')
 A.equal(raw.capture.id,doc.raw.capture.id,'Unexpected acquisition')
 const metrics=['dc','step','db','phase']
 const checks=Object.fromEntries(metrics.map(k=>[k,{outside:m[k].outside,count:m[k].count,pass:w.report.checks[k].pass}]))
 const analysis={revision:w.rev,finding:facts.finding,response:m.status,checks,
    occupied:facts.occupied,goodContacts:facts.good,poorContacts:facts.poor,
    connected:facts.matched,identified:facts.identities,observedDeck:facts.netlist,
    channels:pair.lanes,origin:raw.origin,samples:w.report.samples,
    stepBounds:w.report.model.bounds.step,stepInterval:w.report.model.dt}
 // Scope of the conditional search is intentionally narrower than that
 // of the recorder. A diagnostic suggestion never changes the verdict.
 try{
    x.action(u,'fx:open')
    const v=x.fxSession(u)
    const result=x.fxReport(v.bank,v.rows,v.skip,v.answer)
    analysis.conditional={status:result.status,candidates:result.candidates,
       next:result.next&&{kind:result.next.kind,point:result.next.point,hz:result.next.hz},
       assumption:result.assumption,availableSweeps:v.sweeps.map(s=>s.part)}
    x.action(u,'close')
 }catch{analysis.conditional=null}
 return {w,analysis,facts}
}
function processPair(docs){
 A.equal(docs.length,2)
 const u=x.fresh(api.start())
 const a=review(u,docs[0],0),b=review(u,docs[1],1)
 A.equal(a.analysis.origin,b.analysis.origin,'Different acquisition origins')
 A.equal(a.w.d.normalized,b.w.d.normalized,'Cannot compare different circuits')
 A(b.w.rev>a.w.rev&&b.w.d.out===a.w.d.out,'Use the same output at a later revision')
 const trace=b.w.trace
 const repeated=trace?.repeat||[]
 const checks=Object.values(b.analysis.checks)
 const reproduced=a.analysis.response==='outside'&&trace?.from===a.w.rev&&trace?.to===b.w.rev&&
    ['structure','identity','dc','step','db','phase'].every(n=>repeated.includes(n))
 const ok=!!(reproduced&&b.facts.accepted&&b.analysis.response==='inside'&&checks.every(t=>t.pass))
 const body=x.action(u,'lab:save:project').file.body
 const again=x.fresh(api.start()),reopen=importReview(again,body,'repair.json')
 A.equal(reopen.w.rev,b.w.rev)
 A.equal(reopen.facts.accepted,b.facts.accepted,'Repair decision changed on reopening')
 A.deepEqual(reopen.w.observed,b.w.observed,'Unexpected evidence on reopening')
 A.deepEqual(reopen.w.trace?.repeat,trace?.repeat)
 A.deepEqual(reopen.w.report.samples,b.w.report.samples)
 return {ok,project:body,plannedDeck:a.w.d.normalized,output:a.w.d.out,
    before:a.analysis,after:b.analysis,repeated,readback:true}
}
try{
 const docs=JSON.parse(readFileSync(0,'utf8'))
 process.stdout.write(JSON.stringify(processPair(docs)))
}catch(err){
 const msg=err.code==='ERR_ASSERTION'?'The circuit, both revisions and the re-opened evidence must agree.':String(err.message||'Recorded pair rejected.').slice(0,220)
 process.stderr.write(msg+'\n')
 process.exitCode=3
}
