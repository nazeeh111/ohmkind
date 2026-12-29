'use strict'
// The file is real and replaced atomically by the Python Station. The
// user-selected handle and millisecond clock are supplied by this fixture.
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict')
const {createHash}=require('node:crypto'),input=require('node:readline')
const html=fs.readFileSync(path.join(__dirname,'../../docs/index.html'),'utf8')
const code=html.split('<script>')[1].split('</script>')[0].replace(/\nmountD\(\)\s*$/,'')
const root=process.argv[2]
let ms=0,current,picks=0,reads=0
class Wall extends Date{static now(){return ms}}
const window={async showOpenFilePicker(o){
    A.equal(o.multiple,false)
    const file=path.join(root,current.series+'.json')
    picks++
    return [{async getFile(){
       A(fs.lstatSync(file).isFile())
       const bytes=fs.readFileSync(file)
       A.equal(createHash('sha256').update(bytes).digest('hex'),current.digest)
       reads++
       return {size:bytes.length,text:async()=>bytes.toString('utf8')}
    }}]
}}
const {app,start}=new Function('window','document','Date',code+
 '\nreturn {app:DockBG,start(){const s=createF();openBG(s,"");return DockBG.fresh(s)}}')(window,{hidden:false},Wall)
const data={example:{contact:0,expired:0,accepted:0},pair:[],hardwarePermit:false,physical:false,realTime:false}
let u,reader
const send=(...keys)=>keys.reduce((_,id)=>app.action(u,id),null)
const view=()=>app.checkStream(u,ms)
function acceptSnapshot(){
 const f=app.product(u)
 A.equal(app.monitorOp(u,'copy','',ms).monitor,'stop')
 reader.stop()
 A.equal(u.modal,'reviewFile')
 send('confirm-file')
 A.equal(app.product(u),f)
 const q=app.currentLab(u),ctx=app.assessedLab(q)
 A(ctx.w.readOnly)
 A.equal(ctx.facts.origin,'simulated')
 return ctx
}
async function takeFrame(){
 const {series,seq,revision}=current
 A(['sample','pair'].includes(series))
 ms=current.time
 if(seq===1){
    u=start()
    reader=app.bindMonitor(u,()=>true,()=>{},()=>ms)
    send('monitor')
    await reader.start()
 }else if(series==='pair'&&seq===2){
    send('monitor')
    await reader.start()
 }else await reader.poll()
 const state=view(),{m,facts,work}=state
 A(m.active, state.error||state.owner.alert||'Lost station')
 A.equal(m.seq,seq);A.equal(m.revision,revision)
 A.equal(m.lastTime,ms)
 if(!current.survey){
    A(!work);A(!facts)
    A.throws(()=>app.monitorOp(u,'copy','',ms))
    if(series==='sample')data.example.expired++
    return
 }
 A.equal(work.rev,revision);A(facts.current)
 if(series==='sample'){
    if(revision===1){
       A.equal(facts.poor,1);A.equal(facts.occupied,6);A.equal(facts.good,5)
       A(!facts.signals);A.equal(facts.finding,'contact');data.example.contact++
    }else{
       A.equal(facts.good,6);A(facts.accepted);data.example.accepted++
    }
    if(seq===465){
       ms+=750;A(view().work)
       ms+=1;A(!view().work)
       await reader.poll()
       A(!view().m.active);A(!view().work)
       data.example.ttlChecked=true
    }
    return
 }
 const {w,facts:accepted}=acceptSnapshot()
 const map=app.captureMap(w)
 A.equal(map.blocks.length,10);A.equal(map.revision,revision)
 A.equal(w.rev,revision)
 const checks=Object.fromEntries(Object.entries(w.report.checks).map(([k,t])=>[k,t.pass]))
 const record={rev:revision,decision:accepted.finding,blocks:map.blocks.length,channels:map.lanes.length,
    checks,stepAtOneMs:w.report.samples.step[19],accepted:accepted.accepted}
 data.pair.push(record)
 if(seq===1){
    A.equal(accepted.finding,'performance')
    A.deepEqual(checks,{dc:true,step:false,db:false,phase:false})
    send('compare:open','compare:part:C1')
    u.comparison.text='1uF'
    send('compare:value','compare:separate')
    const test=app.currentSeparation(u,u.comparison)
    A.equal(test.reading.revision,revision)
    A(test.reading.inProposed&&!test.reading.inOriginal)
    A(!accepted.accepted)
    send('compare:back','lab:edited')
    A(!app.captureMap(app.currentLab(u).core.w))
    A(!app.assessedLab(app.currentLab(u)).facts.current)
 }else{
    A.deepEqual(checks,{dc:true,step:true,db:true,phase:true})
    A(accepted.accepted);A.equal(accepted.finding,'healthy')
    A.deepEqual(w.observed.map(row=>row.revision),[7,8])
    A.deepEqual(w.trace.repeat.slice().sort(),['db','dc','identity','phase','step','structure'])
    send('lab:tab:History')
    const history=app.render(u)
    A.match(history,/3 of 4 signal checks failed/);A.match(history,/All four signal checks pass/)
    record.retested=w.trace.repeat
 }
}
async function main(){
 const lines=input.createInterface({input:process.stdin,crlfDelay:Infinity})
 for await(const line of lines){
    current=JSON.parse(line)
    if(current.done){
       A.equal(picks,3);A.equal(reads,469)
       A.deepEqual(data.example,{contact:300,expired:25,accepted:140,ttlChecked:true})
       A.equal(data.pair.length,2)
       console.log(JSON.stringify({...data,packets:468,picks,reads}));return
    }
    await takeFrame()
    console.log('ok '+current.seq)
 }
}
main().catch(e=>{console.error(String(e.stack||e).slice(0,700));process.exitCode=1;process.stdin.destroy()})
