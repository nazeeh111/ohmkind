'use strict'
// Run each example against the extracted app using its real controls.
const fs=require('node:fs'),A=require('node:assert/strict'),path=require('node:path')
const root=path.resolve(process.argv[2]),api=require(path.join(root,'revf/index.cjs'))
const named=n=>fs.readFileSync(path.join(root,'Examples',n))
const log={source:'Released offline program in the extracted starter kit',physical:false,browser:false,views:0,imports:[],reports:[],solves:[],timing:[],shadows:[],builds:[]}
for(const width of [1440,1366,1024,390,320]){
 const s=api.createF(),f=s.e.product,view=()=>api.renderScreen(s,width,true)
 function doIt(k){
    const v=view()
    log.views++
    A(v.buttons.some(q=>q.id===k), k+' missing in '+f.page+' at '+width+' visible '+v.buttons.map(q=>q.id))
    return api.action(s,k)
 }
 const click=(...seq)=>{for(const k of seq)doIt(k)}
 const openFile=file=>{
    click('f-page:open')
    A(view().buttons.some(q=>q.id==='file-open'))
    api.fileReadE(s,named(file),file)
    click('f-open')
 }
 s.screenHeight=width>=980?width===1024?640:768:780
 const info=()=>api.benchFactsE(api.recordSourceF(s).w)
 click('f-hot:0','f-mark:1','f-look')
 A.equal(api.traceForF(f)[f.at].ms,520)
 A.equal(api.traceForF(f)[f.at].adc[0],1006)
 click('f-try','f-alt:duration:10')
 const v=api.experimentF(f)
 const times=api.trialStepsF(v).map(([i])=>v.other[i].ms)
 A.deepEqual(times,[540,640,790])
 click('f-alt:story:1','f-back')
 A.equal(api.traceForF(f)[f.at].ms,520)
 click('f-page:home','f-switch:1:0')
 const final=api.traceForF(f).at(-1)
 A(final.drive[0]<.3&&final.drive[1]<.35&&!final.on)
 click('f-page:rule','f-page:teach')
 A.equal(api.lessonF(f).unanswered,4)
 click('f-page:home','f-world:pulse')
 A(!api.traceForF(f).some(q=>q.on))
 A.equal(api.traceForF(f).filter(q=>q.drive[0]<.30).length,10)
 console.log(width,'Fresh device on both sides of the threshold, hold, light, teach and short burst passed.')
 openFile('inspection-6.json')
 click('f-inspect-file')
 A(info().current&&!info().signals&&info().poor===1&&info().occupied===6)
 click('f-survey:edit')
 A(!info().current&&!info().accepted)
 api.fileReadE(s,named('before.json'),'before.json')
 A(!info().accepted&&info().signals&&info().timed&&info().current)
 A.equal(s.w.report.samples.step[19].toFixed(3),'0.096')
 click('f-survey:edit')
 A(!info().current&&!info().signals)
 A(view().buttons.some(q=>q.id==='file-open'))
 api.fileReadE(s,named('after.json'),'after.json')
 A(info().accepted&&info().signals&&info().timed)
 A.equal(s.w.report.samples.step[19].toFixed(3),'0.637')
 click('f-record-view:history','f-revision:6','f-revision:7')
 A(view().svg.includes('0.096 V'))
 A.equal(s.w.rev,8)
 const sheet=doIt('e-bsave:sheet').body
 for(const v of ['18.5 Ω','Before edit · revision 7 to 8','0.096 V','0.637 V'])A(sheet.includes(v),v)
 click('f-record-view:signals','e-bmode:db','e-bmode:phase')
 A.match(doIt('e-bsave:sheet').body,/<th scope="col">Before edit/)
 click('f-page:lab','f-page:records','f-series:contact')
 A(info().occupied===6&&info().good===5&&info().poor===1&&!info().accepted)
 click('f-survey:edit','f-survey:fresh')
 A(info().accepted)
 const report=doIt('e-bsave:sheet').body
 A.match(report,/B5 · poor · 12\.4 Ω/)
 A.match(report,/B5 · good · 234 mΩ/)
 log.reports.push({width,steps:[.096,.637],history:[6,7,8],contactHole:'B5',accepted:true})
 console.log(width,'Three files, stale observations, fresh response, contact and export passed.')
 for(const [file,one,two,timed] of [['repair-filter.json','0.254 V','0.619 V',true],['repair-buffer.json','0.318 V','0.785 V',false],['repair-ladder.json','0.176 V','0.363 V',true]]){
    openFile(file)
    click('f-inspect-file','f-record-view:history','f-revision:1')
    A(view().svg.includes('No usable waveform'),file)
    click('f-revision:2')
    A(view().svg.includes(one)&&view().svg.includes(two))
    A(info().accepted&&info().current&&info().signals&&info().timed===timed)
    A.equal(s.w.rev,3)
    A.equal(s.w.trace.from,1)
    A.equal(s.w.report.receiver.qualified,timed)
    click('f-revision:3','f-record-view:nets')
    A.match(doIt('e-bsave:observed').body,/observed connectivity/)
    A.match(doIt('e-bsave:sheet').body,/Before edit · revision 2 to 3/)
    log.solves.push({width,file,one,two,timed})
 }
 for(const [file,n] of [['passive.asc',3],['filter.net',3],['active.cir',4],['multistage.cir',5]]){
    openFile(file)
    const w=f.offer?.checked?.state?.w
    A(w?.plan,file+' lacked a plan')
    A(api.provePlan(w.d,w.plan.map),file+' not equivalent')
    A.equal(w.d.parts.length,n)
    A(!api.benchFactsE(w).current)
    A(view().svg.includes('Equivalent'))
    log.imports.push({width,file,parts:n})
 }
 openFile('fern-sensors.csv')
 A.equal(f.page,'replay')
 A.equal(api.replayF(f.d,f.csv).errors.length,9)
 click('f-fit','f-use','f-test')
 A(f.checked.pass)
 A.equal(f.d.wait,190)
 A.equal(api.replayF(f.d,f.csv).errors.length,1)
 console.log(width,'Imported all four simulated circuits and the sensor example. CSV fit leaves one mismatch.')
 openFile('fern-shadow.json')
 A.equal(s.e.product.offer.projects.length,2)
 const starts=s.e.product.offer.projects.map(p=>api.traceForF(p).find(q=>q.on).ms)
 A.deepEqual(starts,[790,670])
 click('f-resume:all')
 A.equal(api.traceForF(s.e.product).find(q=>q.on).ms,790)
 log.shadows.push({width,times,starts})
 const timing=api.createF()
 timing.screenHeight=s.screenHeight
 function enter(input,id){
    const v=api.renderScreen(input,width,true)
    A(v.buttons.some(b=>b.id===id),id+' unavailable at '+width+' on '+input.e.product.page+' '+v.buttons.map(b=>b.id))
    log.views++
    api.action(input,id)
 }
 function fileAt(input,name){
    enter(input,'f-page:open')
    api.fileReadE(input,named(name),name)
    enter(input,'f-open')
 }
 fileAt(timing,'fern-timing.json')
 const comparison=timing.e.product.offer.projects
 A.deepEqual(comparison.map(p=>api.replayF(p.d,p.csv).errors.length),[0,1,9])
 A(comparison.every(p=>p.at===221&&!api.checkedF(p)))
 enter(timing,'f-resume:all')
 enter(timing,'f-page:more')
 enter(timing,'f-page:replay')
 const selected=timing.e.product
 A.equal(api.pointNowF(selected).ms,2220)
 A.equal(api.pointNowF(selected).on,true)
 A(!api.checkedF(selected))
 const tryChange=api.createF()
 tryChange.screenHeight=s.screenHeight
 enter(tryChange,'f-test')
 const design=tryChange.e.product
 A(api.checkedF(design))
 fileAt(tryChange,'fern-timing-change.json')
 A.equal(design.rev,1)
 enter(tryChange,'f-use')
 A(!api.checkedF(design))
 enter(tryChange,'f-test')
 A(design.checked.pass&&api.checkedF(design))
 A.equal(design.d.wait,180)
 A.deepEqual(design.d.lanes.map(l=>l.r),[13000,15000])
 log.timing.push({width,errors:[0,1,9],wait:180,confirmed:true})
 const trial=api.createF()
 trial.screenHeight=s.screenHeight
 const probe=k=>{
   const screen=api.renderScreen(trial,width,true)
   A(screen.buttons.some(b=>b.id===k),k+' unavailable on '+trial.e.product.page+' at '+width+' ('+screen.buttons.map(b=>b.id)+')')
   api.action(trial,k)
   log.views++
 }
 for(let k of ['f-page:lab','f-page:practice','e-board:map','hole:C5','e-board:assemble','e-board:inspect','e-board:probes'])probe(k)
 const board=api.currentE(api.practiceF(trial.e.product)).s
 A.equal(board.w.placed['R1.1'],'C5')
 A(api.provePlan(board.w.d,board.w.plan.map))
 A(api.benchFactsE(board.w).matched)
 A.equal(new Set(board.probeSites).size,3)
 A(!board.probeSites.some(h=>Object.values(board.w.placed).includes(h)))
 probe('e-board:probes')
 probe('e-board:remove')
 A(!api.benchFactsE(board.w).current)
 log.builds.push({width,original:'B5',used:'C5',probeSites:3,expired:true})
 console.log(width,'Saved pair and original times matched.')
}
fs.writeFileSync(path.join(root,'../test.json'),JSON.stringify(log,null,2)+'\n')
console.log(log.views,'control checks')
