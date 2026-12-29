'use strict'
// Compare the explanatory view to full runs of the filters and controller.
const A=require('node:assert/strict'),a=require('../api.cjs'),x=a.DockBG
const fresh=(name='fern')=>x.fresh(a.start(name))
const test=(name,fn)=>{fn(fresh());checks.push(name)}
const act=(u,...ids)=>ids.reduce((_,id)=>x.action(u,id),null)
const checks=[]
let replays=0,samples=0
test('Follow a command from both sensors through the hold to the goal',u=>{
 const f=x.product(u),before=a.stampF(f.d),rev=f.rev
 act(u,'why','follow:miss')
 A.equal(u.modal,'decision')
 const start=x.decisionReport(u)
 A.equal(start.timeMs,970);A(start.met&&start.command&&!start.goal)
 A.equal(start.heldMs,150);A.equal(start.waitMs,150)
 A.equal(start.matchesGoal,false)
 A.deepEqual(start.delayOnly,{candidates:201,originalMisses:9,bestWaitMs:190,remainingMs:[2220],offWhenGoalOn:1,firstOffWhenGoalOnMs:2220})
 A.match(start.reason,/820 ms/);A.match(start.reason,/1010 ms/)
 A.match(x.render(u),/40 ms early/)
 act(u,'follow:prev')
 A.equal(x.decisionReport(u).timeMs,820);A.equal(x.decisionReport(u).heldMs,0)
 act(u,'follow:back')
 const p=x.decisionReport(u)
 A.equal(p.timeMs,810);A(!p.met)
 A.deepEqual(p.sensors.map(s=>s.sourceV),[0.02,0.63])
 A(p.sensors[0].filteredV>.3&&p.sensors[1].filteredV<.35)
 A.deepEqual(p.sensors.map(s=>s.filteredValue),['37.5%','27.5%'])
 A(p.sensors.every(s=>s.sourceTriggers&&!s.active))
 A.equal(x.render(u).split('different sides of the threshold').length,3)
 act(u,'follow:step','follow:next','follow:next')
 A.equal(x.decisionReport(u).timeMs,1010);A(x.decisionReport(u).matchesGoal)
 act(u,'follow:remaining')
 const saved=JSON.parse(act(u,'follow:report').file.body)
 act(u,'follow:logic')
 A.equal(u.eventView.t,2220)
 act(u,'events:seek','follow:open')
 A.equal(saved.timeMs,2220);A.equal(saved.command,false);A.equal(saved.goal,true)
 A.match(saved.reason,/cannot keep/);A.equal(saved.physical,false)
 A.equal(a.stampF(f.d),before);A.equal(f.rev,rev)
 act(u,'follow:part:1');A.equal(f.ref,'C2');A.equal(u.page,'Schematic');A.equal(u.modal,'')
 A.equal(a.pointNowF(f).ms,2220)
})
test('Timer-only preview stays reversible and repeats the 400-point test',u=>{
 const f=x.product(u)
 act(u,'follow:open','follow:preview')
 A.equal(f.d.wait,150);A.equal(u.trial.next.wait,190)
 A.deepEqual(u.trial.replay.errors,[221]);A.equal(u.modal,'')
 act(u,'accept')
 A.equal(f.d.wait,190);A.equal(x.currentReview(u),null)
 act(u,'follow:miss')
 const p=x.decisionReport(u)
 A.equal(p.timeMs,2220);A.equal(p.delayOnly.originalMisses,1)
 A.doesNotMatch(x.render(u),/data-do="follow:preview"/)
 A.throws(()=>act(u,'follow:preview'))
 act(u,'follow:sample','undo');A.equal(f.d.wait,150)
})
test('Unsupported timing and disconnected inputs cannot supply a report',u=>{
 for(const ms of [0,5,11,4001,NaN,null,'10',1e6])A.throws(()=>x.decisionReport(u,ms))
 A.equal(x.decisionReport(u,4000).timeMs,4000)
 for(const mode of ['hands','sweep']){
    act(u,'mode:'+mode)
    A.doesNotThrow(()=>x.render(u))
 }
 act(u,'follow:open')
 A.equal(x.decisionReport(u).goal,null)
 A.doesNotMatch(x.render(u),/Could the timer fix/)
 A.throws(()=>act(u,'follow:fit'))
 act(u,'close','clear-now')
 A.throws(()=>x.decisionReport(u))
 A.throws(()=>act(u,'follow:open'))
 A.throws(()=>act(u,'events:project'))
})
test('Every allowed delay against complete runs of all eight examples',()=>{
 for(const [name] of a.presetsF){
    const u=fresh(name),f=x.product(u),d=f.d
    A.equal(d.name,a.presetF(name).name)
    a.loadDriveF(f,a.starterCsvF(d),'Sensor exercise')
    const v=x.decisionAt(f)
    const expected=Array.from({length:201},(_,k)=>{
       const trial=a.replayF({...d,wait:10*k},f.csv)
       replays++;samples+=trial.trace.length
       return trial.errors.length
    })
    A.deepEqual(v.study.counts,expected)
    A.equal(v.study.errors.length,Math.min(...expected))
    A.deepEqual(v.study.errors,a.replayF({...d,wait:v.study.wait},f.csv).errors)
    for(const narrow of [false,true]){
       u.narrow=narrow;act(u,'follow:open')
       const html=x.render(u)
       A.match(html,/Follow the signal/)
       A.doesNotMatch(html,/\b(?:NaN|Infinity|undefined)\b/)
       A.match(html,narrow?/viewBox="0 0 316 /:/viewBox="0 0 676 /)
       act(u,'close')
    }
 }
})
test('Next difference visits each interval once instead of every mismatching sample',u=>{
 const f=x.product(u)
 act(u,'error')
 for(const ms of [970,2220,3660,970]){
    A.equal(x.decisionReport(u).timeMs,ms)
    act(u,'next-error')
 }
 act(u,'follow:open','follow:preview','accept','error')
 A.doesNotMatch(x.render(u),/data-do="next-error"/)
})
test('The plotted transition and cursor use controller timestamps, including the last sample',u=>{
 const f=x.product(u)
 act(u,'error')
 const graph=()=>x.render(u).split('class="dg-time">')[1].split('</svg>')[0]
 const data=graph()
 A(data.includes('M194 0L194 '),'970 ms cursor')
 // Pixel 194 is the recorded 970 ms output edge on the 800-unit axis.
 A(data.includes('H194V143H196'),'970 ms rising edge')
 A.match(x.render(u),/aria-valuetext="970 milliseconds, Soil moisture .*Flag command high, goal low"/)
 f.at=399
 A(graph().includes('M800 0L800 '),'4000 ms cursor')
 f.at=0
 A(graph().includes('M2 0L2 '),'10 ms cursor')
})
test('Hysteresis, impossible goals and multiple equally good delays stay distinct',()=>{
 const u=fresh('door'),f=x.product(u)
 a.loadDriveF(f,'time_ms,A_V,want\n10,1,0\n1000,0.48,0\n2000,0,1\n3000,0.48,1\n','Inside the switching band')
 for(const [t,active] of [[1500,true],[3500,false]]){
    const report=x.decisionReport(u,t)
    A.equal(report.sensors[0].inSwitchingBand,true);A.equal(report.sensors[0].active,active)
 }
 const v=x.decisionAt(f)
 A(v.study.forced>0)
 a.loadDriveF(f,'time_ms,A_V,want\n10,0,1\n4000,0,1\n','Impossible target')
 const all=x.decisionReport(u)
 A.equal(all.delayOnly.bestWaitMs,f.d.wait);A.equal(all.delayOnly.remainingMs.length,400)
 A.equal(all.delayOnly.offWhenGoalOn,400)
})
console.log(JSON.stringify({checks,replays,samples,physical:false}))
