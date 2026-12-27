// Guided exercises use fresh, local examples. Names in this table are the
// only values accepted from the URL. No file, command or value is decoded.
const liveGuidesF=Object.freeze({
 timer:{
   title:'Raise the flag',icon:'clockF',setup:[],
   steps:[
    ['f-hot:0','Let soil dry','The plant is damp. Make it dry while the light stays bright.'],
    ['f-mark:1','Rule met','The first dry reading is at 510 ms. Find when the filter catches up.'],
    ['f-look','See inside','The wait starts at 520 ms. Follow the soil signal through the device.'],
    ['f-mark:2','Output','The controller reads 1,006 out of 4,095. Jump to its first flag request.']
   ],
   end:'The request begins at 670 ms. The flag still needs time to move.'
 },
 shadow:{
   title:'A brief shadow',icon:'moonG',setup:['f-hot:0','f-mark:1','f-try'],
   steps:[
    ['f-alt:duration:10','100 ms','The wait starts at 520 ms. Shorten the shadow from 500 to 100 ms.'],
    ['f-alt:story:0','Wait resets','The flag request moved. Jump to the first change in the rule.'],
    ['f-alt:story:1','Wait restarts','At 540 ms it gets too dark. When does the filter recover?'],
    ['f-alt:story:2','Request starts','The rule holds again at 640 ms. Count a fresh 150 ms from there.']
   ],
   end:'The request moved from 670 to 790 ms. A 100 ms shadow cost 120 ms.'
 },
 response:{
   title:'One volt hides a fault',icon:'pulseG',setup:['f-page:records','f-series:ad2'],
   steps:[
    ['f-fit-evidence','Fit the curve','DC looks fine. At 1 ms the output is only 0.096 V. Try a slower curve.'],
    ['e-bmode:db','Gain','A fit can suggest extra capacitance. Check the gain for another clue.'],
    ['f-survey:edit','Replay edit','The filter loses too much signal. Replay the simulated repair.'],
    ['f-survey:fresh','New inspection','The previous readings have expired. Inspect the changed board.'],
    ['e-bmode:phase','Phase','Now the output is 0.637 V at 1 ms. Compare the phase as well.']
   ],
   end:'The fresh checks agree. A curve by itself cannot identify a bad part.'
 },
 contact:{
   title:'Same hole, new contact',icon:'pinF',setup:['f-page:records','f-series:contact'],
   steps:[
    ['f-survey:edit','Replay edit','B5 is occupied, but the contact measures 12.4 Ω. Replay reseating R1.'],
    ['f-survey:fresh','New inspection','The old reading expired. A fresh inspection must check contact again.']
   ],
   end:'R1 is still at B5. The reading fell to 0.234 Ω. Occupancy alone missed it.'
 },
 probe:{
   title:'The probe changes it',icon:'probe',setup:['f-page:probe'],
   steps:[
    ['f-meter:extra:0','0 pF','At 10 kHz the probe adds phase error. Remove the extra capacitance.'],
    ['f-meter:extra:5','5 pF','Now try another lead. Add 5 pF and watch the shift at the circuit.'],
    ['f-meter:hint:5','Try 3 kHz','The shift exceeds 5°. Try a lower frequency in this simulation.']
   ],
   end:'A different frequency changes the loading. It cannot recover the 10 kHz result.'
 },
 mask:{
   title:'A misleading reading',icon:'pulseG',setup:['f-page:receiver'],
   steps:[
    ['f-lead:case:1','Hidden error','The new receiver looks promising. Try extra loading and a timing offset.'],
    ['f-lead:bar:0','At the circuit','The display shows 4.822° of error. Check the circuit before trusting it.'],
    ['f-lead:view:board','Inspect board','The circuit shifted by 5.097°. Trace the signal through the draft board.'],
    ['f-lead:strip:6','Strip 6','Select the sixth input. Follow its copper to the amplifier.']
   ],
   end:'A better display can hide an error at the tap. This result stays withheld.'
 },
 rule:{
   title:'A rule that will not fit',icon:'ruleF',setup:['f-page:teach'],
   steps:[
    ['f-show:answer:0','Off','Start with dry soil in the dark. We want the flag down.'],
    ['f-show:answer:1','On','For damp soil in the dark, we want the flag up.'],
    ['f-show:answer:1','On','Dry soil in bright light should also raise the flag.'],
    ['f-show:answer:0','Off','Only one candidate is left. Ask for the flag down in damp, bright conditions.']
   ],
   end:'No single AND or OR fits these four examples. The design is unchanged.'
 },
 placement:{
   title:'Another hole works',icon:'pinF',setup:['f-page:practice'],
   steps:[
    ['e-board:map','Holes','R1 starts at B5 in the plan. Open the hole map to try a different spot.'],
    ['hole:C5','Use C5','Try C5 instead of the suggested B5. Both sockets share strip 5.'],
    ['e-board:assemble','Place all','The other pins still fit. Fill the remaining holes in the simulation.'],
    ['e-board:inspect','Check my build','The drawing is a plan. Inspect the assembled circuit separately.'],
    ['e-board:probes','Probe points','The connections match. Find three unused sockets for the probes.']
   ],
   end:'The alternate layout works. The probes avoid all six occupied sockets.'
 },
 repair:{
   title:'Catch a wrong repair',icon:'wrench',setup:['f-page:debug','f-fault:capacitance'],
   steps:[
    ['f-find','Find a check','The voltage settles correctly. Look for a more revealing check.'],
    ['f-probe:db','Gain','The output rises too slowly. Compare gain across frequencies.'],
    ['e-fix:0.1','Try 220 nF','Try a deliberately wrong part in this simulation. Watch the old readings.'],
    ['e-recheck','Repeat checks','The readings expired. Did the replacement really fix the filter?'],
    ['e-fix:1','Try 2.2 µF','That capacitor failed the recheck. Now try the planned value.'],
    ['e-recheck','Repeat checks','Changing the part is only half the repair. Repeat all six checks.']
   ],
   end:'All six rechecks passed. The failed attempt stays in the repair trace.'
 }
})

