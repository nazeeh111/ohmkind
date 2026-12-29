'use strict'
// Verify the enlarged sockets with the same placement and survey engines.
const A=require('node:assert/strict'),a=require('../api.cjs'),x=a.DockBG
const create=id=>{const u=x.fresh(a.start());x.launchStation(u,id);return u}
const act=(u,...ops)=>ops.forEach(id=>x.action(u,'lab:'+id))
const info=u=>x.assessedLab(x.currentLab(u))
const detail=u=>x.stripContext(info(u))
const checks=[]
const test=(name,fn)=>{fn();checks.push(name)}
let choices=0,alternates=0
test('A different first socket carries the next lead to the same row',()=>{
 const u=create('passive')
 act(u,'tab:Assemble','place','place','strip')
 const {w}=info(u)
 const before=detail(u)
 A.deepEqual(before.cells.map(c=>c.socket),['A7','B7','C7','D7','E7'])
 A.equal(before.cells[1].pin,'R1.2')
 A.equal(before.cells[3].kind,'suggested')
 A.equal(before.cells[4].action,'socket')
 A.equal(w.selected,'C1.1')
 A.throws(()=>act(u,'stripPick:C8'))
 act(u,'stripPick:E7')
 A.equal(w.placed['C1.1'],'E7');A.equal(detail(u).site,'E9')
 A.equal(detail(u).heading,'C1.2 · Negative −')
 A.equal(a.provePlan(w.d,w.plan.map),true)
 act(u,'stripPick:E9','fill','probes')
 A.equal(detail(u),null)
 act(u,'probes','inspect','select:C1.1','strip')
 A.equal(detail(u).n,7)
 A.equal(detail(u).observing,true)
 A.match(x.render(u),/record does not establish whether this capacitor is polarized/)
 A.doesNotMatch(x.render(u),/Move here|Place here/)
 const rev=w.rev
 A.throws(()=>act(u,'stripPick:D7'))
 act(u,'stripPick:B7')
 A.equal(w.selected,'R1.2');A.equal(w.rev,rev);A(info(u).facts.current)
 act(u,'tab:Assemble','select:C1.1','strip','stripPick:D7')
 A.equal(w.placed['C1.1'],'D7')
 A(!info(u).facts.current)
 act(u,'undo');A(!info(u).facts.current)
})
test('An occupied socket with high resistance is not reported as a good contact',()=>{
 const u=create('case')
 act(u,'strip')
 const {w}=info(u),v=detail(u),site=v.cells.find(c=>c.socket==='E9')
 A.equal(site.pin,'R1.1');A.equal(site.kind,'poor')
 A.match(site.detail,/18\.5/)
 const old=w.placed
 w.placed={'R1.1':'C3'}
 A.equal(detail(u).site,'E9')
 w.placed=old
 const h=w.report.assignment?.status
 if(h){w.report.assignment.status='unresolved';A.equal(detail(u),null);w.report.assignment.status=h}
 act(u,'edited')
 A.equal(detail(u),null);A.doesNotMatch(x.render(u),/sr-cell|18\.5 Ω/)
 act(u,'newscan','tab:Inspect','select:R1.1','strip')
 A.equal(detail(u).cells.find(c=>c.pin==='R1.1').kind,'good')
 act(u,'viz:measured')
 A.equal(detail(u),null)
})
test('Every offered placement on the supplied circuits preserves electrical equivalence',()=>{
 for(const id of ['passive','active','multistage','coil']){
    const template=create(id)
    const {w}=info(template)
    for(const key of w.plan.keys){
       act(template,'tab:Assemble','select:'+key)
       for(const cell of detail(template).cells){
          if(cell.action!=='socket')continue
          const u=create(id)
          act(u,'tab:Assemble','select:'+key,'strip','stripPick:'+cell.socket)
          const {w:xw}=info(u)
          A(!xw.conflict)
          A.equal(xw.placed[key],cell.socket)
          A(a.provePlan(xw.d,xw.plan.map))
          for(const k of w.plan.keys)A.equal(xw.plan.map[k].slice(1),w.plan.map[k].slice(1))
          A(!info(u).facts.current)
          choices++;if(cell.kind==='alternate')alternates++
       }
    }
 }
 A(choices>=140&&alternates>=100)
})
test('Uncertain optical evidence does not display a known lead or location',()=>{
 const u=create('case')
 const {w}=info(u)
 const decoded=w.evidence.decoded
 decoded.uncertain=[...(decoded.uncertain||[]),'A9']
 const c=detail(u).cells.find(c=>c.socket==='A9')
 A.equal(c.kind,'uncertain');A.equal(c.pin,null)
 A.equal(c.action,'')
 decoded.uncertain.push('E9');A.equal(detail(u),null)
})
console.log(JSON.stringify({checks,choices,alternates,physical:false}))
