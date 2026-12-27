const a=require('../index.cjs'),A=require('node:assert/strict'),p=require('node:path')
const {spawnSync}=require('node:child_process')
const code=[
'from pathlib import Path',
'import json,tempfile',
'from revd.station import Station,example',
'with tempfile.TemporaryDirectory() as d:',
' p=Path(d)/"station.json"',
' ms=[1740]',
' s=Station(p,"virtual",lambda:ms[0])',
' before,after=example()',
' for i,record in enumerate([before,before,None,after]):',
'  ms[0]+=100',
'  s.update(1 if i<2 else 2,record)',
'  print(p.read_text().strip())',
' for bad in [lambda:s.update(1,before),lambda:Station(p),lambda:s.update(2,None)]:',
'  try:bad()',
'  except ValueError:pass',
'  except FileExistsError:pass',
'  else:raise AssertionError("accepted bad update")',
' p.write_text("a different file")',
' try:s.update(2,after)',
' except ValueError:pass',
' else:raise AssertionError("overwrote foreign file")',
' assert p.read_text()=="a different file"'
].join('\n')
const test=spawnSync('python3',['-B','-c',code],{cwd:p.join(__dirname,'../..'),encoding:'utf8'})
A.equal(test.status,0,test.stderr)
const packets=test.stdout.trim().split('\n').map(q=>JSON.parse(q))
let pending=null
async function run(){
 let value=packets[0],time=value.ms
 const s=a.initial(),prior=s.w
 a.action(s,'go:station')
 global.document={hidden:false}
 global.window={showOpenFilePicker:async()=>[{getFile:async()=>({size:23854,text:async()=>pending?await pending:JSON.stringify(value)})}]}
 let draws=0
 const feed=a.stationFollower(s,()=>draws++,()=>time)
 await feed.start();A(s.station.active);A.equal(s.station.work.report.finding,'contact')
 for(let k of [1,2,3]){
    value=packets[k];time=value.ms
    await feed.poll()
    if(k===2)A(!s.station.work)
 }
 A(s.station.work.trace.accepted);A.equal(s.w,prior);A.equal(draws,3)
 time+=751;await feed.poll();A(!s.station.active&&!s.station.work)
 value=packets[0];time=value.ms;await feed.start()
 let done
 pending=new Promise(ok=>done=ok)
 const stale=feed.poll();time+=790;await feed.poll()
 done(JSON.stringify(packets[3]));await stale
 A(!s.station.work&&!s.station.active)
 // A delayed UI can only resume with newer fresh data from the same station.
 pending=null
 const events=[]
 const delayed=a.stationFollower(s,()=>events.push(s.station.work?.report?.finding||'empty'),()=>time)
 time=packets[0].ms;value=packets[0];await delayed.start()
 time+=1120;value={...packets[1],ms:time-20}
 await delayed.poll()
 A.deepEqual(events,['contact','empty','contact'])
 A(s.station.work&&!s.station.waiting)
 A(a.panelSummary(s).includes('Station revision 1'))
 time+=1190;value={...packets[2],ms:time}
 await delayed.poll()
 A(!s.station.work&&s.station.active)
 A(a.panelSummary(s).includes('Waiting for a fresh survey'))
 time+=1100;value={...packets[3],ms:time}
 await delayed.poll()
 A(s.station.work.trace.accepted)
 time+=900;value={...value,stream:'different',ms:time,seq:5}
 await delayed.poll()
 A(!s.station.active&&!s.station.work)
 // A delayed validation cannot publish a stale board even for one redraw.
 let first=true
 time=packets[0].ms;value=packets[0]
 const held=a.stationFollower(s,()=>{if(first&&s.station.work){first=false;time+=800}},()=>time)
 await held.start()
 A(s.station.waiting&&!s.station.work)
 await held.poll()
 A(!s.station.active&&!s.station.work)
 // Chronology, source and packet content must still agree across a read delay.
 time=packets[0].ms;value=packets[0]
 await delayed.start()
 let release
 pending=new Promise(resolve=>release=resolve)
 const late=delayed.poll()
 await Promise.resolve()
 time+=420
 release(JSON.stringify(packets[1]))
 await late
 A(s.station.active&&s.station.waiting&&!s.station.work)
 pending=null
 value={...packets[1],ms:time, survey:{...packets[1].survey,title:'changed at same revision'}}
 await delayed.poll()
 A(!s.station.active&&!s.station.work)
 for(const patch of [{seq:0},{revision:0},{stream:'other'},{ms:3},{survey:packets[3].survey}]){
   const m=a.stationState()
   a.stationStep(m,packets[0],packets[0].ms)
   A.throws(()=>a.stationStep(m,{...packets[1],...patch},packets[1].ms))
   A(!m.work)
 }
 a.action(s,'station-step:2');a.action(s,'station-open')
 A(s.w.readOnly&&s.w.trace.accepted)
 console.log('Atomic station handoff, revisions, pending edit, verified retest, replacement, stall, expiry and conflicting stream tests passed.')
}
run().catch(e=>{console.error(e);process.exitCode=1})