function guideReadF(f){
 const q=f.guide
 if(!q||!Object.hasOwn(liveGuidesF,q.name))return null
 const path=liveGuidesF[q.name],n=path.steps.length
 const step=path.steps[q.at]
 return {path,name:q.name,at:q.at,n,done:!step,target:step?.[0],label:step?.[1]||'Explore',words:step?.[2]||path.end,
    count:step?'Step '+(q.at+1)+' of '+n:'Completed'}
}
function guideSpokenF(f){
 const g=guideReadF(f)
 return g?g.path.title+'. '+g.count+'. '+g.words+(g.done?'':' Choose '+g.label+'.'):''
}
function guideExampleF(s,name,at=0){
 const path=liveGuidesF[name]
 requireBG(Object.hasOwn(liveGuidesF,name)&&Number.isInteger(at)&&at>=0&&at<=path.steps.length,'Unknown guided exercise.')
 const previous=s.e.product
 const f=makeWorkF(presetF('fern'))
 // Only a new tab or the same, unedited practice session can enter here.
 f.epoch=previous.epoch+1
 s.e.product=f
 examplesBySessionF.delete(s.e)
 s.note=s.alert=''
 for(let k of [...path.setup,...path.steps.slice(0,at).map(row=>row[0])]){
    onActionF(s,k)
    pauseF(f)
 }
 f.guide={name,at}
 holdViewE(s)
}
function startGuideF(s,fragment){
 if(typeof fragment!=='string'||!fragment.startsWith('#try-'))return false
 const name=fragment.slice(5)
 if(!Object.hasOwn(liveGuidesF,name))return false
 guideExampleF(s,name)
 return true
}
function leaveGuideF(s){
 const f=s.e.product
 if(!f.guide)return
 delete f.guide
 f.epoch++
}
function guideActionF(s,id,arg){
 const f=s.e.product,g=guideReadF(f)
 if(!g)return onActionF(s,id,arg)
 if(id==='reader'||id==='dismiss'||id==='f-size')return onActionF(s,id,arg)
 if(id==='walk:leave'){leaveGuideF(s);return}
 if(id==='walk:previous')return guideExampleF(s,g.name,Math.max(0,g.at-1))
 if(id==='walk:restart')return guideExampleF(s,g.name)
 if(!g.done&&(id===g.target||id==='walk:next')){
    const value=onActionF(s,g.target)
    if(!s.alert){
       pauseF(f)
       f.guide.at++
       f.epoch++
    }
    return value
 }
 // Free exploration always keeps the displayed circuit. Once it changes,
 // the prepared path cannot overwrite an edit or congratulate a stale result.
 leaveGuideF(s)
 return onActionF(s,id,arg)
}
function guideBandF(g,s,z){
 const a=guideReadF(s.e.product),t=shellG
 const {w,x,iw}=z,r=w-x,small=w<800,compact=w<530
 const color=a.done?'#075644':'#153d3b'
 const pad=small?0:Math.min(290,Math.max(241,iw*.215))
 const targetW=small?0:Math.min(196,Math.max(151,iw*.15))
 const infoX=x+pad,infoW=small?iw:iw-pad-targetW-113
 const size=w>=1190?17:15,lines=wrap(a.words,infoW-5,size,true).length
 const h=small?(compact?93:94)+21*lines:Math.max(91,42+23*lines)
 z.top=h+4
 g.rect(0,0,w,h,color)
 if(small){
   g.label(x,27,a.path.title, w<360?15:17,'#ffffff',630)
   g.label(r,27,a.count,13,'#b9e9dc',560,'end')
   g.para(x,51,iw,a.words,size,21,'#ffffff',lines+1,460)
   const by=h-48,prev=a.at?51:0
   if(a.at)buttonF(g,x,by,44,'walk:previous','','dark','leftF','Previous step')
   const end=compact?75:110
   buttonF(g,r-end,by,end,a.done?'walk:restart':'walk:leave',a.done?'Replay':'Explore','glass','',a.done?'Repeat this exercise':'Move to free exploration')
   buttonF(g,x+prev,by,iw-end-prev,a.done?'walk:leave':'walk:next',a.label,'orange',iw>318?'arrowF':'')
 }else{
   g.icon(a.done?'tickF':a.path.icon,x+17,h/2,24,'#9af3d3')
   g.label(x+40,h/2-7,a.path.title,15,'#ffffff',560)
   g.label(x+40,h/2+16,a.count+'  ·  Simulation',13,'#b9e9dc',540)
   g.line(infoX-20,17,infoX-20,h-17,'#51706b')
   g.para(infoX,h/2+size*.34-(lines-1)*11.5,infoW,a.words,size,23,'#ffffff',lines+1,480)
   const cx=r-targetW-49,by=h/2-23
   if(a.at)buttonF(g,cx-52,by,44,'walk:previous','','dark','leftF','Previous step',46)
   buttonF(g,cx,by,targetW,a.done?'walk:leave':'walk:next',a.label,'orange','arrowF',a.done?'Explore the example freely':'Do this step. '+a.label,46)
   buttonF(g,r-44,by,44,a.done?'walk:restart':'walk:leave','','glass',a.done?'undoF':'close',a.done?'Repeat this exercise':'Close the guide and keep exploring',46)
 }
 g.rect(0,h,w,4,'#c6d7d2')
 g.rect(0,h,w*(a.done?1:a.at/a.n),4,'#07816d')
}
function markStepF(g,s){
 const a=guideReadF(s.e.product)
 if(!a||a.done)return
 const key=g.buttons.filter(b=>b.id===a.target).sort((p,q)=>p.w*p.h-q.w*q.h)[0]
 if(!key)return
 const {x,y,w,h}=key
 key.label='Current step. '+key.label
 const radius=Math.min(11,key.r||7)
 g.rect(x+1,y+1,w-2,h-2,'none',radius,'#ffffff',5)
 g.rect(x+1,y+1,w-2,h-2,'none',radius,'#b34312',2.6)
}
// The pictures are actual local signals, artwork and placement geometry.
function guideGraphF(g,x,y,w,h){
 const s=createF()
 goF(s.e.product,'records')
 const u=recordSourceF(s)
 const before=u.w.report.samples.step
 recordActionsF(s,'f-survey:edit')
 recordActionsF(s,'f-survey:fresh')
 const after=u.w.report.samples.step
 const t=shellG,ox=x+16,oy=y+34,dx=w-32,dy=h-61
 const X=i=>ox+dx*i/(after.length-1),Y=value=>oy+dy*(1-value)
 g.rect(x,y,w,h,t.stage,10)
 for(let j=0;j<7;j++)g.line(ox+dx*j/6,oy,ox+dx*j/6,oy+dy,'#345654')
 for(let j=0;j<=4;j++)g.line(ox,oy+dy*j/4,ox+dx,oy+dy*j/4,'#345654')
 g.label(ox,y+22,'Voltage step',13,t.chalk,500)
 g.label(x+w-16,y+22,'1 ms',13,t.chalk,500,'end',true)
 g.line(X(19),oy-4,X(19),oy+dy+3,'#eaf3ed',1.35)
 for(let [values,col,name,left,dash] of [[before,t.sun,'Before',ox,'5 4'],[after,t.mint,'After',ox+96,'']]){
    const pts=values.map((v,i)=>(i?'L':'M')+X(i)+' '+Y(v)).join('')
    g.path(pts,col,2.4,'none',dash)
    g.circle(X(19),Y(values[19]),4,t.stage,col,2.6)
    g.line(left,y+h-14,left+16,y+h-14,col,2.4,dash)
    g.label(left+23,y+h-10,name,13,col,500)
 }
}
function guideArtF(g,i,x,y,w,h){
 const f=makeWorkF(presetF())
 if(i===0){
    respondF(f,0,1,false)
    sceneF(g,f.d,traceForF(f)[150],x,y,w,h)
 }else if(i===1){
    const u=currentE(practiceF(f)).s
    u.w.placed={...u.w.plan.map}
    u.view={yaw:-13,tilt:54,zoom:.934}
    const n=g.buttons.length
    g.rect(x,y,w,h,'#e0ebe3',12)
    modelView(g,u,x+1,y+1,w-2,h-2,'build')
    g.buttons.length=n
 }else guideGraphF(g,x,y,w,h)
}
function guideListF(g,z,y){
 const t=toneF,wide=z.iw>=878,gap=z.iw>=1120?28:18
 const span=wide?(z.iw-2*gap)/3:z.iw,side=!wide&&span>=610
 const ww=side?Math.min(380,span*.48):span
 const h=ww*.475
 y=teeF(g,z.x,y,z.iw,'Each guide opens a fresh simulation in a new tab. Use the orange button or follow the outline. Explore freely at any time.',15,430,t.muted)+14
 const groups=[
   ['Explore a device','timer','shadow','rule'],
   ['Build and repair','placement','contact','repair'],
   ['Read the signal','response','probe','mask']
 ]
 let bottom=y
 for(let [i,[label,...items]] of groups.entries()){
   const x=z.x+(wide?i*(span+gap):0)
   const at=side?x+ww+gap:x, width=side?span-ww-gap:span
   let b=side?y:y+h+13
   guideArtF(g,i,x,y+(side?Math.max(0,(202-h)/2):0),ww,h)
   g.label(at+1,b+21,label,19,t.ink,580)
   b+=33
   for(const id of items){
      const path=liveGuidesF[id]
      listChoiceF(g,at,b,width,'guide-link:'+id,path.title,'',path.icon)
      g.buttons.at(-1).label=path.title+'. '+path.steps.length+' steps. Opens in a new tab.'
      g.line(at,b+50,at+width,b+50,t.rule)
      b+=54
   }
   bottom=Math.max(b,y+h)
   if(!wide)y=bottom+21
 }
 return bottom+14
}
