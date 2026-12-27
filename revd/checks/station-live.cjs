'use strict'
// Wall-clock station exercise. Real Python writer and local files, simulated file picker.
// The writer owns a new file in its own temporary folder. No driver or physical device.
const A=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path')
const {spawn}=require('node:child_process'),{once}=require('node:events'),{setTimeout:wait}=require('node:timers/promises')
const os=require('node:os'),api=require('../index.cjs')
async function exercise(dir){
 const target=path.join(dir,'live.json'),cwd=path.resolve(__dirname,'../..')
 const s=api.initial(),original=s.w
 api.action(s,'go:station')
 const phases=[],lag=[],seq=new Set(),delays=[]
 const origin=Date.now()
 let last=null,writerError='',writerDone=false
 global.document={hidden:false}
 global.window={showOpenFilePicker:async()=>[{getFile:async()=>{
   const now=Date.now(),bytes=await fs.readFile(target),text=bytes.toString('utf8')
   delays.push(Date.now()-now)
   const packet=JSON.parse(text)
   lag.push(Date.now()-packet.ms);seq.add(packet.seq)
   return {size:bytes.length,text:async()=>text}
 }}]}
 const feed=api.stationFollower(s,()=>{
    const m=s.station
    const age=m.lastTime==null?null:Date.now()-m.lastTime
    const view=api.renderScreen(s,390,true)
    A(view.svg.includes('Station monitor'))
    if(m.work)A(age>=0&&age<=750,'Published expired survey')
    phases.push({at_ms:Date.now()-origin,sequence:m.seq,revision:m.revision,
     age_ms:age,state:m.work?.report?.finding||(m.active?m.waiting?'withheld':'pending':'expired'),verified:!!m.work?.trace?.accepted})
 })
 const child=spawn('python3',['-B','-m','revd.station',target],{cwd,stdio:['ignore','ignore','pipe']})
 child.stderr.on('data',q=>writerError+=q)
 const done=once(child,'close').then(([rc])=>{writerDone=true;return rc})
 try{
    while(!writerDone&&Date.now()-origin<15000){
       try{if((await fs.readFile(target,'utf8')).endsWith('\n'))break}catch(e){if(e.code!=='ENOENT')throw e}
       await wait(30)
    }
    await feed.start();last=s.station.lastTime
    while(s.station.active&&Date.now()-origin<120000){
       await wait(90)
       await feed.poll()
       A.equal(s.w,original)
       if(s.station.active)last=s.station.lastTime
    }
    const elapsed=Date.now()-origin,status=await done
    const final=JSON.parse(await fs.readFile(target,'utf8'))
    lag.sort((x,y)=>x-y)
    const result={mode:'real temporary file, simulated picker, synthetic observations',elapsed_ms:elapsed,
       final_writer_sequence:final.seq,distinct_frames:seq.size,reads:lag.length,read_p95_ms:lag[Math.ceil(.95*lag.length)-1],
       max_io_ms:Math.max(...delays),last_accepted_wall_ms:last==null?null:last-origin,redraws:phases,alert:s.alert}
    console.log(JSON.stringify(result,null,2))
    A.equal(status,0,writerError)
    A.equal(final.seq,465)
    const order=phases.filter(f=>f.state!=='withheld').filter((f,i,rows)=>f.state!==rows[i-1]?.state)
    A.deepEqual(order.map(f=>f.state),['contact','pending','healthy','expired'])
    A.equal(order[0].revision,1)
    A.equal(order[1].revision,2)
    A.equal(order[2].revision,2)
    A(order[2].verified&&!s.station.work&&!s.station.active)
    A.match(s.alert,/expired|timed out/)
    A(elapsed-(last-origin)>=750)
    A.equal(s.w,original)
 }finally{
    if(!writerDone){child.kill();await done}
    feed.close()
    // Only the file and directory created by this invocation can be removed.
    try{await fs.unlink(target)}catch(e){if(e.code!=='ENOENT')throw e}
    await fs.rmdir(dir)
 }
}
fs.mkdtemp(path.join(os.tmpdir(),'bgd-file-check-')).then(exercise).catch(err=>{console.error(err);process.exitCode=1})
