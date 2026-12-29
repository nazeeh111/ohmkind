'use strict'
const A=require('node:assert/strict')
const a=require('../api.cjs'),x=a.DockBG
const w=()=>x.fresh(a.start())
const send=(u,...ids)=>ids.reduce((_,id)=>x.action(u,id),null)
const tests=[]
function check(name,test){test();tests.push(name)}
function clean(u){
 const html=x.render(u)
 A.doesNotMatch(html,/\b(?:undefined|NaN|Infinity)\b/)
 return html
}
check('Match single transitions only, in both directions, and distinguish missing pulses',()=>{
 const run=(a,b,i)=>{
    const trace=[...a].map((v,j)=>({ms:10*(j+1),on:!!+v})),rows=[...b].map(want=>({want:+want}))
    return [x.edgeNear(trace,rows,i),x.measureEdges(trace,rows)]
 }
 const [early,p]=run('011','001',1)
 A.deepEqual(early,{current:20,target:30,on:true,offset:-10});A.equal(p.peak,10)
 A.deepEqual(run('110','100',1)[0],{current:30,target:20,on:false,offset:10})
 for(const [a,b,i] of [['010','000',1],['11','01',0],['0001','0101',1],['0010','0100',1],['001','000',2]])A.equal(run(a,b,i)[0],null)
 A.equal(run('001','000',2)[1].peak,null)
 const u=w(),f=x.product(u),r=a.recordResultF(f)
 A.deepEqual(x.edgeNear(r.trace,f.csv.rows,r.errors[0]),{current:970,target:1010,on:true,offset:-40})
 A.match(clean(u),/40 ms early/)
 send(u,'error');A.match(clean(u),/970 ms vs 1010 ms/)
 send(u,'mode:hands');A.doesNotMatch(clean(u),/9 of 400 samples differ|40 ms early/)
 send(u,'mode:recorded','trace:1')
 A.equal(u.focusNet,'B_OUT');A.equal(f.ref,'R2')
 const j=f.at
 send(u,'page:Schematic')
 A.equal(f.at,j);A.equal(u.focusNet,'B_OUT')
})
check('The original recording fails first, then all 17 corners match, with a separate shift study',()=>{
 const u=w(),f=x.product(u)
 send(u,'tests');u.testName='Plant trace';send(u,'add-test')
 A.match(clean(u),/0 of 17 settings/)
 const t=x.testResults(u)[0]
 A.equal(t.nominal.mismatches,9);A.equal(t.nominal.peak,40)
 A.equal(t.firstFailure.first,970)
 u.testName='PLANT TRACE';A.throws(()=>send(u,'add-test'),/different/)
 send(u,'close','fit','tests');A.match(clean(u),/Preview · 17 of 17/)
 send(u,'close','accept','review')
 const r=x.currentReview(u)
 A.equal(r.pass,true);A.equal(r.named[0].exact,17)
 const {exact,total,within10ms,allSettings,pairs,worstEdgeMs}=r.study
 A.deepEqual({exact,total,within10ms,allSettings,pairs,worstEdgeMs},{exact:271,total:425,within10ms:425,allSettings:9,pairs:25,worstEdgeMs:10})
 A.match(clean(u),/Beyond the recording/)
 A.equal(f.rev,2)
 send(u,'tests','remove-test:0')
 A(!x.currentReview(u));A(!u.tests.length)
 send(u,'restore-test','inspect-test:0')
 A.equal(u.page,'Simulate');A.equal(f.csv.label,'Plant trace')
 send(u,'review','undo');A(!x.currentReview(u));A(!x.testResults(u)[0].pass)
 send(u,'redo');A(x.testResults(u)[0].pass);A(!x.currentReview(u))
})
check('A saved recording can block packaging even when the current input passes',()=>{
 const u=w(),f=x.product(u)
 send(u,'fit','accept')
 const lines=f.csv.text.trim().split(/\r?\n/)
 const opposite=lines.map((line,i)=>i?line.slice(0,-1)+(1-Number(line.at(-1))):line).join('\n')
 x.importData(u,opposite);send(u,'confirm-file','tests','test-limit:10','add-test','close','signals','signal:0','review')
 const r=x.currentReview(u)
 A(!r.pass);A(r.results.find(q=>q.key==='target').passed);A(!r.results.find(q=>q.key==='tests').passed)
 A.equal(r.named[0].nominal.peak,null)
 A.throws(()=>send(u,'download:packet'))
 send(u,'finding:tests');A.equal(u.modal,'tests')
 send(u,'remove-test:0','review');A(x.currentReview(u).pass)
})
check('Design round trip, legacy files and strict saved test validation',()=>{
 const u=w()
 send(u,'view:copper','layer:back','tests','test-limit:10','add-test','close')
 const body=x.portable(u).body,data=JSON.parse(body)
 A.equal(data.format,'BenchGuide-design-2');A.equal(data.tests[0].limit,10)
 for(const attack of [d=>d.tests[0].passed=true,d=>d.tests.push(d.tests[0]),d=>d.tests[0].csv='time_ms',d=>d.tests[0].inputs=['unknown'],d=>d.tests[0].limit=20,d=>d.tests[0].model='free',d=>d.layer='unknown']){
    const bad=structuredClone(data);attack(bad);A.throws(()=>x.restore(bad))
 }
 x.importData(u,body);send(u,'confirm-file')
 A.equal(u.layer,'back');A.deepEqual(u.tests,data.tests);A(!x.currentReview(u))
 const old=structuredClone(data);old.format='BenchGuide-design-1';delete old.tests;delete old.layer
 A.deepEqual(x.restore(old).tests,[])
 const p=a.saveDeskBG(x.product(u));const z=JSON.parse(p.body)
 for(const layer of ['front','back']){
    z.workspace.scene=layer;x.importData(u,JSON.stringify(z));send(u,'confirm-file')
    A.equal(u.view,'copper');A.equal(u.layer,layer)
 }
})
check('Classic and designer switches retain missing wires, tests, counts and separate identities',()=>{
 for(const id of ['door','fern']){
    const u=w()
    send(u,'fit','accept','tests','add-test','close','end:J1.1')
    x.change(u,'count','52')
    a.action(u.s,'f-seed:'+id);a.action(u.s,'f-create')
    if(id==='fern'){x.synchronize(u);A.equal(u.build.count,1);A.equal(u.tests.length,0)}
    a.action(u.s,'f-swap:0');x.synchronize(u)
    A.equal(x.product(u).rev,2)
    A.equal(u.build.count,52);A.equal(u.tests.length,1)
    A.equal(x.inspect(x.product(u),u.build.wires).missing[0].name,'J1.1')
    send(u,'review');A(!x.currentReview(u).pass)
    send(u,'preset:door','accept')
    A.equal(u.build.count,1);A.equal(u.tests.length,0)
    send(u,'older:'+(u.older.length-1));A.equal(u.build.count,52);A.equal(u.tests.length,1)
 }
})
check('A preview is never a release, and later brief edits cancel the old preview',()=>{
 const u=w()
 send(u,'fit','accept','review');A(x.currentReview(u).pass)
 x.talk(u,'wait 710 ms')
 A(u.trial);A(!x.currentReview(u))
 for(const event of ['download:packet','review','download:save'])A.throws(()=>send(u,event),/Apply or discard/)
 send(u,'discard','page:Brief');x.change(u,'wait','200')
 A(!x.currentReview(u));send(u,'plan');A(u.trial)
 x.change(u,'wait','210');A(!u.trial);A.throws(()=>send(u,'accept'))
 send(u,'plan','discard')
 A.equal(u.brief.wait,180);A.equal(x.product(u).d.wait,180)
})
check('A failed second import cancels the first offer',()=>{
 const u=w()
 for(const bad of ['','{','time_ms,invalid\n10,2\n20,2','* No circuit']){
    x.importData(u,x.portable(u).body)
    A(u.imported?.project)
    A.throws(()=>x.importData(u,bad))
    A(!u.imported);A.throws(()=>send(u,'confirm-file'))
 }
})
check('Compact focus mode, guide and shortcut preferences never strand the editor',()=>{
 const u=w()
 u.compact=true;send(u,'focus','toggle-guide');A(!u.focus&&u.drawer)
 send(u,'escape');A(!u.focus&&!u.drawer)
 send(u,'toggle-guide','focus');A(!u.drawer&&u.focus)
 send(u,'escape','commands','shortcuts');A(u.noKeys);A.match(clean(u),/Enable single-key/)
})
check('A fresh visitor can open each illustrated project without replacing the design',()=>{
 const u=w(),f=x.product(u)
 for(const id of ['build','fault','device']){
    send(u,'start','story:'+id)
    const html=clean(u)
    A(html.includes('data-do="begin:'+id+'"'));A(html.includes('hs-drawing'))
    send(u,'begin:'+id)
    if(id==='device')A.equal(u.page,'Simulate')
    else{
       A.equal(x.currentLab(u).tab,id==='fault'?'Inspect':'Assemble');send(u,'lab:leave')
    }
    A.equal(x.product(u),f);A.equal(f.rev,1)
 }
})
check('Pin a timing variation as a real test, compare all 425 trials and enforce its chosen limit',()=>{
 const u=w(),f=x.product(u)
 send(u,'fit','shifts')
 const proposed=u.trial.next,report=a.currentStressBG(f)
 const bad=report.cells.findIndex(c=>c.count<17)
 const before=JSON.stringify(u.tests)
 send(u,'heat:10')
 A.equal(u.heatLimit,10);A.equal(JSON.stringify(u.tests),before)
 A.match(clean(u),/of 17 within 10 ms/)
 send(u,'heat:0')
 A.throws(()=>send(u,'shift-cell:25'))
 A.throws(()=>send(u,'heat:15'))
 A(bad>=0)
 for(let i=0;i<report.cells.length;i++){
    const c=report.cells[i]
    send(u,'shift-cell:'+i,'pin-timing:0')
    const r=x.scoreTest(proposed,u.tests[0])
    A.equal(r.exact,c.count)
    A.deepEqual(x.timingCounts(report,c),[r.exact,x.scoreTest(proposed,{...u.tests[0],limit:10}).passed])
    A.equal(r.passed,c.count)
    const rows=report.rows.filter(row=>row[0]===c.start&&row[1]===c.end)
    A.deepEqual(r.results.map(t=>t.mismatches),rows.map(t=>t[7]))
    send(u,'remove-test:0','shifts')
 }
 send(u,'shift-cell:'+bad,'pin-timing:0','close','accept','review')
 A(!x.currentReview(u).pass);A.throws(()=>send(u,'download:packet'))
 const blocked=clean(u)
 A.match(blocked,/1 needs attention/)
 A(blocked.includes('dg-blockers')&&blocked.indexOf('dg-blockers')<blocked.indexOf('dg-review-card'))
 send(u,'tests','remove-test:0','close','shifts','shift-cell:'+bad,'pin-timing:10','review')
 A(x.currentReview(u).pass);A.equal(x.currentReview(u).named[0].passed,17)
 A.equal(x.currentReview(u).study.exact,271)
})
console.log(JSON.stringify({groups:tests.length,tests,physical:false}))
