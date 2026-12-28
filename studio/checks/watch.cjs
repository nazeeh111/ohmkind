'use strict'
// The same read-only file follower as the public application. The picker,
// clock and file handle are test doubles. Nothing opens a serial connection.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const read=p=>fs.readFileSync(path.join(__dirname,'../..',p),'utf8')
const first=JSON.parse(read('revd/examples/before.json'))
const last=JSON.parse(read('revd/examples/after.json'))
const code=read('docs/index.html').split('<script>')[1].split('</script>')[0].replace(/\nmountD\(\)\s*$/,'')
let ms=2000,picks=0,reads=0,redraws=0,delay=0,packet=null,blocked=null
const document={hidden:false}
const window={async showOpenFilePicker(options){
 A.equal(options.multiple,false);picks++
 return [{async getFile(){
    reads++
    if(blocked)await blocked
    const bytes=JSON.stringify(packet)
    return {size:bytes.length,async text(){ms+=delay;return bytes}}
 }}]
}}
const {x,start}=new Function('document','window',code+
 '\nreturn {x:DockBG,start:()=>{const s=createF();openBG(s,"");return DockBG.fresh(s)}}')(document,window)
const frame=(seq,revision,survey)=>({format:'BenchGuide-D-stream-1',stream:'local demo',ms,seq,revision,survey})
async function main(){
 const u=start(),monitor=x.bindMonitor(u,()=>true,()=>{redraws++},()=>ms)
 x.action(u,'monitor')
 const current=()=>x.checkStream(u,ms)
 x.monitorOp(u,'example','0',ms)
 A.equal(current().facts.poor,1)
 x.monitorOp(u,'example','1',ms);A(!current().work)
 A.throws(()=>x.monitorOp(u,'copy','',ms))
 x.monitorOp(u,'example','2',ms)
 A(current().facts.accepted)
 A.equal(picks,0)
 packet=frame(1,1,first);await monitor.start()
 A.equal(picks,1);A.equal(current().facts.poor,1)
 const f=x.product(u)
 A.equal(f.rev,1);A(!u.lab.active)
 const before=redraws
 ms+=50;await monitor.poll();A.equal(redraws,before)
 ms+=100;packet=frame(2,2,null);await monitor.poll()
 A(!current().work);A.equal(current().m.revision,2)
 A(!x.render(u).includes('wm-grid'))
 ms+=50;packet=frame(3,2,last);await monitor.poll()
 A(current().facts.accepted)
 ms+=751;A(!current().work)
 A.throws(()=>x.monitorOp(u,'copy','',ms))
 await monitor.poll();A(!current().m.active);A(!current().work)
 // A later packet can resume a delayed reader, but a conflicting packet
 // at the same sequence and a different writer must stop the session.
 packet=frame(10,1,first);await monitor.start()
 ms+=100;delay=360;packet=frame(11,1,first);await monitor.poll()
 A(current().m.waiting);A(!current().work)
 delay=0;ms+=30;packet=frame(12,1,first);await monitor.poll()
 A.equal(current().facts.finding,'contact')
 packet=frame(12,2,last);await monitor.poll()
 A(!current().m.active);A(!current().work)
 packet=frame(1,1,first);await monitor.start()
 ms+=10;packet={...frame(2,2,last),stream:'other source'};await monitor.poll()
 A(!current().work);A(!current().m.active)
 // A mismatched waveform cannot be elevated from display to a bench.
 const damaged=structuredClone(last)
 damaged.raw.capture.revision--
 packet=frame(1,2,damaged);await monitor.start()
 A(!current().work);A(!current().m.active)
 // Abandon a read during an awaited call. A late response cannot reopen it.
 let release
 blocked=new Promise(resolve=>{release=resolve})
 packet=frame(1,1,first);const waiting=monitor.start()
 await new Promise(resolve=>setImmediate(resolve))
 monitor.stop();release();await waiting;blocked=null
 A(!current().work)
 packet=frame(1,1,first);await monitor.start()
 document.hidden=true;await monitor.poll()
 A(!current().work);A(!current().m.active)
 document.hidden=false
 packet=frame(10,1,first);await monitor.start()
 ms+=100;packet=frame(11,2,null);await monitor.poll()
 ms+=100;packet=frame(12,2,last);await monitor.poll()
 A.equal(x.monitorOp(u,'copy','',ms).monitor,'stop')
 monitor.stop()
 A.equal(u.modal,'reviewFile');A.equal(x.product(u),f)
 x.action(u,'confirm-file')
 const imported=x.currentLab(u)
 A.equal(imported.core.w.observed.length,2);A(x.assessedLab(imported).facts.accepted)
 A.equal(x.product(u),f);A.equal(f.rev,1)
 console.log(JSON.stringify({picks,reads,simulated:true,physical:false,
    controls:['demo','heartbeat','expired','changed packet','changed source','bad capture','delayed','cancelled','hidden','review copy']}))
}
main().catch(e=>{console.error(String(e.stack||e).slice(0,780));process.exitCode=1})
