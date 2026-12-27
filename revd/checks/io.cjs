// Verify the exact browser bridge against stream, track and frame simulators.
const A=require('node:assert/strict'),a=require('./runtime.cjs')
const tick=()=>new Promise(ok=>setImmediate(ok))
function stream(){
 const p={out:[],buffer:[],wait:null}
 p.write=async data=>p.out.push(new TextDecoder().decode(data))
 p.push=v=>{
    if(p.wait){const done=p.wait;p.wait=null;done(v)}
    else p.buffer.push(v)
 }
 p.read=async()=>{
   const value=p.buffer.length?p.buffer.shift():await new Promise(ok=>p.wait=ok)
   return value==null?{done:true}:{done:false,value:new TextEncoder().encode(value)}
 }
 p.releaseLock=()=>{}
 p.cancel=async()=>p.push(null)
 p.port={open:async()=>{},readable:{getReader:()=>p},writable:{getWriter:()=>p},close:async()=>{p.closed=true}}
 return p
}
async function test(){
 let devices=stream(),time=0,draws=0
 const s=a.initial();a.handle(s,'go:build')
 const video={videoWidth:650,videoHeight:450,currentTime:0,readyState:3,
    async play(){},requestVideoFrameCallback(cb){this.cb=cb}}
 const bitmap=new Uint8Array(650*450).fill(38)
 let frame={width:650,height:450,data:bitmap}
 const ctx={drawImage(){},getImageData(){return frame}}
 global.document={hidden:false,createElement(name){A.equal(name,'canvas');return {getContext:()=>ctx}}}
 let stopped=false
 Object.defineProperty(globalThis,'navigator',{value:{
    serial:{requestPort:async()=>devices.port},
    mediaDevices:{getUserMedia:async req=>{
      A.equal(req.audio,false);return {getTracks:()=>[{stop(){stopped=true}}]}
    }}
 },configurable:true})
 const paint=()=>{draws++},wire=a.lampLink(s,paint,()=>time)
 await wire.connect();devices.push('OTHER DEVICE\r\n');await tick()
 A.equal(devices.out.length,0);A(devices.closed);A(!s.live)
 devices=stream();await wire.connect();devices.push('BG4 LIG');await tick()
 A.equal(devices.out.length,0);devices.push('HTS -1\r\n');await tick()
 A.equal(devices.out[0],'BG4 CUE 0 D7 D9\n');A(s.live)
 devices.push('BG4 ACK 0\n');await tick()
 a.handle(s,'probes');await wire.send();A.equal(devices.out[1],'BG4 CUE 1 '+s.probeSites[0]+' '+s.probeSites.slice(1).join(',')+'\n')
 devices.push('BG4 ACK 1\n');await tick();a.handle(s,'go:studio');await wire.send()
 A.equal(devices.out.at(-1),'BG4 DARK 2 - -\n');devices.push('BG4 ACK 2\n');await tick()
 a.handle(s,'go:build');await wire.send();A.equal(devices.out.at(-1),'BG4 CUE 3 D7 D9\n')
 time=643;await wire.send();A.equal(devices.out.at(-1),'BG4 DARK 4 - -\n')
 A(devices.closed&&!s.live);A(devices.out.every(v=>/^BG4 (DARK|CUE)/.test(v)))
 devices=stream();await wire.connect();devices.push('BG4 LIGHTS 9\n');await tick()
 devices.push('BG4 ACK 4\n');await tick();A(devices.closed&&!s.live)
 devices=stream();await wire.connect();time=2600;await wire.send();A(devices.closed&&devices.out.length===0)
 Object.defineProperty(globalThis,'performance',{value:{now:()=>time},configurable:true})
 a.handle(s,'go:camera')
 const cam=a.cameraIO(s,video,paint)
 await cam.enable()
 s.cameraBox={x:0,y:0,w:650,h:450}
 for(let p of [[50,50],[600,50],[600,350],[50,350]])cam.corner(p)
 A.equal(Object.keys(s.camera.map).length,60)
 A.equal((a.overlayDots(s,650,450).match(/<circle/g)||[]).length,120)
 cam.blank()
 for(let i=1;i<=3;i++){
   time+=50;video.cb(time,{presentedFrames:i});cam.tick()
 }
 A(!s.camera.stale)
 const [x,y]=s.camera.map.A6
 for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)bitmap[x+i+(y+j)*650]=188
 for(let i=4;i<=6;i++){time+=50;video.cb(time,{presentedFrames:i});cam.tick()}
 A.equal(s.camera.selection,'A6')
 for(let i=1;i<=6;i++){time+=50;video.currentTime+=.05;cam.tick()}
 A(s.camera.stale);A.throws(()=>a.cameraRecord(s))
 document.hidden=true;cam.tick();A(stopped&&!s.camera.running)
 console.log('Serial isolation, lamp and probe cues, missing ACK, stale sequence, dark timeout and camera presentation stall passed,',draws,'redraws.')
}
test().catch(e=>{console.error(e);process.exitCode=1})
