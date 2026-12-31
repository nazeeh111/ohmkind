'use strict'
// Trace the shipped board data. Use a separate all-pairs table on split
// track vertices as the reference. No acquisition, CAD or fabrication.
const A=require('node:assert/strict')
const api=require('../api.cjs'),x=api.DockBG
const create=id=>x.fresh(api.start(id))
const press=(u,...ops)=>ops.forEach(id=>x.action(u,id))
function clean(u){
 const html=x.render(u)
 A(!/NaN|\bundefined\b|Infinity|rx="#|stroke="0\./.test(html))
 return html
}
function distances(b){
 const ids=b.pads.map(p=>p.key)
 const edges=[]
 function add(a,b,w){
    for(const k of [a,b])if(!ids.includes(k))ids.push(k)
    edges.push([ids.indexOf(a),ids.indexOf(b),w])
 }
 // Only trace endpoints and through-pads can be junctions on these cards.
 // Unlike the app, enumerate intersections before compressing long runs.
 for(const t of b.tracks){
    const points=new Map(),horizontal=t.y1===t.y2
    const enter=(x,y,cap)=>{
       if(x<Math.min(t.x1,t.x2)||x>Math.max(t.x1,t.x2)||y<Math.min(t.y1,t.y2)||y>Math.max(t.y1,t.y2))return
       const vertex=[x,y,t.net,t.side].join(' ')
       points.set(horizontal?x:y,vertex)
       if(cap)add(vertex,cap,0)
    }
    for(const pad of b.pads)if(pad.net===t.net)enter(pad.x,pad.y,pad.key)
    for(const p of b.tracks)if(p.net===t.net&&p.side===t.side){
       enter(p.x1,p.y1);enter(p.x2,p.y2)
       if(horizontal&&p.x1===p.x2&&t.y1>=Math.min(p.y1,p.y2)&&t.y1<=Math.max(p.y1,p.y2))enter(p.x1,t.y1)
       if(!horizontal&&p.y1===p.y2&&t.x1>=Math.min(p.x1,p.x2)&&t.x1<=Math.max(p.x1,p.x2))enter(t.x1,p.y1)
    }
    const order=[...points.keys()].sort((a,b)=>a-b)
    for(let j=1;j<order.length;j++)add(points.get(order[j-1]),points.get(order[j]),order[j]-order[j-1])
 }
 const unit=1e5
 for(const p of b.parts)if(p.type!=='header')add(p.pads[0].key,p.pads[1].key,unit)
 const cost=ids.map((_,i)=>ids.map((_,j)=>i===j?0:Infinity))
 for(const [a,z,n] of edges)cost[a][z]=cost[z][a]=Math.min(cost[a][z],n)
 for(let k=0;k<ids.length;k++)for(const row of cost)for(let j=0;j<ids.length;j++)row[j]=Math.min(row[j],row[k]+cost[k][j])
 return (i,j)=>[Math.floor(cost[i][j]/unit),+((cost[i][j]%unit)*.635).toFixed(3)]
}
let combinations=0,runs=0,renderings=0
for(const [id] of api.presetsF){
 const u=create(id),f=x.product(u),b=api.boardForF(f)
 const original=JSON.stringify(b),lookup=distances(b)
 for(const [i,p] of b.pads.entries())for(const [j,q] of b.pads.entries()){
    const route=x.cuRoute(b,p.key,q.key)
    if(i===j){A.equal(route,null);continue}
    A(route&&!route.physical)
    A.deepEqual([route.refs.length,route.mm],lookup(i,j))
    A.equal(route.refs.length===0,p.net===q.net)
    for(const leg of route.path)if(leg.points){
       const points=leg.points
       for(let k=1;k<points.length;k++){
          const [a,z]=[points[k-1],points[k]]
          A.equal(Math.hypot(a[0]-z[0],a[1]-z[1]),1)
          A(b.tracks.some(t=>t.net===leg.net&&t.side===leg.side&&
             [a,z].every(([x,y])=>x>=Math.min(t.x1,t.x2)&&x<=Math.max(t.x1,t.x2)&&y>=Math.min(t.y1,t.y2)&&y<=Math.max(t.y1,t.y2))))
       }
       runs++
    }
    combinations++
 }
 press(u,'cu:example:A')
 for(const [w,h] of [[310,300],[780,420],[1275,660]]){
    u.width=w;u.height=h;u.narrow=w<690
    for(const side of ['front','back','both']){
       press(u,'layer:'+side)
       const view=clean(u)
       A.equal(view.match(/data-aim="cu:pad:/g).length,b.pads.length)
       A.equal((view.match(/data-aim="cu:net:/g)||[]).length,b.tracks.filter(t=>side==='both'||t.side===(side==='back'?1:0)).length)
       A.equal(u.canvas.points.filter(q=>q.p).length,b.parts.length)
       renderings++
    }
 }
 A.equal(JSON.stringify(b),original)
}
// Different layers crossing in projection share no conductor. A real
// through pad on that network, placed at the crossing, joins the two.
const s={passed:true,parts:[],pads:[['X',1,2],['Y',2,3]].map(([key,x,y])=>({key,x,y,net:'GND'})),
 tracks:[{side:0,net:'GND',x1:1,y1:2,x2:3,y2:2},{side:1,net:'GND',x1:2,y1:1,x2:2,y2:3}]}
A.equal(x.cuRoute(s,'X','Y'),null)
s.tracks[1].side=0
A.equal(x.cuRoute(s,'X','Y').mm,1.27)
s.tracks[1].side=1
s.pads.push({x:2,y:2,key:'Z',net:'OTHER'})
A.equal(x.cuRoute(s,'X','Y'),null)
s.pads[2].net='GND'
A.equal(x.cuRoute(s,'X','Y').mm,1.27)
A.equal(x.cuRoute({...s,passed:false},'X','Y'),null)
const u=create('fern')
press(u,'cu:example:A')
const f=x.product(u),r=x.cuInfo(u).path
A.deepEqual(r.refs,['R1'])
A.equal(r.mm,13.97)
A.equal(u.panel,'paths')
const trace=api.traceForF(f),expected=trace.map(p=>p.drive[0]-p.volts[0])
A.deepEqual(x.cuSignal(u).values,expected)
press(u,'cu:peak')
const peak=x.cuSignal(u).value
A.equal(Math.abs(peak),Math.max(...expected.map(Math.abs)))
press(u,'cu:reverse')
A.equal(x.cuSignal(u).value,-peak)
press(u,'cu:schematic')
A.equal(u.page,'Schematic')
A.match(clean(u),/Back to copper/)
press(u,'view:copper','cu:model')
A.equal(u.view,'assembled')
A.match(clean(u),/Back to copper/)
press(u,'view:copper','cu:clear')
x.change(u,'cu:from','J1.2')
x.change(u,'cu:to','J4.2')
A.equal(x.cuSignal(u).value,0)
A.equal(x.cuInfo(u).path.mm,36.83)
press(u,'layer:front')
A.match(clean(u),/Part of this route is hidden/)
press(u,'layer:both','cu:pad:J1.1','cu:pad:C1.2')
A.deepEqual(x.cuInfo(u).path.refs,['R1','C1'])
A.match(clean(u),/blocks steady current/)
A.throws(()=>press(u,'cu:pad:unknown'))
const saved=u.build.wires
u.build.wires=[]
A(!x.cuSignal(u))
A.throws(()=>press(u,'cu:peak'))
u.build.wires=saved
press(u,'cu:part:R1')
u.component='12 kΩ'
press(u,'value')
A(u.trial&&x.cuInfo(u).path)
press(u,'accept')
A(!x.cuInfo(u).path)
A.equal(u.focusNet,'')
console.log(JSON.stringify({boards:api.presetsF.length,combinations,runs,renderings,peakDifferenceV:peak,
 layersSeparated:true,expiry:true,physical:false,hardwarePermit:false}))
