'use strict'
// Read the original files via the real file intake. Save, close and reopen both
// kinds of project, including the period between an edit and a fresh reading.
const a=require('../index.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const read=f=>fs.readFileSync(path.resolve(__dirname,f))
const six=read('../examples/inspection-6.json'),seven=read('../../reve/examples/before.json'),eight=read('../../reve/examples/after.json')
const evidence={physical:false,files:[],states:[],refused:[],noncomparable:[]}
let s
const step=(...ids)=>{for(const id of ids)a.action(s,id)}
const view=(width=390)=>a.renderScreen(s,width,true)
const has=(id)=>view().buttons.some(b=>b.id===id)
function load(bytes,name){
 s=a.createF()
 step('f-page:open')
 a.fileReadE(s,bytes,name)
 step('f-open')
 assert(has('f-inspect-file'),'Cannot inspect '+name)
 step('f-inspect-file')
 assert.equal(a.recordSourceF(s),s)
 evidence.files.push(name)
}
function refusal(label,fn){
 const before=JSON.stringify(s.w.observed),rev=s.w.rev
 assert.throws(fn,e=>{evidence.refused.push({label,reason:e.message});return e instanceof Error})
 assert.equal(s.w.rev,rev)
 assert.equal(JSON.stringify(s.w.observed),before,'Changed evidence on refusal')
 s.alert=''
}
function save(kind){return Buffer.from(a.action(s,'e-bsave:'+kind).body)}
function state(name){
 const w=a.recordSourceF(s).w,r=a.benchFactsE(w),rows=a.inspectionListF(w)
 const rec={name,revision:w.rev,finding:r.finding,current:r.current,signal:r.signals,accepted:r.accepted,revisions:rows.map(q=>q.rev)}
 evidence.states.push(rec)
 assert(!/(\bNaN\b|\bundefined\b)/.test(view().svg))
 return {r,w,rows}
}
function expire(prior,record){
 step('f-survey:edit')
 const p=state('Board edit after '+prior)
 assert(!p.r.current&&!p.r.accepted&&!p.r.signals&&!p.r.netlist)
 assert.deepEqual(p.rows,[])
 assert(!has('f-record-view:history')&&has('file-open')&&has('e-bsave:pending'))
 refusal('View expired history '+prior,()=>step('f-record-view:history'))
 refusal('Use demo in place of file '+prior,()=>step('f-survey:fresh'))
 refusal('Export old report '+prior,()=>save('sheet'))
 const pending=save('pending')
 assert.equal(JSON.parse(pending).revision,prior+1)
 load(pending,'recheck-'+(prior+1)+'.json')
 const re=state('Reopened pending '+(prior+1))
 assert(!re.r.current&&!re.r.signals&&!re.r.accepted&&!re.r.netlist)
 refusal('Resubmit prior file '+prior,()=>a.fileReadE(s,record,'old.json'))
}
load(six,'inspection-6.json')
const first=state('Poor contact')
assert.equal(first.r.finding,'contact')
assert(first.r.occupied===6&&first.r.good===5&&first.r.poor===1&&!first.r.signals&&!first.r.accepted)
assert.match(first.rows[0].contact,/R1\.1 at E9 · poor · 18\.5 Ω/)
assert(!has('f-record-view:signals')&&!has('e-bsave:observed'))
expire(6,six)
a.fileReadE(s,seven,'before.json')
const mid=state('Contact restored, slow response')
assert.equal(mid.r.finding,'performance')
assert(mid.r.signals&&!mid.r.accepted&&mid.r.good===6)
assert.deepEqual(mid.rows[1].results,['Pass','Fail','Fail','Fail'])
assert.equal(mid.rows[1].point,'0.096 V')
step('f-fit-evidence')
assert.match(view().svg,/988 nF/)
const project7=save('project')
load(project7,'inspection-7.json')
assert.deepEqual(state('Reopened inspection 7').rows,mid.rows)
expire(7,seven)
refusal('Skip back two revisions',()=>a.fileReadE(s,six,'six.json'))
step('f-series:case','f-survey:edit','f-survey:fresh','f-survey:edit','f-survey:fresh')
const replay=state('Separate three-record example')
assert(replay.r.accepted)
assert.equal(s.e.product.recordView,'history')
step('f-series:bench')
assert(!state('Returned to pending file').r.current)
a.fileReadE(s,eight,'after.json')
const current=state('Full functional check')
assert(current.r.accepted&&current.r.signals&&current.r.netlist)
assert.deepEqual(current.rows,replay.rows)
assert.deepEqual(current.rows.map(t=>[t.rev,t.point,t.current]),[[6,'—',false],[7,'0.096 V',false],[8,'0.637 V',true]])
assert.deepEqual(current.rows.at(-1).results,Array(4).fill('Pass'))
assert.equal(current.w.trace.from,6)
assert.equal(a.earlierSurveyF(current.w).revision,7)
const project8=save('project'),paper=save('sheet').toString()
assert.deepEqual(JSON.parse(project8).surveys.map(t=>t.revision),[6,7,8])
load(project8,'inspection-8.json')
const saved=state('Reopened accepted file')
assert.deepEqual(saved.rows,current.rows)
step('f-record-view:history')
for(const rev of [6,7,8]){
 step('f-revision:'+rev)
 const display=view()
 assert.match(display.svg,rev===6?/No usable waveform/:rev===7?/0\.096 V/:/0\.637 V/)
 assert.match(a.renderA11y(s,display),/Inspection history/)
 assert.deepEqual(JSON.parse(save('project')),JSON.parse(project8))
 assert.equal(save('sheet').toString(),paper)
 assert.equal(s.w.rev,8)
 assert(a.benchFactsE(s.w).accepted)
}
refusal('Jump to unknown revision',()=>step('f-revision:10'))
for(const needle of ['Inspection history','18.5 Ω','Before edit · revision 7 to 8','0.096 V','0.637 V'])assert(paper.includes(needle),needle)
assert(!paper.includes('No earlier response'))
const z=s.w
assert(a.comparableCaptureF(z,z.observed[1]))
const rows=a.inspectionListF(z)
assert.deepEqual(a.historyPairF(z,rows,rows[1]).map(q=>q.rev),[7,8])
assert.deepEqual(a.historyPairF(z,rows,rows[2]).map(q=>q.rev),[7,8])
assert.deepEqual(a.historyPairF(z,rows,rows[0]).map(q=>q.rev),[6])
assert(!a.comparableCaptureF(z,z.observed[0]))
for(const [key,mutate] of Object.entries({
 serial:r=>r.capture.serial+='-other',pair:r=>r.capture.pair.reverse(),profile:r=>r.capture.profile+='-other',
 timing:r=>r.dt*=2,fixture:r=>r.fixture+='-other',origin:r=>r.origin='other',
 ...Object.fromEntries(['series','rin','cin','stray'].map(k=>[k,r=>r.load[k]+=1e-9*Math.max(1,r.load[k])]))
})){
 const raw=structuredClone(z.observed[1])
 mutate(raw)
 const other={...z,observed:[z.observed[0],raw,z.observed[2]]}
 assert(!a.comparableCaptureF(other,raw),key)
 assert.deepEqual(a.historyPairF(other,rows,rows[1]).map(q=>q.rev),[7],key)
 evidence.noncomparable.push(key)
}
evidence.inspections=saved.rows.map(({scope,...r})=>r)
evidence.firstFailure=z.trace.from
evidence.compared=[a.earlierSurveyF(z).revision,z.rev]
if(process.argv.includes('--record'))fs.writeFileSync(path.join(__dirname,'../data/inspection-history.json'),JSON.stringify(evidence,null,2)+'\n')
console.log(evidence.states.length+' states, '+evidence.files.length+' file opens, '+evidence.refused.length+' refusals, '+evidence.noncomparable.length+' comparison guards. Original failure 6, adjacent response 7 to 8.')
