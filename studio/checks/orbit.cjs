'use strict'
// Exercise the generated UI. Recompute the projected centres from the
// deck coordinates, viewing angles and perspective, without the hit map.
const a=require('../api.cjs'),x=a.DockBG,A=require('node:assert/strict')
const act=(u,...ops)=>{for(const op of ops)x.action(u,op)}
const make=id=>{
 const u=x.fresh(a.start())
 x.launchStation(u,id)
 if(id==='passive')act(u,'lab:tab:Assemble','lab:toggle')
 return u
}
const holes=Array.from({length:60},(_,i)=>'ABCDE'[i%5]+(1+Math.floor(i/5)))
function reference(q){
 const mini=q.core.w.surface==='mini',rad=Math.PI/180
 const yaw=q.angle.yaw*rad,tilt=q.angle.tilt*rad
 const c=Math.cos(yaw),s=Math.sin(yaw),t=Math.cos(tilt),v=Math.sin(tilt)
 function project(x,y,z){
    x-=38.1;y-=57.785/2
    const u=c*x-s*y,f=s*x+c*y,scale=265/(265-f*t-z*v)
    return [u*scale,(v*f-t*z)*scale]
 }
 const corners=[]
 for(const x of [-1,77])for(const y of [-1,59])for(const z of [-4,16])corners.push(project(x,y,z))
 const [left,top]=[0,1].map(i=>Math.min(...corners.map(p=>p[i])))
 const [right,bottom]=[0,1].map(i=>Math.max(...corners.map(p=>p[i])))
 const m=q.angle.zoom*(mini?1.48:1)*Math.min(794/(right-left),405/(bottom-top))
 return name=>{
    const row='ABCDE'.indexOf(name[0]),i=Number(name.slice(1))-1
    const [a,b]=project(mini?17.78+2.54*i:7.62+5.08*i,(mini?16.51:10.795)+2.54*row,4.7)
    return [405+(a-(left+right)/2)*m,207.5+(b-(top+bottom)/2)*m]
 }
}
let picks=0,angles=0,closeups=0,refused=0
for(const id of ['passive','mini']){
 const u=make(id),q=x.currentLab(u),w=q.core.w
 const before=JSON.stringify(w)
 const active=x.lampState(u)
 for(const [width,height] of [[295,220],[804,366]]){
   u.narrow=width<500
   for(const yaw of [-100,-37,-17,0,79,177]){
      for(const tilt of [31,51,90]){
         Object.assign(q.angle,{yaw,tilt})
         const ui=x.render(u),project=reference(q)
         A.match(ui,/data-orbit/);A(!/NaN|Infinity|undefined/.test(ui))
         const view=ui.split('data-orbit>')[1].match(/viewBox="([^"]+)"/)[1].split(' ').map(Number)
         const box={left:28,top:64,width,height}
         const k=Math.min(width/view[2],height/view[3])
         for(const h of holes){
            const [a,b]=project(h)
            A(a>=view[0]&&a<=view[0]+view[2]&&b>=view[1]&&b<=view[1]+view[3],'Socket clipped at '+h+' on '+id)
            const cx=28+width*.5+(a-view[0]-view[2]*.5)*k,cy=64+height*.5+(b-view[1]-view[3]*.5)*k
            A.equal(x.projectedSocket(q,box,cx,cy),h,id+' '+h+' yaw '+yaw+' tilt '+tilt)
            picks++
         }
         A.equal(x.projectedSocket(q,box,-100,-100),null)
         angles++
      }
   }
   act(u,'orbit:home','orbit:closeup')
   for(const h of ['A1','B5','D7','E12']){
      act(u,'orbit:peek:'+h);x.render(u)
      A.equal(x.projectedSocket(q,{left:30,top:50,width,height},30+width/2,50+height/2),h)
      closeups++
   }
   act(u,'orbit:home')
 }
 A.equal(JSON.stringify(w),before)
 A.deepEqual(x.lampState(u).sites,active.sites)
 const lead=w.selected,site=w.plan.map[lead],near='C'+site.slice(1)
 act(u,'orbit:peek:'+near)
 A(x.scenePoint(q).ok)
 A.equal(x.scenePoint(q).trialPlan.map['R1.2'],'C7')
 x.render(u)
 A.equal(JSON.stringify(w),before)
 A.deepEqual(x.lampState(u).sites,active.sites)
 A.throws(()=>act(u,'orbit:place:'+site));refused++
 act(u,'orbit:place:'+near)
 A.equal(w.placed[lead],near)
 A.equal(w.plan.map['R1.2'],'C7','Preserve the existing footprint on a row-only change')
 A.equal(x.scenePoint(q),null)
 const remaining=w.selected
 act(u,'orbit:peek:'+near)
 A.equal(x.scenePoint(q).found,lead);A(!x.scenePoint(q).ok)
 A.throws(()=>act(u,'orbit:place:'+near));refused++
 act(u,'orbit:focus:'+near)
 A.equal(w.selected,lead)
 act(u,'lab:select:'+remaining,'orbit:peek:'+site)
 A(!x.scenePoint(q).ok);A.throws(()=>act(u,'orbit:place:'+site));refused++
 const again=w.plan.map[remaining]
 act(u,'orbit:peek:'+again,'lab:undo')
 A(!x.scenePoint(q));A.throws(()=>act(u,'orbit:place:'+again));refused++
 act(u,'lab:fill','lab:probes')
 A.throws(()=>act(u,'orbit:peek:'+near));refused++
 A.match(x.render(u),/Return · 0/)
 act(u,'lab:probes','lab:inspect')
 A(x.assessedLab(q).facts.matched)
 const recorded=JSON.stringify(w)
 A.throws(()=>act(u,'orbit:place:'+near));refused++
 A.equal(recorded,JSON.stringify(w))
}
{
 const u=make('mini'),q=x.currentLab(u)
 x.turnBoard(q,1000,-1000);A.equal(q.angle.tilt,90)
 x.turnBoard(q,0,1000);A.equal(q.angle.tilt,29)
 A.throws(()=>x.turnBoard(q,NaN,1))
 A.throws(()=>act(u,'lab:rotate:9999'))
 act(u,'orbit:peek:A1')
 A.equal(x.sceneStep(q,'ArrowLeft'),'A1');A.equal(x.sceneStep(q,'ArrowUp'),'A1')
 A.equal(x.sceneStep(q,'ArrowDown'),'B1');A.equal(x.sceneStep(q,'ArrowRight'),'A2')
 act(u,'lab:toggle')
 A(!x.scenePoint(q));A.throws(()=>act(u,'orbit:place:A1'))
}
console.log(JSON.stringify({angles,picks,closeups,refused,hardware:false}))
