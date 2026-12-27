'use strict'
const a=require('../index.cjs'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const out=process.argv[2],keep=process.argv.includes('--record')
if(!out||fs.existsSync(out)&&fs.readdirSync(out).length)throw Error('Choose a fresh frame directory.')
fs.mkdirSync(out,{recursive:true})
const data={target:'Simulated decisions, illustrative travel, stationary controls. No display or mechanical performance measurement.',runs:[],adjacent:[],ticks:0}
const save=(key,value)=>fs.writeFileSync(path.join(out,key),value)
const home=a.createF(),f=home.e.product
a.action(home,'f-hot:0')
const rising=a.traceForF(f),contact=a.firstTimingF(rising)
A.deepEqual(contact.map(t=>rising[t.at].ms),[510,520,670])
A.equal(rising[65].on,false)
A.equal(rising[66].on,true)
A.equal(rising[66].pose,0)
A.equal(rising[66].held,150)
A.equal(rising[51].held,0)
A(rising.every((q,i)=>i===0||q.travel>=rising[i-1].travel-1e-13))
A(rising[90].travel>.99)
A.equal(rising[39].pose,0)
// Check the continuous step and its nearest rendered position. Rendering
// should keep moving until it reaches the actual final illustrated position.
for(let n=0;n<=40;n++){
 const x=1-(1+.3*n)*Math.exp(-.3*n),q=rising[66+n]
 A(Math.abs(q.travel-x)<1e-12)
 A(Math.abs(q.pose/8-x)<.0041,'Visual lag at sample '+n)
}
A.equal(rising[f.stopAt].pose,8)
A.equal(rising[106].pose,8)
A(new Set(rising.slice(66,91).map(q=>q.pose)).size>=18)
const keyPositions=v=>v.buttons.map(q=>[q.id.split(':')[0],q.x,q.y,q.w,q.h])
function snapshots(s,id,range,wide=1440){
 const f=s.e.product,rows=a.traceForF(f)
 let prior=null
 for(let i=range[0];i<=range[1];i++){
    a.action(s,'cursor',i/399)
    const v=a.renderScreen(s,wide,true),q=rows[i]
    A.equal(f.at,i)
    A.equal(q,a.pointNowF(f))
    if(prior)A.deepEqual(prior,keyPositions(v),'Control moved on '+id+' at '+q.ms)
    prior=keyPositions(v)
    const positions=v.buttons.find(b=>b.id==='f-hot:0')
    const x=positions.x,y=positions.y,w=positions.w/.48,h=positions.h
    // Cut the actual SVG viewport to the instrument. The timeline labels below
    // it are derived from this exact 10 ms sample in the same render call.
    const svg=v.svg.replace(/^<svg[^>]+>/,'<svg xmlns="http://www.w3.org/2000/svg" width="800" height="380" viewBox="'+[x,y,w,h].join(' ')+'">')
    save(id+'-'+i+'.svg',svg)
    if(i===range[0]||i===range[1]||[51,66,71].includes(i))save('full-'+id+'-'+i+'.svg',v.svg)
    data.adjacent.push({id,i,ms:q.ms,drive:q.drive,filtered:q.volts,held:q.held,condition:q.met,on:q.on,pose:q.pose,travel:q.travel})
 }
}
snapshots(home,'rise',[49,90])
a.action(home,'cursor',f.stopAt/399)
a.action(home,'f-hot:0')
const falling=a.traceForF(f)
A(falling.every((q,i)=>i===0||q.travel<=falling[i-1].travel+1e-13))
A.equal(falling[f.stopAt].pose,0)
snapshots(home,'drop',[49,81])
const fan=a.createF('desk')
a.action(fan,'f-hot:0')
snapshots(fan,'fan',[64,94])
const ff=fan.e.product,spin=a.traceForF(ff),state=spin[ff.stopAt]
A(state.on&&state.motor>.97)
a.action(fan,'cursor',ff.stopAt/399)
a.action(fan,'f-hot:0')
const coast=a.traceForF(ff),off=coast.findIndex(r=>!r.on)
A(off>=50&&coast[off].motor>.97&&coast[ff.stopAt].motor<.01)
A.equal(coast[49].pose,state.pose)
A(coast.slice(off).every(r=>r.inset.startsWith('coast-')))
A(new Set(coast.slice(off,off+26).map(r=>r.pose)).size>=14)
snapshots(fan,'coast',[off,off+30])
for(let j=off;j<off+34;j++)A(Math.abs(coast[j].motor-Math.exp(-(j-off)/12))<1e-11)
for(const at of [52,65,67,71,81]){
 const flip=a.createF(),g=flip.e.product
 a.action(flip,'f-hot:0')
 let stamp=0
 do{
   a.advanceE(flip,stamp)
   stamp+=50
 }while(g.replay&&g.at<at)
 const prefix=a.traceForF(g).slice(0,g.at+1)
 A(g.replay)
 a.action(flip,'f-hot:1')
 const fresh=a.traceForF(g)
 A.equal(g.at,prefix.length)
 A.deepEqual(fresh.slice(0,g.at),prefix)
 A(!fresh[g.stopAt].on&&fresh[g.stopAt].pose===0)
 A(fresh.every(q=>q.travel>=-1e-8&&q.travel<=1+1e-8))
}
for(let [id] of a.presetsF){
 const s=a.createF(id),f=s.e.product
 const actions=[]
 // On the supported manual gesture, the remote world level is supplied
 // immediately, without pretending that the controller has already reacted.
 a.action(s,'f-hot:0')
 const trace=a.traceForF(f),timeline=a.firstTimingF(trace)
 A(f.replay);A.equal(f.at,50)
 for(let t=0;t<30000&&f.replay;t+=50){
    const previous=f.at
    a.advanceE(s,t)
    A(f.at>=previous)
    A.equal(a.pointNowF(f),trace[f.at])
    actions.push(f.at)
 }
 A(!f.replay&&actions.length>1)
 A(a.pointNowF(f).on)
 A.equal(f.at,f.stopAt)
 A.deepEqual(a.firstTimingF(trace).map(q=>q.at),timeline.map(q=>q.at))
 A.equal(trace[timeline.at(-1).at].on,true)
 data.ticks+=actions.length
 data.runs.push({id,actions,timing:timeline,deadline:f.d.deadline})
 const start=f.at;a.advanceE(s,40000);A.equal(f.at,start)
 a.action(s,'f-world:pulse')
 A(!a.traceForF(f).some(q=>q.on),id+' false pulse')
 const p=a.firstTimingF(a.traceForF(f))
 A(!p.some(q=>q.name==='Request'&&q.value===undefined))
}
const low=a.presetF().lanes[0],high=a.presetF().lanes[1]
A(!a.highLevelF(low,.30));A(a.highLevelF(high,.35))
const noisy=a.createF()
a.action(noisy,'f-page:replay');a.action(noisy,'f-sample')
a.action(noisy,'f-record')
const rows=a.traceForF(noisy.e.product)
const marks=a.firstTimingF(rows)
A(rows.some(v=>v.on))
A.equal(marks[2].value,'No request','A later sustained stimulus cannot count as a response to a shorter one')
A.equal(data.runs.length,8);A.equal(data.adjacent.length,137)
const text=JSON.stringify(data,null,2)+'\n'
save('frames.json',text)
if(keep)fs.writeFileSync(path.join(__dirname,'../data/frames.json'),text)
console.log('Frame series passed.',data.adjacent.length,'consecutive views,',data.runs.length,'manual traces and',data.ticks,'simulation clock updates.')

