// Projected socket previews share the model's camera. They never place a
// lead, change a measurement or send indicator commands on their own.
const lastProjection=new WeakMap()
function sceneReady(q){
 const w=q?.core.w
 return !!(q?.scene&&q.tab==='Assemble'&&w&&!w.readOnly&&!w.waitingE)
}
function orbitAction(u,op,arg){
 const q=currentLab(u)
 requireBG(u.lab?.active&&!u.modal&&sceneReady(q),'Return to an active 3D assembly.')
 return peekAction(q,op,arg)
}
function sceneStep(q,k){
 const w=q.core.w,site=scenePoint(q)?.h||w.placed[w.selected]||w.plan.map[w.selected]
 const i=clip(rowOf(site)+(k==='ArrowDown')-(k==='ArrowUp'),0,4)
 const j=clip(column(site)+(k==='ArrowRight')-(k==='ArrowLeft'),1,12)
 return 'ABCDE'[i]+j
}
function sceneSample(q,h){
 const w=q.core.w,k=w.selected
 requireBG(sceneReady(q)&&!q.core.probes&&sockets.includes(h),'Choose a socket in the assembly view.')
 const found=w.plan.keys.find(id=>w.placed[id]===h)
 let note='',ok=false,trialPlan=null
 if(found)note=found+' already uses '+h+'.'
 else if(w.conflict)note='Resolve the conflicting lead first.'
 else if(w.placed[k])note=k+' is seated in '+w.placed[k]+'. Remove it first to change the position.'
 else{
    try{
       const trial=adapt(w.d,{...w.placed,[k]:h},w.plan)
       requireBG(provePlan(w.d,trial.map),'This socket changes the circuit.')
       ok=true;trialPlan=trial
       note=trial.map[k]===w.plan.map[k]?'This is the suggested socket.':'The connections can stay the same.'
    }catch(e){note='This placement would change the connections.'}
 }
 return {h,found,k,ok,note,rev:w.rev,trialPlan}
}
function scenePoint(q){
 const p=q.inspected,w=q.core.w
 if(!p||!sceneReady(q)||q.core.probes||p.k!==w.selected||p.rev!==w.rev)return null
 return sceneSample(q,p.h)
}
function peekAction(q,op,arg){
 requireBG(sceneReady(q),'Open the 3D assembly first.')
 if(op==='closeup'){
    requireBG(!q.core.probes,'Hide probe cues to zoom in.')
    q.closeup=!q.closeup;return
 }
 if(op==='home'){
    q.angle={yaw:-17,tilt:51,zoom:1.045}
    q.inspected=null;q.closeup=false;return
 }
 if(op==='clear'){q.inspected=null;return}
 if(op==='peek'){
    const {k,rev,h}=sceneSample(q,arg)
    q.inspected={k,rev,h};return
 }
 const here=scenePoint(q)
 requireBG(here&&here.h===arg,'Select the socket again.')
 if(op==='focus'){
    requireBG(here.found,'Choose an occupied socket.')
    labFocus(q,here.found)
 }else{
    requireBG(op==='place'&&here.ok,'Preview an available socket for the selected lead.')
    editLab(q,'socket',here.h)
 }
 q.inspected=null
}
function turnBoard(q,dx,dy){
 requireBG(sceneReady(q)&&[dx,dy].every(finite),'The assembly view changed.')
 q.angle.yaw=(q.angle.yaw+dx*.44)%360
 q.angle.tilt=clip(q.angle.tilt-dy*.36,29,90)
}
function projectedSocket(q,rect,clientX,clientY){
 const data=lastProjection.get(q)
 if(!data||q.core.probes||!sceneReady(q)||!rect.width||!rect.height)return null
 const {spots,w,h,x,y}=data
 const zoom=Math.min(rect.width/w,rect.height/h)
 const a=(clientX-rect.left-rect.width*.5)/zoom+x+w*.5
 const b=(clientY-rect.top-rect.height*.5)/zoom+y+h*.5
 if(!(a>=x&&a<=x+w&&b>=y&&b<=y+h))return null
 // A tap between two almost equally close sockets stays unassigned.
 const nearest=spots.map(([site,c,r])=>[site,Math.hypot(c-a,r-b)]).sort((a,b)=>a[1]-b[1])
 if(nearest[0][1]>.99*nearest[1][1]||nearest[0][1]>1.7*data.scale)return null
 return nearest[0][0]
}
function sceneDrawing(q,narrow=false){
 const {w}=q.core,g=new Canvas(810)
 const sample=scenePoint(q)
 const illustrated=sample?.trialPlan?{...w,plan:sample.trialPlan}:w
 const world={w:illustrated,view:q.angle,layer:'scope',explode:false,probes:q.core.probes,probeSites:q.core.probeSites,interactive:true}
 modelView(g,world,0,0,810,415,'build')
 const {holes:spots,scale}=world.sceneRegion
 const target=sample?.h||w.placed[w.selected]||w.plan.map[w.selected]
 const [,ax,ay]=spots.find(s=>s[0]===target)
 const close=q.closeup&&!world.probes
 const W=close?(narrow?205:342):narrow&&w.surface==='mini'?576:810,H=close?(narrow?149:187):415
 const x=close?ax-W/2:(810-W)/2,y=close?ay-H/2:0
 // A new callout is drawn after the components so the label and ring
 // correspond to the previewed hole, even when the part spans that hole.
 if(world.probes){
    for(const [j,site] of world.probeSites.entries()){
       const [,cx,cy]=spots.find(s=>s[0]===site)
       const ink=[orange,green,'#adc9ff'][j]
       g.circle(cx,cy,Math.max(6,scale*1.48),'#182328',ink,2)
       g.mid(cx,cy,['I','O','0'][j],Math.max(8,scale*1.6),ink,660,true)
    }
 }else{
    const ink=sample?sample.found?'#345574':sample.ok?'#087356':'#a33f16':'#9f431e'
    const mult=close ? .68 : narrow ? 1.24 : 1
    const radius=clip(scale*1.3,6,15)
    const xc=clip(ax,x+27*mult,x+W-27*mult),yc=clip(ay-47*mult,y+15*mult,y+H-18*mult)
    g.circle(ax,ay,radius,'none','#f9fffc',3.8*mult)
    g.circle(ax,ay,radius,'none',ink,2.4*mult)
    g.line(xc,yc+10*mult,ax,ay-radius,ink,2*mult,'4 3')
    g.rect(xc-21*mult,yc-13*mult,42*mult,26*mult,ink,6*mult,'#f5fffc',1.3*mult)
    g.mid(xc,yc,target,15*mult,'#fff',650,true)
 }
 lastProjection.set(q,{spots,w:W,h:H,x,y,scale})
 return stage(g,810,415,'assembly').replace('viewBox="0 0 810 415"','viewBox="'+[x,y,W,H].join(' ')+'"')
}
function sceneRibbon(q){
 const p=scenePoint(q)
 const hint=q.core.probes?'Input · I      Output · O      Return · 0':q.closeup?'Drag to rotate. Select a hole to check it.':'Drag to rotate or select a hole to preview it.'
 if(!p)return `<div class="od-hint">${esc(hint)}</div>`
 const action=p.found?btn('orbit:focus:'+p.h,'Select '+p.found,'aperture','dg-out'):
    p.ok?btn('orbit:place:'+p.h,'Place in '+p.h,'plus','dg-out'):''
 return `<div class="od-peek ${!p.ok&&!p.found?'od-bad':''}">
   <div><b>${esc(p.found?'Socket '+p.h:'Preview · '+p.k+' → '+p.h)}</b><span>${esc(p.note)}</span></div>
   <div>${action}${mini('orbit:clear','x','Close socket preview','dg-light')}</div></div>`
}
function stationShape(ctx){
 const {q,w}=ctx
 const p=scenePoint(q),site=p?.h||w.placed[w.selected]||w.plan.map[w.selected]
 const title=q.core.probes?'Probe positions. Use Rotate left or Rotate right to turn the board.':
   '3D assembly at '+site+'. Arrow keys preview nearby holes. Tab to review the action or choose Hole map. Escape clears the preview.'
 return `<div class="lb-shape od-view" tabindex="0" role="group" aria-label="${quote(title)}" data-orbit>${sceneDrawing(q,ctx.narrow)}</div>
  ${sceneRibbon(q)}`
}
