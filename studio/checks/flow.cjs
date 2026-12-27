'use strict'
const A=require('node:assert/strict'),a=require('../api.cjs')
const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'../..')
const fixtures=path.join(root,'revf/examples')
const read=(name)=>fs.readFileSync(path.join(fixtures,name),'utf8')
function device(id='fern'){
 const s=a.start(id),act=(...ids)=>{let value;for(const id of ids)value=a.action(s,id);return value}
 return {s,f:s.e.product,act}
}
const tests=[]
function check(topic,fn){fn();tests.push(topic)}
check('Joined sample, designator and planned holes',()=>{
 const {f,act,s}=device()
 A.equal(f.page,'bench');A.equal(f.ref,'R1')
 const ms=a.pointNowF(f).ms
 act('bg:part:C2')
 A.equal(f.lane,1)
 for(const tab of ['device','pcb','circuit','build','code','test','pcb']){
    act('bg:tab:'+tab)
    const v=a.render(s)
    A.equal(f.ref,'C2')
    A.equal(ms,a.pointNowF(f).ms)
    A.deepEqual(a.stagePinsBG(f).map(p=>[p.id,p.net,p.role]),[['C2.1','B_OUT','Positive'],['C2.2','GND','Negative']])
    A(v.buttons.find(b=>b.id==='cursor'))
    A.match(a.renderA11y(s,v),/C2\.1/)
 }
 for(const point of s.sceneRegion.refs.slice(0,8))A.equal(a.pointCommand(s,'orbit',point.cx,point.cy),point.ref)
 const graph=s.scopeRegion
 a.action(s,'cursor',a.pointCommand(s,'cursor',graph.x+graph.w*.5,graph.y))
 A.equal(f.at,200)
 A(a.keyMove(s,'cursor','ArrowLeft'))
 A.equal(f.at,199)
})
check('Invalidation and undo do not revive expired checks',()=>{
 const {s,f,act}=device()
 const practice=a.practiceF(f)
 act('bg:part:R2')
 const other=a.practiceF(f)
 act('bg:run','bg:tab:circuit')
 A(a.checkedF(f))
 a.assignField(s,'bgValue','15 kΩ');act('bg:apply')
 A.equal(f.d.lanes[1].r,15000);A(!a.checkedF(f))
 A.notEqual(a.practiceF(f),other)
 act('bg:part:R1')
 A.equal(a.practiceF(f),practice)
 A.throws(()=>act('bg:grab:zip'),/pass|current/)
 act('bg:undo')
 A.equal(f.d.lanes[1].r,10000);A(!a.checkedF(f))
 act('bg:redo')
 A.equal(f.d.lanes[1].r,15000);A(!a.checkedF(f))
 act('bg:part:C1');a.assignField(s,'bgValue','470 nF');act('bg:apply')
 A.equal(f.d.lanes[0].c,470)
 const rev=f.rev
 for(const val of ['','1+3','5000kΩ','0 µF','<svg>','2e3','1 m','1 nanofarad']){
    a.assignField(s,'bgValue',val);A.throws(()=>act('bg:apply'));A.equal(f.rev,rev)
 }
})
check('Fit the supplied input under constraints and retest',()=>{
 const {s,f,act}=device()
 const text=read('fern-sensors.csv')
 const file=new TextEncoder().encode(text)
 act('f-page:open')
 a.fileReadE(s,file,'fern-sensors.csv')
 act('f-open')
 A.equal(f.page,'replay')
 act('bg:home','bg:fit')
 const q=a.targetBG(f)
 A(q);A.equal(q.report.before.nominal,9);A.equal(q.report.selected.nominal,0);A.equal(q.report.selected.exact,17)
 A.deepEqual(q.report.selected.ohms,[13000,15000])
 A.equal(q.report.selected.wait,180)
 A.equal(f.rev,1)
 A.equal(a.recordResultF(f).errors.length,9)
 act('bg:keep')
 A(a.checkedF(f)&&f.checked.pass)
 A.equal(f.checked.logic.total,102)
 A.equal(a.recordResultF(f).errors.length,0)
 A.equal(f.rev,2);A.equal(a.targetBG(f),null)
 const pack=act('bg:grab:zip')
 A.equal(pack.mime,'application/zip')
 A.equal(pack.body[0],80)
 A.equal(a.dossierBG(f)['stimulus.csv'],text)
 act('bg:undo')
 A(!a.checkedF(f));A.equal(a.recordResultF(f).errors.length,9)
 act('bg:fit','bg:part:R2','f-ohms:1')
 A.throws(()=>act('bg:keep'),/expired/)
})
check('Unattainable goal and withheld fit',()=>{
 const {s,f,act}=device()
 const text='time_ms,A_V,B_V,want\n10,1,0,1\n4000,1,0,1\n'
 a.loadDriveF(f,text,'unattainable.csv')
 act('bg:home','bg:fit')
 A.equal(a.targetBG(f).report.status,'withheld')
 A.throws(()=>act('bg:keep'))
 A.equal(f.rev,1)
})
check('Continuous recalculation on all supplied devices',()=>{
 for(const [id] of a.presetsF){
    const {s,f,act}=device(id)
    act('bg:tab:device','f-hot:0')
    for(const tab of ['device','circuit','pcb','build','test','code']){
       act('bg:tab:'+tab)
       A(a.render(s,390,844).h>0)
       A(a.render(s,1366,768).h>0)
       A.equal(a.traceForF(f).length,400)
    }
    act('bg:tab:pc'+'b','bg:mode:case')
    A.equal(a.caseBG(f).issues.length,0)
    for(const kind of ['tray','cover'])A.match(act('bg:grab:'+kind).body,/endsolid BenchGuide/)
 }
})
check('Routes, lid openings and invalidated bounds',()=>{
 const {f,s,act}=device()
 act('bg:part:J1','bg:run','bg:tab:pcb')
 const before=a.caseBG(f),lengths=a.copperBG(f).nets
 act('bg:move:1:0')
 A.equal(a.checkedF(f),false)
 A(Math.abs(a.caseBG(f).holes[0].x-before.holes[0].x-.635)<1e-10)
 A.notDeepEqual(a.copperBG(f).nets,lengths)
 act('f-lock')
 A.throws(()=>act('bg:move:1:0'))
 A(!a.caseBG(f).verified)
})
check('Selection follows the lead to its first empty compatible socket',()=>{
 const {f,s,act}=device()
 act('bg:part:C2','bg:tab:build')
 const w=a.currentE(a.practiceF(f)).s.w
 A.equal(a.cueBG(f).target,'D7')
 A.match(a.render(s).svg,/>D7<\/text>/)
 act('f-page:practice')
 A.equal(w.selected,'C1.1')
 act('e-board:map','hole:E7')
 A.equal(w.placed['C1.1'],'E7')
 A.equal(w.selected,'C1.2')
 A.equal(f.ref,'C2')
 A(a.render(s).buttons.some(b=>b.id==='hole:E9'&&b.label.includes('selected lead')))
 act('bg:home')
 A.equal(f.ref,'C2')
 A.equal(a.cueBG(f).target,'E9')
 A.equal(w.plan.map['C1.2'],'E9')
 A(a.provePlan(w.d,w.plan.map))
 act('bg:pin:1')
 A.equal(a.cueBG(f).target,'E7')
 act('f-page:practice')
 A.equal(w.selected,'C1.1')
 act('bg:home','bg:pin:2','f-page:practice','hole:E9')
 A.equal(w.placed['C1.2'],'E9')
 A(a.provePlan(w.d,w.plan.map))
})
check('Timing challenge matches each row of the independently graded 425 runs',()=>{
 const {f,s,act}=device()
 act('bg:fit','bg:stress')
 const r=a.currentStressBG(f)
 A.deepEqual([r.exact,r.total,r.within,r.worst,r.missed],[271,425,425,10,170])
 const out=JSON.parse(fs.readFileSync(path.join(root,'revf/data/timing.json')))
 const sets=[]
 const scan=o=>{if(o&&typeof o==='object'){if(Array.isArray(o)&&o.length===425)sets.push(o);else Object.values(o).forEach(scan)}}
 scan(out)
 A(sets.length&&sets.some(rows=>JSON.stringify(rows)===JSON.stringify(r.rows)))
 for(let i=0;i<25;i++){
    act('bg:stress-example:'+i)
    const active=a.shiftedPlotBG(f)
    A.equal(active.errors.length,r.cells[i].score)
    A.equal(active.points.length,400)
    A.equal(i,r.active.i)
    A.match(a.render(s,1280,720).svg,/Timing variation/)
 }
 const csv=act('bg:grab:stress').body
 A.equal(csv.trim().split('\n').length,426)
 act('bg:stress-close','bg:keep')
 A.equal(a.dossierBG(f)['timing-check.csv'],csv)
 act('bg:tab:pcb','f-ohms:-1')
 A.equal(a.currentStressBG(f),null)
})
check('A saved workspace restores the selection, timing, alternate holes and camera only',()=>{
 const {s,f,act}=device()
 act('bg:tab:build','f-page:practice','e-board:map','hole:C5','e-board:assemble','e-board:inspect','bg:home','bg:part:C2','bg:mode:case','bg:zoom:1','bg:case','bg:run','bg:tab:pcb')
 const doc=act('bg:resume'),json=JSON.parse(doc.body)
 A(a.checkedF(f))
 const copy=a.start()
 a.action(copy,'f-page:open')
 a.fileReadE(copy,Buffer.from(doc.body),doc.filename)
 a.action(copy,'f-open');a.action(copy,'f-resume:0')
 const restored=copy.e.product
 A.equal(restored.page,'bench')
 A.deepEqual(restored.view,f.view);A.equal(restored.ref,'C2')
 A.equal(restored.at,f.at)
 A.equal(a.stateBG(restored).scene,'case')
 A.equal(a.stateBG(restored).caseGap,2)
 A.equal(a.stateBG(restored).tab,'pcb')
 A(!a.checkedF(restored))
 const lab=a.currentE(restored.boards[0].u).s.w
 A.equal(lab.plan.map['R1.1'],'C5')
 A.equal(lab.placed['R1.1'],'C5')
 A(!lab.report&&!lab.observed?.length)
 A.equal(a.recordResultF(restored).errors.length,9)
 A.throws(()=>a.openDeskBG({...json,checked:true}))
 A.throws(()=>a.openDeskBG({...json,workspace:{...json.workspace,tab:'anything'}}))
 A.throws(()=>a.openDeskBG({...json,workspace:{...json.workspace,view:{...json.workspace.view,zoom:100}}}))
 A.throws(()=>a.openDeskBG({...json,design:{...json.design,lane:0}}))
})
check('Logic export has four seconds on the modeled sample clock',()=>{
 const {f,act}=device()
 const data=act('bg:grab:vcd').body
 A.equal(data.match(/^#\d+$/gm).length,400)
 A.match(data,/^#10$/m);A.match(data,/^#4000$/m)
 const ids=Object.fromEntries([...data.matchAll(/\$var wire (\d+) ([A-Z]) (\w+) /g)].map(m=>[m[3],m[2]]))
 const signals={}
 for(const [i,part] of data.split(/^#\d+$/m).slice(1).entries()){
    for(const m of part.matchAll(/^(?:b([01]+) |([01]))([A-Z])$/gm))signals[m[3]]=parseInt(m[1]||m[2],2)
    const row=a.traceForF(f)[i]
    A.equal(signals[ids.req],+row.on)
    A.equal(signals[ids.adc_A],row.adc[0])
    A.equal(signals[ids.adc_B],row.adc[1])
    A.equal(signals[ids.want],f.csv.rows[i].want)
 }
})
if(require.main===module)console.log(JSON.stringify({passed:tests.length,tests}))
