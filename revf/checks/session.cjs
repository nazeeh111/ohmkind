'use strict'
// Reopen a paused, multi-project session. Only input records and proposed
// placements can return. A summary or a verdict is never accepted from a file.
const a=require('../index.cjs'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const s=a.createF(),f=s.e.product
const press=(u,...ids)=>ids.forEach(id=>a.action(u,id))
const board=u=>a.currentE(a.practiceF(u)).s.w
const file=u=>JSON.parse(a.action(u,'f-save-shelf').body)
const reopened=(u,doc)=>{
 press(u,'f-page:open')
 a.assignField(u,'textF',JSON.stringify(doc))
 press(u,'f-open')
 A.equal(u.e.product.offer.type,'shelf')
}
press(s,'f-page:practice','e-board:map','hole:C5','e-board:assemble','e-board:inspect')
const original=board(f)
A.equal(original.placed['R1.1'],'C5')
A(original.report)
press(s,'f-channel:1','e-board:mini','e-board:place','f-page:home','f-hot:0')
a.advanceE(s,0);a.advanceE(s,150)
press(s,'f-hot:1','f-look')
a.action(s,'cursor',.72)
const firstTrace=a.traceForF(f)
const note='Keep these values. <tag> 私のテスト'
a.assignField(s,'noteF',note)
press(s,'f-page:new','f-seed:desk','f-create','f-page:replay','f-sample','f-record','f-test','f-page:home')
a.action(s,'cursor',.337)
const last=s.e.product,secondTrace=a.traceForF(last)
A(a.checkedF(last))
const exported=file(s),record={format:exported.format,checks:false,surveys:false,refused:[],views:[]}
A.equal(exported.projects.length,2)
A.equal(exported.projects[1].project.note,note)
A.equal(exported.projects[1].manual.edges.length,2)
A(!/"(?:report|measurements|calibration|observed|deviceToken|checked|evidence|live|poster|fixture|surveys)":/.test(JSON.stringify(exported)))
A(exported.projects[0].csv.includes('want'))
const t=a.createF('door')
reopened(t,exported)
const show=name=>{
 const v=a.renderScreen(t,390,true)
 A(v.buttons.some(b=>b.id==='f-resume:all'))
 A(a.renderA11y(t,v).includes('Open a project'))
 record.views.push({name,width:v.w,height:v.h})
}
show('review')
press(t,'f-resume:all')
const newest=t.e.product
A.equal(newest.at,last.at)
A.deepEqual(a.traceForF(newest),secondTrace)
A.equal(newest.scratch.length,2)
A(!a.checkedF(newest))
A.throws(()=>a.filesF(newest),/current simulation/)
press(t,'f-page:shelf','f-swap:1')
const restored=t.e.product
A.equal(restored.note,note);A.equal(restored.at,f.at)
A(restored.inside);A.deepEqual(a.traceForF(restored),firstTrace)
A.equal(restored.lane,1)
A.equal(board(restored).surface,'mini')
A.equal(Object.keys(board(restored).placed).length,1)
A(!board(restored).report)
press(t,'f-channel:0')
A.deepEqual(board(restored).placed,original.placed)
A.deepEqual(board(restored).plan.map,original.plan.map)
A(!board(restored).report)
press(t,'f-page:practice','e-board:inspect')
A.equal(board(restored).report.finding,'healthy')
A.equal(file(t).projects.length,3)
const third=a.createF()
reopened(third,exported)
press(third,'f-resume:1')
A.equal(third.e.product.d.name,'Fern friend')
A.equal(third.e.product.scratch.length,1)
const cases=[
 ['claimed pass',v=>v.projects[0].checked=true],
 ['unbound CSV',v=>v.projects[0].csv=null],
 ['bad CSV',v=>v.projects[0].csv='time_ms,A_V,B_V\n10,99,7\n20,0,1'],
 ['stale waveform',v=>v.projects[1].practice[0].observed=[]],
 ['missing lead',v=>delete v.projects[1].practice[0].plan['C1.1']],
 ['changed nets',v=>v.projects[1].practice[0].plan['C1.1']='B2'],
 ['duplicate socket',v=>v.projects[1].practice[0].placed['C1.1']='C5'],
 ['out of range',v=>v.projects[1].manual.before[0]=11],
 ['reordered input',v=>v.projects[1].manual.edges[1].at=50],
 ['angle',v=>v.projects[1].manual.angle=7],
 ['unknown layout',v=>v.projects[1].practice[1].surface='other'],
 ['unknown pose',v=>v.projects[0].at=400],
 ['unknown input',v=>v.projects[0].lane=-1],
 ['empty',v=>v.projects=[]],
 ['too large',v=>v.projects=Array(10).fill(v.projects[0])]
]
for(let [name,damage] of cases){
 const attempt=structuredClone(exported)
 damage(attempt)
 let error
 try{a.reviewFolderF(attempt)}catch(e){error=e.message}
 A(error,'Imported '+name)
 record.refused.push({name,error})
}
const limit=a.createF()
for(let i=0;i<9;i++)press(limit,'f-page:new','f-seed:door','f-create')
const full=file(limit)
A.equal(full.projects.length,9)
const empty=a.createF()
reopened(empty,full)
A(a.renderScreen(empty,390).buttons.some(b=>b.id==='f-resume:all'))
press(empty,'f-resume:all')
A.deepEqual(file(empty),full)
reopened(limit,exported)
A(!a.renderScreen(limit,360).buttons.some(b=>b.id==='f-resume:all'))
A.throws(()=>a.action(limit,'f-resume:all'),/room/)
A.equal(limit.e.product.scratch.length,8)
A.equal(record.refused.length,15)
if(process.argv.includes('--record')){
 const write=(name,value)=>fs.writeFileSync(path.join(__dirname,'..',name),JSON.stringify(value,null,2)+'\n')
 write('examples/paused-shelf.json',exported)
 write('data/session.json',record)
}
console.log('Shelf file passed. Two exact traces, manual changes, CSV, mini board, alternate C5 lead, expired checks, nine saved projects and 15 rejected variants.')
