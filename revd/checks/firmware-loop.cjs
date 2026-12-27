'use strict'
// Actual shipped Web Serial client + MicroPython main.py on simulated pins.
// Emulated serial, CPU, WDT, scheduling and USB. No lamp or device is attached.
const a=require('../index.cjs'),A=require('node:assert/strict'),fs=require('node:fs')
const path=require('node:path'),{spawn}=require('node:child_process'),{once}=require('node:events')
const turn=()=>new Promise(r=>setImmediate(r))
async function exercise(){
 const board=spawn('python3',['-B',path.join(__dirname,'pico_mock.py')],{stdio:['pipe','pipe','inherit']})
 const ended=once(board,'close')
 const response=require('node:readline').createInterface({input:board.stdout})[Symbol.asyncIterator]()
 let t=0
 async function run(data='',ticks=14){
    board.stdin.write(JSON.stringify({data,ticks})+'\n')
    const {value,done}=await response.next()
    A(!done,'Firmware simulation ended')
    const r=JSON.parse(value);t=r.tick*.9
    return r
 }
 const queue=[],commands=[]
 let reader=null,closed=false
 function push(text){
    if(!reader)queue.push(text)
    else{const ok=reader;reader=null;ok(text)}
 }
 function receive(r){for(const line of r.lines)push(line)}
 const bridge={
    async read(){
       const text=queue.length?queue.shift():await new Promise(resolve=>reader=resolve)
       return text==null?{done:true}:{done:false,value:new TextEncoder().encode(text)}
    },
    async write(bytes){
       const text=new TextDecoder().decode(bytes)
       A.match(text,/^BG4 (?:DARK|CUE) \d+ [A-E0-9-]+ [A-E0-9,-]+\n$/)
       const receipt=await run(text)
       A(receipt.lines.includes('BG4 ACK '+text.split(' ')[2]+'\r\n'))
       commands.push({text:text.trim(),...receipt})
       receive(receipt)
    },
    async cancel(){push(null)},releaseLock(){}
 }
 const port={open:async c=>A.equal(c.baudRate,115200),close:async()=>{closed=true},
    writable:{getWriter:()=>bridge},readable:{getReader:()=>bridge}}
 global.document={hidden:false}
 Object.defineProperty(globalThis,'navigator',{value:{serial:{requestPort:async()=>port}},configurable:true})
 const s=a.initial(),lamp=a.lampLink(s,()=>{},()=>t)
 a.action(s,'go:build')
 try{
    await lamp.connect()
    A.equal(commands.length,0)
    const start=await run('',1)
    A.equal(start.active,null);A.equal(start.lines[0],'BG4 LIGHTS -1\r\n')
    receive(start)
    for(let i=0;!commands.length&&i<100;i++)await new Promise(resolve=>setTimeout(resolve,10))
    await turn()
    A(s.live&&commands.length===1)
    const send=async()=>{
       const n=commands.length,planned=a.guideSites(s)
       await lamp.send();await turn()
       A.equal(commands.length,n+1,s.alert||'no ack')
       const r=commands.at(-1)
       if(planned.length){
          A(r.seen.includes(planned[0]),r.text)
          A(r.seen.every(k=>planned.includes(k)))
       }else A.deepEqual(r.seen,[])
       return r
    }
    const sites=[]
    for(const hole of a.sockets){
       const q=a.initial()
       for(const id of ['go:build','pin:R1.1','hole:'+hole,'pin:R1.1'])a.action(q,id)
       s.w=q.w
       A.equal(a.guideSites(s)[0],hole)
       const r=await send()
       sites.push({hole,seq:+r.text.split(' ')[2],lit:r.seen})
    }
    A.equal(new Set(sites.map(v=>v.hole)).size,60)
    s.w=a.initial().w
    a.action(s,'probes')
    const probes=await send()
    const expired=await run('',1015)
    A.equal(expired.active,null)
    receive(expired);await turn()
    a.action(s,'go:studio')
    await send()
    await lamp.close()
    A(closed&&!s.live&&commands.at(-1).text.startsWith('BG4 DARK '))
    const refusal=await run('BG4 POWER 780 A1 -\n')
    A.equal(refusal.active,null);A(refusal.lines.includes('BG4 ERROR\r\n'))
    const result={host:'bundled lampLink',firmware:'main.py with mock time, pins, stdin and watchdog',
       mapping:'guide/pins.csv',tick_wrap_exercised:true,sites,probe:probes,link_commands:commands.length,
       expired_after_1015_ticks:expired.active===null,inhibited:true,wdt_feeds:refusal.feeds,pin_writes:refusal.writes}
    board.stdin.end()
    A.equal((await ended)[0],0)
    fs.writeFileSync(path.join(__dirname,'../data/firmware-loop.json'),JSON.stringify(result,null,2)+'\n')
    console.log('Main firmware loop confirmed all 60 cues, probe, tick wrap, heartbeat, watchdog feeds, timeout and output refusal on simulated pins.')
 }finally{board.stdin.end()}
}
exercise().catch(err=>{console.error(err);process.exitCode=1})
