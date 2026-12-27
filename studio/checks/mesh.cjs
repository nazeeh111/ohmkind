'use strict'
// Check geometry from the exported vertices, independently of viewer paths.
const a=require('../api.cjs'),A=require('node:assert/strict')
function solid(text){
 const facets=[...text.matchAll(/facet normal (.+)\nouter loop\nvertex (.+)\nvertex (.+)\nvertex (.+)\nendloop\nendfacet/g)]
 A(facets.length>20)
 const triangles=[],edges=new Map()
 let vol=0
 const dot=(p,q)=>p.reduce((r,n,i)=>r+n*q[i],0)
 const cross=(p,q)=>[0,1,2].map((_,i)=>p[(i+1)%3]*q[(i+2)%3]-p[(i+2)%3]*q[(i+1)%3])
 const sub=(p,q)=>p.map((u,i)=>u-q[i])
 for(const row of facets){
   const [normal,p,q,r]=row.slice(1).map(s=>s.split(' ').map(Number))
   A(dot(cross(sub(q,p),sub(r,p)),normal)>0)
   const points=[p,q,r]
   vol+=dot(p,cross(q,r))/6
   triangles.push(points)
   points.forEach((v,i)=>{
      const other=points[(i+1)%3],keys=[v.join(','),other.join(',')]
      const key=[...keys].sort().join('/')
      const e=edges.get(key)||[]
      e.push(keys[0]<keys[1]?1:-1)
      edges.set(key,e)
   })
 }
 for(const e of edges.values()){A.equal(e.length,2);A.equal(e[0]+e[1],0)}
 A(vol>0)
 // Ray from +Z through the cut plane. All facets on this surface are axis-aligned.
 function covers(x,y,z){
    return triangles.some(ps=>{
       if(ps.some(v=>Math.abs(v[2]-z)>1e-5))return false
       const sides=ps.map((p,i)=>{const q=ps[(i+1)%3];return (q[0]-p[0])*(y-p[1])-(q[1]-p[1])*(x-p[0])})
       return sides.every(n=>n>=-1e-6)||sides.every(n=>n<=1e-6)
    })
 }
 return {vol,covers}
}
let trials=0
for(const id of ['fern','dusk','path','desk']){
 const s=a.start(id),f=s.e.product
 for(const move of [null,'bg:move:0:1','bg:move:1:0','bg:case']){
   if(move){a.action(s,'bg:part:J1');a.action(s,move)}
   const c=a.caseBG(f),b=a.boardForF(f)
   A.deepEqual(c.issues,[])
   const tray=solid(a.housingSTLBG(c,false)),cover=solid(a.housingSTLBG(c,true))
   const footprint=c.outerW*c.outerH
   const area=footprint-(c.outerW-2*c.wall)*(c.outerH-2*c.wall)
   const seat=(c.outerW-2*c.wall)*(c.outerH-2*c.wall)-(c.w-2*c.ledge)*(c.h-2*c.ledge)
   const target=footprint*c.base+area*(c.trayH-c.base)+seat*c.posts
   const lid=(footprint-c.holes.reduce((t,q)=>t+q.w*q.h,0))*c.cover+area*c.skirt
   A(Math.abs(tray.vol-target)<1e-3)
   A(Math.abs(cover.vol-lid)<1e-3)
   for(const p of b.parts.filter(v=>v.type==='header')){
      const X=c.ox+p.mx*.635,Y=c.oy+p.my*.635
      for(const sign of [-1,1]){
         A(!cover.covers(X,c.outerH-(Y+sign*(p.h*.635/2+.55)),0))
         A(cover.covers(X,c.outerH-(Y+sign*(p.h*.635/2+.7)),0))
      }
   }
   A(tray.covers(c.ox+c.ledge/2,c.outerH/2,c.base+c.posts))
   A(!tray.covers(c.ox+c.ledge+.1,c.outerH/2,c.base+c.posts))
   trials++
 }
}
console.log(trials+' tray and cover pairs · closed, oriented, volumes, seat and opening alignment passed.')
