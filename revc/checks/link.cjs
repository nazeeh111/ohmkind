const A=require('node:assert/strict'),fs=require('node:fs'),m=require('./runtime.cjs')
const tour=JSON.parse(fs.readFileSync('revc/data/sensor-tour.json'))
function mock(){
 const stream={out:[],rx:[],wait:null,clock:0}
 stream.write=async b=>stream.out.push(new TextDecoder().decode(b))
 stream.push=obj=>{
    if(stream.wait){const fn=stream.wait;stream.wait=null;fn(obj)}
    else stream.rx.push(obj)
 }
 stream.read=async()=>{
    const data=stream.rx.length?stream.rx.shift():await new Promise(ok=>stream.wait=ok)
    return data?{value:new TextEncoder().encode(JSON.stringify(data)+'\n'),done:false}:{done:true}
 }
 stream.cancel=async()=>stream.push(null)
 stream.releaseLock=()=>{}
 stream.port={readable:{getReader:()=>stream},writable:{getWriter:()=>stream},open:async()=>{},close:async()=>{stream.closed=true}}
 return stream
}
const first=()=>new Promise(r=>setImmediate(r))
async function verify(){
 const stream=mock(),s=m.initial(),before=s.w
 Object.defineProperty(globalThis,'navigator',{value:{serial:{async requestPort(){return stream.port}}},configurable:true})
 let paintCount=0
 const c=m.serialClient(s,()=>{paintCount++;m.renderScreen(s,1280,true)})
 const pending=c.connect()
 await first()
 stream.push({v:1,device:'Wrong interface'})
 await first()
 A.equal(stream.out.length,0)
 stream.push({v:3,device:'BenchGuide-C',mode:'tag-only',last:8})
 await first()
 A.equal(stream.out[0],'BG3 GUIDE 9 B5 B7\n')
 for(let fr of tour.frames[0])stream.push({...fr,ack:9})
 await first()
 A(s.live);A.equal(s.w.placed['R1.1'],'B5')
 const saved=m.exportData(s),replay=m.initial()
 replay.draft=JSON.stringify(saved);m.handle(replay,'load')
 A.equal(replay.w.report.finding,'unknown')
 A.equal(replay.w.placed['R1.1'],'B5')
 A(!replay.live&&replay.w.readOnly)
 stream.push({...tour.frames[0][2],ack:9});await pending
 A.equal(s.w,before);A(!s.live);A(stream.closed);A.match(stream.out.at(-1),/^BG3 DARK/)
 A(stream.out.every(a=>/^BG3 (DARK|GUIDE) /.test(a)))
 let watch=new m.Watch()
 s.live=true
 function inject(i){for(let f of tour.frames[i])m.takeFrame(s,watch,f,f.ms)}
 inject(5)
 const packet={format:'BenchGuide-C-contact',boardSeq:watch.lastSeq,boardRevision:watch.revision,
     found:watch.stable.found,profile:'contact',cold:true,isolation:true,discharged:true,zeroChecked:true,contacts:tour.bad.contacts}
 let now=watch.lastAt
 for(let k of ['cold','isolation','discharged','zeroChecked'])A.throws(()=>m.applyContact(s,watch,{...packet,[k]:false},now))
 let res=m.applyContact(s,watch,packet,now)
 A.equal(res.status['R1.1'].state,'poor');A.equal(s.w.currentContact.leads[0],'R1.1')
 let old=s.w.rev
 m.applyContact(s,watch,{...packet,contacts:tour.good.contacts},now+1)
 A.equal(s.w.currentContact.leads.length,0);A(s.w.rev>old)
 A(m.updateContactAge(s,now+702));A(!s.w.currentContact)
 inject(6);inject(7)
 A(!s.w.placed['R1.1'])
 A.throws(()=>m.applyContact(s,watch,packet,watch.lastAt))
 inject(8);A.equal(s.w.placed['R1.1'],'B5')
 A.throws(()=>m.applyContact(s,watch,packet,watch.lastAt))
 console.log('Serial beacon, guide, frame stability, stale disconnect, dark command, contact gating, expiry and reinsertion OK.',paintCount,'UI notifications.')
}
verify().catch(err=>{console.error(err);process.exitCode=1})
