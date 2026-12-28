'use strict'
// Start at the same entry point used by the installed application. Read the
// public files from disk. Nothing here obtains an instrument handle.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const a=require('../api.cjs'),x=a.DockBG
const root=path.resolve(__dirname,'../..')
const read=p=>fs.readFileSync(path.join(root,p),'utf8')
const before=read('reve/examples/before.json'),after=read('reve/examples/after.json')
let u,renders=0
const tests=[]
function check(name,test){u=x.fresh(a.start());test();tests.push(name)}
const send=(...ids)=>ids.reduce((v,id)=>x.action(u,id),null)
const task=(...ids)=>send(...ids.map(id=>'lab:'+id))
const now=()=>x.assessedLab(x.currentLab(u))
const save=kind=>task('save:'+kind).file.body
const open=(t,name='record.json')=>{x.importData(u,t,name);A.equal(u.modal,'reviewFile');send('confirm-file')}
const clean=()=>{
 const h=x.render(u).replace(/data:image\/[^"']*/g,'')
 A.doesNotMatch(h,/\b(?:NaN|undefined|Infinity)\b/)
 A.doesNotMatch(h,/<(?:iframe|script)\b|(?:src|href)="https?:/i)
 for(const [,attrs,label] of h.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)){
    A.match(attrs,/data-do=/)
    A(attrs.includes('aria-label=')||label.replace(/<[^>]*>/g,'').trim())
 }
 renders++;return h
}
const tabs=['Plan','Assemble','Inspect','Signals','Tester','History']
check('Seven example circuits, all six bench steps, three repair paths',()=>{
 for(const sample of ['case','contact','ad2','passive','active','multistage','coil']){
    task('launch:'+sample)
    const {q,facts}=now()
    A(facts.planned)
    const views=()=>{for(const t of tabs){task('tab:'+t);clean()}}
    views()
    if(q.demo){
       for(let k=0;k<(sample==='case'?2:1);k++){
          const prior=now().w.rev
          task('edited');A(now().waiting);A.equal(now().w.rev,prior+1)
          A(!now().facts.current);A(!now().facts.signals)
          for(const kind of ['survey','project','sheet','readings','observed'])A.throws(()=>save(kind))
          views()
          task('newscan');clean()
       }
       A(now().facts.accepted)
       A.throws(()=>task('edited'))
       views();task('restart');A(!now().facts.accepted)
    }else{
       task('tab:Assemble','toggle','rotate:20','flat');clean()
       task('toggle','fill','probes')
       const w=now().w
       A(now().s.probeSites.every(k=>!Object.values(w.placed).includes(k)))
       task('inspect')
       A.equal(now().facts.finding,'healthy')
       A(now().facts.matched);A.equal(now().facts.origin,'simulated')
       A(!now().facts.accepted);A(!now().facts.timed)
       views()
       A.throws(()=>task('restart'))
    }
 }
})
check('LTspice to adaptive layout, reconstructed circuit and expired placement',()=>{
 const prior=x.product(u)
 open(read('examples/passive.asc'),'passive.asc')
 A.equal(now().w.d.parts.length,3);A(!now().facts.current)
 A.throws(()=>save('observed'));A.throws(()=>task('inspect'))
 task('tab:Assemble','select:C1.1','socket:E7')
 A.equal(now().w.selected,'C1.2')
 task('socket:E9','fill','inspect')
 const {w,facts}=now()
 A.equal(w.placed['C1.1'],'E7');A.equal(w.placed['C1.2'],'E9')
 A(a.provePlan(w.d,w.plan.map));A(facts.full&&facts.matched)
 A.deepEqual([facts.occupied,facts.good,facts.identities],[6,6,3])
 A.match(save('observed'),/C1 N7 0/);A.match(save('netlist'),/C1 out 0/)
 A.notEqual(save('observed'),save('netlist'))
 A.match(save('parts'),/E7/);A.match(save('sheet'),/<!DOCTYPE html>/i)
 A.equal(JSON.parse(save('survey')).raw.revision,w.rev)
 const body=save('project')
 task('tab:Assemble','select:C1.1','remove');A(!now().facts.current)
 A.throws(()=>save('observed'));A.throws(()=>save('readings'))
 task('undo');A(!now().facts.current)
 open(body,'round-trip.json');A.equal(now().w.placed['C1.1'],'E7')
 A.equal(x.product(u),prior);A.equal(prior.rev,1)
})
check('One occupied hole has poor contact, then DC succeeds while the waveform fails',()=>{
 task('launch:case')
 const bad=now()
 A.deepEqual([bad.facts.occupied,bad.facts.good,bad.facts.poor],[6,5,1])
 A.equal(bad.facts.finding,'contact');A(!bad.facts.signals);A(!bad.facts.netlist)
 A.equal(bad.w.report.graph.leads[bad.w.selected],'E9')
 A.throws(()=>save('observed'));A.throws(()=>task('newscan'))
 task('edited','newscan')
 A.equal(now().w.rev,7);A.equal(now().facts.finding,'performance')
 const v=x.diagnosticMetrics(now().w)
 A.deepEqual([v.dc.outside,v.step.outside,v.db.outside,v.phase.outside],[0,59,7,5])
 A.equal(v.status,'outside')
 A.equal(x.prepareSignals(now().q).prior,null)
 task('edited');A(!x.prepareSignals(now().q));task('newscan')
 const q=now().q
 A.equal(now().w.rev,8);A.equal(x.diagnosticMetrics(now().w).status,'inside')
 A(now().facts.accepted)
 for(const mode of ['step','db','phase']){
    task('plot:'+mode,'peak');const z=x.prepareSignals(q)
    A.equal(z.prior.length,z.observed.length)
    A.equal(z.ref.length,mode==='step'?60:7)
    const out=save('readings').trim().split('\n')
    A.equal(out.length,z.ref.length+1)
    A.match(out[0],/recorded,previous$/)
    for(const [i,row] of out.slice(1).entries()){
       const data=row.split(',').map(Number)
       A.deepEqual(data,[z.at[i],z.ref[i],...z.bounds[i],z.observed[i],z.prior[i]])
    }
    clean()
 }
 task('tab:History');A.match(clean(),/contact/i)
})
check('Real converted example files stay separate, expire after edits and demand a newer survey',()=>{
 open(before);task('edited')
 const pending=save('pending')
 A.equal(JSON.parse(pending).revision,8)
 A.throws(()=>open(before));A(now().waiting)
 task('launch:passive');A.throws(()=>open(before))
 task('resume:file-1','attach')
 A.throws(()=>open(read('examples/multistage.cir'),'ladder.cir'))
 task('attach');open(after)
 A(now().facts.accepted);A.equal(now().w.rev,8)
 A.throws(()=>open(before));A.throws(()=>open(after))
 A(now().facts.accepted)
 u=x.fresh(a.start())
 open(pending,'pending.json')
 A(now().waiting);A.throws(()=>save('readings'))
 task('attach');open(after)
 A(now().facts.accepted);A.equal(now().w.observed.length,2)
})
check('Moved acquisition pair, wrong fixture, incomplete capture and wrong revision cannot pass',()=>{
 open(before);task('edited')
 const changes=[r=>r.capture.pair.reverse(),r=>r.fixture='another fixture',r=>r.capture.samples.step.pop(),r=>r.capture.revision--,r=>r.capture.blockTimes.reverse(),r=>r.capture.activePairs=2]
 for(const damage of changes){
    const candidate=JSON.parse(after)
    damage(candidate.raw)
    task('attach')
    A.throws(()=>open(JSON.stringify(candidate)))
    A(!u.imported);A(now().waiting);A(!now().facts.current)
 }
 task('attach');open(after);A(now().facts.accepted)
 const {raw,q}=now();raw.capture.pair.reverse()
 A.equal(x.prepareSignals(q),null);A.throws(()=>save('readings'))
})
check('Copies between bench and designer move the intended stage only, never evidence',()=>{
 const f=x.product(u)
 send('part:C2','practice','socket:E7','socket:E9','bench:assemble','bench:inspect')
 task('design');A(!now().facts.current);A.equal(now().w.placed['C1.1'],'E7')
 const key=now().q.key;task('inspect');A(now().facts.current)
 task('leave','launch:passive','moveTo:0')
 A(!u.lab.active);A.equal(f.rev,1);A.equal(u.trial.next.lanes[0].c,100)
 send('accept');A.equal(f.rev,2);A.equal(f.d.lanes[0].c,100)
 A(!x.currentReview(u));task('resume:'+key);A(now().facts.current)
 task('leave','design');A.notEqual(now().q.key,key);A(!now().facts.current)
 task('launch:multistage');A.throws(()=>task('moveTo:0'))
})
check('Repeated replanning stays portable and the 3D guide stays active between pins',()=>{
 task('launch:passive')
 for(let i=1;i<=4;i++){
    task('replan')
    const current=now(),project=save('project')
    A.equal(current.w.variant,i%2)
    const other=x.fresh(a.start())
    x.importData(other,project);x.action(other,'confirm-file')
    A.deepEqual(x.currentLab(other).core.w.plan.map,current.w.plan.map)
 }
 task('toggle','place');A(now().q.scene)
 task('tab:Assemble','fill','inspect');const wide=clean()
 A(wide.includes('lb-evidence'))
 u.narrow=u.compact=true
 task('launch:case');A(clean().includes('lb-mobile-action'))
 task('edited','newscan');A(clean().includes('viewBox="0 0 360 200"'))
})
console.log(JSON.stringify({groups:tests.length,renders,tests,physical:false}))
