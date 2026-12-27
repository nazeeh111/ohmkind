// Exercise the Python writer against the packaged JavaScript consumer, including polling jitter.
const assert=require('node:assert/strict'),{spawnSync}=require('node:child_process')
const m=require('./runtime.cjs')
const simulate=spawnSync('python3',['-B','-c',`
from revc import station as st
import tempfile,json
from pathlib import Path
with tempfile.TemporaryDirectory() as folder:
    dest=Path(folder)/'station.json'
    write=st.write_snapshot
    def inspect(dest,frames,contact=None,optical=None):
        write(dest,frames,contact,optical)
        print(dest.read_text())
    st.write_snapshot=inspect
    st.time.sleep=lambda t:None
    st.playback(dest,1)
`],{encoding:'utf8',maxBuffer:6*1024*1024})
assert.equal(simulate.status,0,simulate.stderr)
const frames=simulate.stdout.trim().split('\n').map(line=>JSON.parse(line))
assert.equal(frames.length,298)
let now=100.123456789,clockTick
const original=global.performance
Object.defineProperty(global,'performance',{value:{now:()=>now},configurable:true})
const set=global.setInterval,clear=global.clearInterval
global.setInterval=cb=>(clockTick=cb,1)
global.clearInterval=()=>{}
async function run(){
 const state=m.initial(),prior=state.w
 let packet=frames[0],stall=false,resume,changes=0
 const h={getFile:async()=>({size:4096,text:async()=>{
   if(stall)await new Promise(done=>{resume=done})
   return JSON.stringify(packet)
 }})}
 global.window={showOpenFilePicker:async()=>[h]}
 let monitor=m.fileMonitor(state,()=>changes++)
 await monitor.start()
 assert.equal(state.w.placed['R1.1'],'B5')
 const states=new Set()
 for(let n=2;n<frames.length;n+=2){
    now+=100+(n%6-2)*.023
    packet=frames[n]
    await clockTick()
    assert(state.live,state.alert)
    const stage=Math.floor((packet.frames[2].seq-1)/30)
    if(packet.frames[2].seq%30===7){
       states.add(stage)
       const actual=state.w.currentContact
       if(stage===6||stage===9){
          assert.equal(actual.graph.status['R1.1'].state,stage===6?'poor':'good')
          assert.equal(actual.seq,packet.frames[2].seq)
       }else assert(!actual)
       const count=Object.keys(state.w.placed).length
       assert.equal(count,stage===7?5:Math.min(6,stage+1))
    }
 }
 assert.equal(states.size,10)
 assert.equal(state.w.currentContact.graph.status['R1.1'].state,'good')
 now+=301;await clockTick()
 assert(!state.w.currentContact);assert.equal(Object.keys(state.w.placed).length,0)
 now+=1200;await clockTick()
 assert(!state.live);assert.match(state.alert,/stopped/);assert.equal(state.w,prior)
 // Clock regression test. Adding 1050 before subtracting it rounded the latest timestamp forward.
 for(const stamp of [100.123456789,629.123456789,100009.003,1033.0000135]){
    now=stamp;packet=frames[185]
    await monitor.start()
    assert.equal(state.w.currentContact?.graph.status['R1.1'].state,'poor',String(stamp))
    packet=m.clone(packet);packet.frames[0].adc[0]^=1
    await clockTick();assert.match(state.alert,/changed/);assert(!state.live)
 }
 packet=m.clone(frames[185]);packet.frames[1].ms=packet.frames[2].ms
 await monitor.start()
 assert(!state.live);assert.match(state.alert,/spacing/)
 packet=frames[185];await monitor.start();assert(state.w.currentContact)
 packet=frames[187];stall=true
 const read=clockTick();await new Promise(done=>setImmediate(done))
 now+=301;await clockTick();assert(!state.w.currentContact)
 now+=1200;await clockTick();assert(!state.live)
 stall=false;packet=frames[0];await monitor.start()
 resume();await read
 assert(state.live);assert.equal(state.w.placed['R1.1'],'B5');assert(!state.w.currentContact)
 monitor.close();assert.equal(state.w,prior)
 packet=JSON.parse(require('node:fs').readFileSync('revc/data/kelvin-station.json'))
 await monitor.start()
 assert.equal(state.w.currentContact.graph.status['R1.1'].state,'poor')
 assert.equal(state.w.currentContact.graph.status['C1.1'].state,'unknown')
 assert(!state.w.currentContact.graph.full)
 assert.match(m.renderScreen(state,390,true).svg,/Poor contact at B5/)
 const saved=m.exportData(state),restored=m.initial()
 assert.equal(saved.format,'BenchGuide-C-snapshot')
 restored.draft=JSON.stringify(saved);m.handle(restored,'load')
 assert(!restored.alert,restored.alert)
 assert(restored.w.readOnly&&!restored.live)
 assert.equal(restored.w.report.finding,'contact')
 assert.deepEqual(m.exportData(restored),saved)
 require('node:fs').writeFileSync('revc/examples/saved-station.json',JSON.stringify(saved)+'\n')
 const damaged=m.clone(saved);damaged.packet.optical.codes.B5=42
 restored.draft=JSON.stringify(damaged);m.handle(restored,'load')
 assert(restored.alert);assert.equal(restored.w.report.finding,'contact')

 monitor.close();assert.equal(state.w,prior)
 for(const defect of ['alias','old','missing','uncertain']){
   packet=JSON.parse(require('node:fs').readFileSync('revc/data/kelvin-station.json'))
   if(defect==='alias')packet.optical.codes.B5=m.KIT.labels[1]
   if(defect==='old')packet.optical.boardSeq--
   if(defect==='missing')delete packet.optical
   if(defect==='uncertain')packet.optical.uncertain=['B7']
   await monitor.start()
   assert(!state.live);assert(!state.w.currentContact);assert.match(state.alert,/label|optical/i)
 }
 console.log('298 Python snapshots, all ten sensor stages, four fractional clocks, stalled reader, reconnect and conflicting data passed.',changes,'updates.')
}
run().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{global.setInterval=set;global.clearInterval=clear;global.performance=original})
