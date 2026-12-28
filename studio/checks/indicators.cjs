'use strict'
// Native designer to the existing lamp-only serial client. No hardware I/O.
const A=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs')
const source=fs.readFileSync(path.join(__dirname,'../../docs/index.html'),'utf8')
const body=source.split('<script>')[1].split('</script>')[0].replace(/\nmountD\(\)\s*$/,'')
let now=0,selected=0,opened=0,closed=0,onRead,picker
const document={hidden:false}
const out=[]
const mock={
 async open(q){A.equal(q.baudRate,115200);opened++},
 async close(){closed++},
 readable:{getReader:()=>({read:async()=>new Promise(resolve=>{onRead=resolve}),releaseLock(){},async cancel(){onRead?.({done:true});onRead=null}})},
 writable:{getWriter:()=>({async write(bytes){
   const s=new TextDecoder().decode(bytes)
   A.match(s,/^BG4 (CUE|DARK) [0-9]+ [A-E0-9-]+ [A-E0-9,-]+\n$/)
   out.push(s.trim())
 },releaseLock(){}})}
}
const navigator={serial:{requestPort:async()=>{
 selected++
 if(picker)await picker
 return mock
}}}
const turn=()=>new Promise(resolve=>setImmediate(resolve))
async function receive(data){A(onRead);onRead({done:false,value:new TextEncoder().encode(data+'\r\n')});await turn()}
const {x,u}=new Function('navigator','document',body+
 '\nconst s=createF();openBG(s,""); return {x:DockBG,u:DockBG.fresh(s)}')(navigator,document)
const go=(...steps)=>steps.forEach(id=>x.action(u,id))
const next=async(client,...steps)=>{go(...steps);await client.tick();await turn()}
async function exercise(){
 const client=x.bindLights(u,()=>true,()=>{},()=>now)
 go('lab:launch:passive','lab:tab:Assemble','lab:select:C1.1','lights')
 A.deepEqual(x.lampState(u).sites,['D7','D9'])
 A.match(x.render(u),/steady/)
 A.equal(selected,0)
 const before=x.product(u).rev
 await client.connect();A.equal(out.length,0);A.equal(opened,1)
 await receive('BG4 LIGHTS -1')
 A.equal(out[0],'BG4 CUE 0 D7 D9');A.equal(u.lightState,'linked')
 await receive('BG4 ACK 0')
 await next(client,'lab:socket:E7')
 A.equal(out.at(-1),'BG4 CUE 1 E9 E7')
 await receive('BG4 ACK 1')
 await next(client,'lab:fill','lab:probes')
 const sites=x.lampState(u).sites
 A.equal(new Set(sites).size,3)
 A.equal(out.at(-1),'BG4 CUE 2 '+sites[0]+' '+sites.slice(1).join(','))
 await receive('BG4 ACK 2')
 await next(client,'lab:tab:Inspect')
 A.equal(out.at(-1),'BG4 DARK 3 - -')
 A.equal(closed,1);A(!u.lightState)
 A(!x.assessedLab(x.currentLab(u)).facts.current)
 A.equal(x.product(u).rev,before)
 go('lab:tab:Assemble','lights');await client.connect()
 const n=out.length
 await receive('unrecognized serial endpoint');A(!u.lightState);A.equal(out.length,n)
 let resolvePick
 picker=new Promise(resolve=>{resolvePick=resolve})
 const late=client.connect();go('lab:leave');client.sync();resolvePick()
 await late;picker=null;A.equal(opened,2);A(!u.lightState)
 go('lab:launch:passive','lab:tab:Assemble','lights');await client.connect()
 await receive('BG4 LIGHTS 45')
 now+=631
 await client.tick();await turn();A(!u.lightState)
 go('lights');await client.connect();await receive('BG4 LIGHTS 80')
 await receive('BG4 ACK 81')
 document.hidden=true;client.sync();await turn()
 A(!u.lightState);A.equal(closed,opened)
 document.hidden=false;go('lab:launch:active','lab:tab:Assemble')
 A(!x.lampState(u).eligible)
 go('lab:launch:case','lab:tab:Assemble');A(!x.lampState(u).eligible)
 console.log(JSON.stringify({selected,opened,closed,transcript:out,physical:false}))
}
exercise().catch(e=>{console.error(String(e.stack||e).slice(0,900));process.exitCode=1})
