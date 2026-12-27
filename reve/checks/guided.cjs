'use strict'
const a=require('../index.cjs'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const log={simulated:true,placements:[],faults:[],limits:{},adaptive:[]}
const go=(s,...cmd)=>{for(const id of cmd)a.action(s,id);return s}
const exercise=(id,...cmd)=>go(a.createE(),'e-lab:'+id,...cmd)
const guarded=(s,...cmd)=>{for(const id of cmd){
 const v=a.renderScreen(s,390,true)
 A(v.buttons.some(b=>b.id===id),id+' unavailable on '+a.titleE(s))
 go(s,id)
}}
for(const id of a.idsE){
 const s=exercise(id),l=a.currentE(s)
 const next=a.focusEventsE(l)
 let n=0
 for(const i of next){
    a.action(s,'cursor',i/a.storiesE[id].n)
    const q=a.sampleE(l),m=a.momentE(l)
    A(Math.abs(q.t-i*a.storiesE[id].dt)<1e-12)
    A(m.title&&m.rows.length===3&&m.detail)
    A(!/undefined|NaN/.test(JSON.stringify(m)))
    n++
 }
 go(s,'e-menu:targets','e-apply-limits')
 const options=a.tasksForE(l);A(options[2].pass)
 log.limits[id]={defaults:options,changes:n}
 A.equal(l.check,null)
 const impossible={lamp:[800,400],key:[.1,3],heat:[26,1],tank:[25,50]}[id]
 for(const [k,v] of impossible.entries())a.assignField(s,'limit'+k,v)
 A.throws(()=>a.action(s,'e-try-limit:0'))
 a.action(s,'e-apply-limits')
 A(!a.tasksForE(l).some(q=>q.pass))
 A(a.paperE(l).includes('Personal limits'))
 const copy=a.currentE(a.restoreE(a.exportE(s)));A.deepEqual(copy.limits,impossible)
 a.assignField(s,'limit0','')
 A.throws(()=>a.action(s,'e-apply-limits'))
 go(s,'e-defaults','e-apply-limits','e-try-limit:2','e-test')
 A(l.check.pass)
 for(const board of ['guide','mini']){
    const t=exercise(id,'e-tab:build','e-board:'+board),z=a.currentE(t)
    const first=z.s.w.selected,other=board==='guide'?'E2':'E3'
    go(t,'e-board:map','hole:'+other)
    A.equal(z.s.w.placed[first],other)
    A(a.provePlan(z.s.w.d,z.s.w.plan.map))
    go(t,'e-board:assemble','e-board:inspect')
    const initial=z.s.w.rev
    A.equal(z.s.w.report.finding,'healthy')
    A.equal(a.contactMapE(z.s.w).filter(k=>k.contact==='good').length,6)
    const probes=a.probePoints(z.s.w)
    A(probes.every(site=>!Object.values(z.s.w.placed).includes(site)))
    go(t,'e-board:probes');A(z.s.probes);go(t,'e-board:probes','e-board:remove')
    A(!a.reportedE(z.s.w));A(!z.s.w.trace)
    go(t,'e-board:undo','e-board:inspect')
    A.equal(z.s.w.report.finding,'healthy')
    A(z.s.w.rev>initial)
    const unchanged=z.s.w
    go(t,'e-tab:try','e-set:1')
    if(!a.storiesE[id].plant){
       A(!a.reportedE(z.s.w));A.notEqual(z.s.w,unchanged)
       A.deepEqual(z.s.w.placed,unchanged.placed)
    }else{
       // Changing a virtual threshold only invalidates the controller's goals.
       A.equal(z.s.w,unchanged);A(a.reportedE(z.s.w))
    }
    A.equal(z.check,null)
    log.placements.push({id,board,first,other,probes})
 }
 go(s,'e-tab:build','e-board:place','e-tab:repair')
 const personal=JSON.stringify(l.s.w)
 for(const [name] of a.mysteryListE(l)){
    go(s,'e-fault:'+name)
    const q=l.issue,w=q.s.w
    const before=w.report,clue=a.cluesE(w)
    A.equal(before.finding,name)
    A(!before.checks.dc||name!=='capacitance'||before.checks.dc.pass)
    if(name==='contact'){
       A.equal(Object.keys(w.evidence.decoded.occupied).length,6)
       A.equal(a.contactMapE(w).find(q=>q.lead===before.pin).contact,'poor')
       A(!Object.keys(before.checks).length)
    }
    go(s,'e-reveal:'+clue.test)
    A.equal(q.stage,'found')
    if(name==='capacitance'){
       go(s,'e-fix:0.1','e-recheck');A.equal(q.stage,'found');A(!w.trace.accepted)
       go(s,'e-fix:1')
    }else go(s,'e-fix:apply')
    A.equal(q.stage,'edited');A(!w.evidence&&!w.trace&&!w.report)
    const t=a.restoreE(a.exportE(s))
    A.equal(a.currentE(t).issue.stage,'edited')
    go(s,'e-recheck');go(t,'e-recheck')
    A.equal(q.stage,'done');A(w.trace.accepted)
    A.deepEqual(w.trace,a.currentE(t).issue.s.w.trace)
    const sheet=JSON.parse(a.action(s,'e-repair-report').body)
    A.equal(sheet.origin,'simulated');A.equal(sheet.physicalOutputs,false)
    A(a.restoreD(sheet.project).w.trace.accepted)
    log.faults.push({id,name,test:clue.test,history:w.history})
    A.equal(JSON.stringify(l.s.w),personal)
    go(s,'e-cases')
 }
}
for(let R of [1000,2400,4700,9100,10000,12000,24000,39000,100000]){
 const d=a.parseBench('V77 input 0 1\nR22 input out '+R+'\nC89 out 0 100n ; nonpolar\n.end','Alternate')
 for(const id of ['lamp','key']){
    const l=a.labE(id,d)
    A(!a.mysteryListE(l).some(q=>q[0]==='polarity'))
    const rows=a.compareE(l)
    A(rows.some(q=>q.pass))
    log.adaptive.push({id,R,values:a.settingsE(l),accepted:rows.filter(q=>q.pass).map(q=>q.value)})
    const s=exercise(id)
    s.e.labs[id]=l
    for(let i of [0,1,2,3]){
       go(s,'e-set:'+i)
       A.equal(a.valueE(a.currentE(a.restoreE(a.exportE(s)))),a.valueE(l))
    }
 }
}
const reverse=exercise('lamp','e-tab:build','pin:R1.1','hole:A4','pin:C1.1','hole:B4','e-board:assemble','e-board:inspect')
const alt=a.currentE(reverse).s.w
A(!alt.conflict)
A.equal(alt.report.finding,'healthy')
A.equal(a.netAtE(alt,'R1.1'),'out')
A.equal(a.netAtE(alt,'R1.2'),'in')
const sites=a.probePoints(alt)
A.equal(sites[0].slice(1),alt.placed['V1.1'].slice(1))
A.equal(sites[1].slice(1),'4')
A.equal(sites[2].slice(1),alt.placed['V1.2'].slice(1))
A.equal(new Set(sites.map(h=>h.slice(1))).size,3)
const org=exercise('lamp','e-tab:build')
go(org,'pin:R1.1','hole:A4','pin:R1.2','hole:B4')
A(a.currentE(org).s.w.conflict)
go(org,'e-tab:try','e-set:2','e-tab:build')
A(a.currentE(org).s.w.conflict)
go(org,'e-board:correct','e-board:assemble','e-board:inspect')
A.equal(a.currentE(org).s.w.report.finding,'healthy')
guarded(org,'e-bench:lab','e-bench:build','e-review','e-btab:files','e-bsave:sheet')
console.log(log.placements.length,'builds,',log.faults.length,'isolated fault histories,',log.adaptive.length,'adapted labs. Custom limits, conflicts, independent contacts and probe cues passed.')
if(process.argv.includes('--record'))fs.writeFileSync(path.join(__dirname,'../data/guided.json'),JSON.stringify(log,null,2)+'\n')
