function faintGridBG(g,x,y,w,h){
 const id='bg-grid-'+(++g.seq)
 g.add('<defs><pattern id="'+id+'" x="'+x+'" y="'+y+'" width="17" height="17" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r=".82" fill="#d2dce5"/></pattern></defs>')
 g.rect(x,y,w,h,'#f8fafc')
 g.rect(x,y,w,h,'url(#'+id+')')
}
function pcbBG(g,s,x,y,w,h){
 const f=s.e.product,a=stateBG(f),t=inkBG,mobile=w<525,b=boardForF(f)
 faintGridBG(g,x,y,w,h)
 const cx=x+w/2
 const buttons=[['assembled','3D'],['copper','Copper'],['exploded','Explode'],['case','Case']]
 const sw=Math.min(mobile?w-24:302,324)
 segmentsBG(g,x+(mobile?(w-sw)/2:16),y+14,sw,buttons.map(([id,text])=>['bg:mode:'+id,text]),'bg:mode:'+a.scene,36)
 if(!mobile){
    btnBG(g,x+w-138,y+13,38,38,'bg:labels','','tagBG',a.labels?'active':'white',a.labels?'Hide labels':'Show labels')
    btnBG(g,x+w-94,y+13,78,38,'bg:panel:layout','Move','routeBG',a.panel==='layout'?'active':'white','Edit part positions and reroute')
 }
 const foot=y+h-48
 const narrow=w<407,layer=['copper','front','back'].includes(a.scene)
 const short=a.scene==='case'?'Cover study':layer?'Copper · top view':'Drag to rotate'
 const useY=y+52
 boardBG(g,s,{x:x+5,y:useY,w:w-10,h:foot-useY-1})
 if(layer){
    const labels=[['copper','Both'],['front','Top'],['back','Back']]
    segmentsBG(g,x+12,foot,Math.min(w-152,195),labels.map(([id,v])=>['bg:mode:'+id,v]),'bg:mode:'+a.scene,35)
 }else if(!narrow){
    g.icon('ringBG',x+27,foot+17,17,t.quiet)
    g.label(x+44,foot+21,short,12.5,t.quiet,450)
 }else btnBG(g,x+12,foot,90,36,'bg:panel:layout','Move','routeBG','white')
 if(w>=617){
    const info=mmF(b.w)+' × '+mmF(b.h)+' mm'
    g.mid(cx,foot+18,info,12.5,t.quiet,450,true)
 }
 const start=x+w-141
 g.rect(start,foot,126,35,'#ffffff',7,t.edge)
 for(const [i,icon] of ['minusF','focusBG','plusF'].entries()){
    if(i)g.line(start+42*i,foot+8,start+42*i,foot+27,t.rule)
    btnBG(g,start+42*i,foot,42,35,['bg:zoom:-1','bg:reset','bg:zoom:1'][i],'',icon,'quiet',['Zoom out','Fit the card and reset rotation','Zoom in'][i])
 }
}
function schematicBG(g,s,x,y,w,h){
 const f=s.e.product,t=inkBG,d=f.d,q=pointNowF(f),phone=w<450
 faintGridBG(g,x,y,w,h)
 const pad=phone?12:28,ix=x+pad,cardWidth=w-2*pad
 const area=clip((h-73)/d.lanes.length,136,216)
 const base=y+(h-57-d.lanes.length*area)/2
 for(const [i,l] of d.lanes.entries()){
    const dy=base+i*area,sy=dy+area*.47,mid=ix+cardWidth*.60
    const gx=ix+cardWidth*.13,ex=ix+cardWidth*.87,rx=ix+cardWidth*.36,cy=sy+area*.215,ground=dy+area*.89
    const col=i?t.indigo:t.accent,fg=i===f.lane?col:t.quiet,ref='R'+(i+1),cap='C'+(i+1)
    const side=phone?1:0,ww=Math.min(100,cardWidth*.235)
    const jj='J'+(i*2+1),ko='J'+(i*2+2)
    g.label(ix,dy+20,addressF(i)+'   '+inputsF[l.id].title,14,fg,600)
    g.label(ix+cardWidth,dy+20,q.volts[i].toFixed(3)+' V',14,fg,550,'end',true)
    const highlight=(ref,cx,cy,W,H)=>{
       if(f.ref===ref)g.rect(cx-W/2,cy-H/2,W,H,'#dff3ed',7,'#68b19e',1.25)
       const p=boardForF(f).parts.find(k=>k.ref===ref)
       g.hit(cx-W/2,cy-H/2,W,H,'bg:part:'+ref,ref+' · '+p.value)
    }
    highlight(ref,rx,sy-5,ww,area*.43)
    highlight(cap,mid,cy,Math.min(ww,cardWidth*.24),area*.35)
    highlight(jj,gx,sy+4,ww*.78,area*.43)
    highlight(ko,ex,sy+4,ww*.78,area*.43)
    g.line(gx,sy,ex,sy,col,1.9)
    g.line(mid,sy,mid,cy-4,col,1.9)
    g.line(mid,cy+4,mid,ground,col,1.9)
    g.line(gx,ground,ex,ground,t.quiet,1.7)
    for(const [u,target,role] of [[gx,jj,'In'],[ex,ko,'Out']]){
       g.line(u,sy+14,u,ground,t.quiet,1.65)
       g.circle(u,sy,4.6,'white',col,2);g.circle(u,sy+14,4.6,'white',t.quiet,1.8)
       g.mid(u,sy-17,target,13,t.ink,600,true)
       g.mid(u+(u===gx?-1:1)*Math.min(28,cardWidth*.06),sy+31,role,12,t.quiet)
    }
    const rr=Math.min(26,ww/2-9)
    g.rect(rx-rr,sy-7,2*rr,14,'white',1,t.ink,1.8)
    g.mid(rx,sy-23,ref,13,t.ink,600,true)
    g.mid(rx,sy+24,fmtRF(l.r),phone?11.4:13,t.ink,500)
    g.line(mid-13,cy-4,mid+13,cy-4,t.ink,2.5)
    g.line(mid-13,cy+4,mid+13,cy+4,t.ink,2.5)
    if(l.polar)g.mid(mid-16,cy-13,'+',14,t.orange,600)
    g.circle(mid,sy,3.8,col)
    g.circle(mid,ground,3,t.quiet)
    g.label(mid+20,cy-2,cap,13,t.ink,600,'start',true)
    g.label(mid+20,cy+15,fmtCF(l.c),side?11.4:13,t.ink,500)
    g.line(mid,ground,mid,ground+6,t.quiet,1.7)
    for(let k=0;k<3;k++)g.line(mid-8+k*3,ground+6+k*3,mid+8-k*3,ground+6+k*3,t.quiet,1.55)
 }
 const z=y+h-46
 if(w>=582)g.label(ix,z+23,'Passive filters  ·  0–1 V model',13,t.quiet)
 btnBG(g,x+w-263,z,113,37,'f-download:input','SPICE','exportBG','white','Save input '+addressF(f.lane)+' as a SPICE netlist')
 btnBG(g,x+w-142,z,128,37,'f-page:circuit','Response','pulseG','white','Explore filter response')
}
function deviceBG(g,s,x,y,w,h){
 const f=s.e.product,d=f.d,t=inkBG,q=pointNowF(f),tiny=w<505
 const r=Math.min(w-24,(h-114)/.475),u=x+(w-r)/2,top=y+(h-r*.475)/2-3
 g.mid(x+w/2,y+26,ellipsis(promiseF(d),w-28,tiny?13.5:16,true),tiny?13.5:16,t.ink,550)
 sceneF(g,d,q,u,top,r,r*.475,f.lane,true)
 productHitsF(g,f,u,top,r,r*.475)
 const tw=(w-32)/d.lanes.length
 for(const [i,l] of d.lanes.entries()){
    const label=toggleLabelF(l,q.drive[i])
    btnBG(g,x+13+i*tw,y+h-50,tw-4,40,'f-hot:'+i,label,i?'sunF':'switch','white','Input '+addressF(i)+' · '+label)
 }
}
function holePlanBG(g,f,r,cue,x,y,w,h){
 const t=inkBG,step=Math.min((w-28)/12,(h-44)/5.9,57),yy=y+h/2+3,left=x+(w-12*step)/2+8,slots=stagePinsBG(f)
 const occupied=new Set(Object.values(r.placed))
 g.rect(x+5,yy-step*2.95,w-10,step*5.9,'#ffffff',10,t.rule)
 for(let c=1;c<=12;c++){
    const xx=left+step*(c-.5)
    const active=slots.some(p=>Number(p.target.slice(1))===c)
    g.rect(xx-step*.41,yy-step*2.16,step*.82,step*4.72,active?'#daf3eb':'#f0f4f7',step*.24)
    g.mid(xx,yy-step*2.53,c,clip(step*.38,10,14),active?t.accent:t.quiet,600,true)
    g.line(xx,yy-step*1.84,xx,yy+step*2.17,active?'#7ec6b5':'#cdd8df',2)
    for(let j=0;j<5;j++){
       const row='ABCDE'[j],id=row+c,v=yy+(j-1.8)*step,on=cue.target===id
       if(c===1)g.mid(left-12,v,row,clip(step*.38,10,14),t.quiet,600,true)
       const hit=slots.find(p=>p.target===id)
       const color=on?t.amber:hit?t.accent:'#768592'
       if(hit)g.circle(xx,v,step*.39,'#fff',color,2)
       if(on)g.circle(xx,v,step*.31,'#fff1d7')
       g.circle(xx,v,step*(hit?.21:.16),occupied.has(id)?color:'#ffffff',color,1.6)
       if(hit)g.mid(xx,v,hit.id.slice(-1),clip(step*.34,9,12),occupied.has(id)?'white':color,650,true)
    }
 }
}
function buildBG(g,s,x,y,w,h){
 const f=s.e.product,u=practiceF(f),l=currentE(u),r=l.s.w,t=inkBG,phone=w<490
 const target=stagePinsBG(f),a=stateBG(f),cue=cueBG(f)
 const count=r.plan.keys.length-pending(r).length
 g.label(x+17,y+28,'Input '+addressF(f.lane)+'   ·   '+count+' of '+r.plan.keys.length+' leads',phone?13:15,t.ink,600)
 segmentsBG(g,x+w-153,y+5,139,[['bg:plan:plan','3D'],['bg:plan:holes','Holes']],'bg:plan:'+a.buildView,34)
 const head=y+45,bh=h-151
 const preview={...l.s,w:{...r,selected:cue.local,placed:{...r.plan.map}},page:'build',probes:false,explode:false,ohmPractice:true,view:{yaw:-13,tilt:55,zoom:1.015}}
 g.rect(x+12,head,w-24,bh,'#edf2f5',10)
 const before=g.buttons.length,labels=g.texts.length
 if(a.buildView==='holes')holePlanBG(g,f,r,cue,x+14,head+1,w-28,bh-2)
 else modelView(g,preview,x+13,head+1,w-26,bh-2,'build')
 // Assembly text lives in model coordinates. The surrounding UI and reader describe it in screen coordinates.
 g.texts.length=labels;g.buttons.length=before
 g.hit(x+12,head,w-24,bh,'f-page:practice','Open the step-by-step placement guide at '+cue.target)
 const col=(w-22)/2
 for(const [i,p] of target.entries()){
    const id='bg:pin:'+(i+1),text=(p.role==='Positive'?'+':p.role==='Negative'?'−':p.role)+'  '+(p.placed||p.target)
    const u=x+11+i*col
    btnBG(g,u,y+h-101,col-2,30,id,(i===0?f.ref+'   ':'')+text,p.placed?'tickF':'',p.local===cue.local?'active':'soft',p.role+' · focus '+p.target)
 }
 const caption=cue.conflict?'Resolve the placement conflict in the guide.':target[0].reference?'Header shown by its reference nodes.':phone?'Planned holes · practice only':'Planned holes. Contact and identity need independent evidence.'
 g.mid(x+w/2,y+h-60,caption,phone?12:13,t.quiet)
 const width=Math.min(w-24,377)
 btnBG(g,x+(w-width)/2,y+h-48,width*.51-2,39,'f-page:practice','Guide me','pinF','primary')
 btnBG(g,x+(w-width)/2+width*.51+3,y+h-48,width*.49-3,39,'f-page:debug','Find a fault','wrench','white')
}
function programBG(g,s,x,y,w,h){
 const f=s.e.product,t=inkBG,q=pointNowF(f),phone=w<515
 g.label(x+17,y+29,'controller.hpp',15,t.ink,550,'start',true)
 btnBG(g,x+w-135,y+8,118,36,'f-download:code','Save C++','exportBG','white')
 const top=y+53,bottom=y+h-54
 g.rect(x+12,top,w-24,bottom-top,'#122632',10)
 const lines=hostF(f.d).split('\n').filter(l=>!l.trim().startsWith('//')&&l.trim())
 const fs=clip((w-84)/51,11.2,h<412?13:14),pitch=clip((bottom-top-27)/Math.max(1,lines.length-1),15.7,19)
 let yy=top+25
 const take=phone?lines.filter(l=>l.includes('gate[')||l.includes('ready')||l.includes('return count')):lines
 const wrapAt=Math.max(22,Math.floor((w-80)/(fs*.612)))
 for(const line of take){
    const selected=line.trim().startsWith('gate['+f.lane+']')
    const parts=[]
    let raw=line
    while(raw.length>wrapAt){
       let cut=raw.lastIndexOf(' ',wrapAt)
       if(cut<8)cut=wrapAt
       parts.push(raw.slice(0,cut));raw='  '+raw.slice(cut).trim()
    }
    parts.push(raw)
    if(yy+pitch*(parts.length-1)>bottom-16){g.label(x+59,bottom-9,'…',13,'#b3d2e9');break}
    for(const [i,v] of parts.entries()){
       if(selected)g.rect(x+15,yy-13,w-30,pitch,'#245555',3)
       if(!i)g.label(x+46,yy,lines.indexOf(line)+1,11.5,'#a4bac8',450,'end',true)
       g.label(x+59,yy,v,fs,selected?'#9cf1d0':line.includes('return')?'#ffca8b':line.startsWith('#')?'#91c8ff':'#ebf5fc',500,'start',true)
       yy+=pitch
    }
 }
 g.label(x+17,y+h-21,'ADC '+addressF(f.lane)+'  '+q.adc[f.lane]+' / 4095',13,t.ink,550,'start',true)
 btnBG(g,x+w-141,y+h-44,124,37,'f-page:code','View source','codeF','white')
}
function assessmentBG(g,s,x,y,w,h){
 const f=s.e.product,a=stateBG(f),t=inkBG,has=f.csv?.want,fit=targetBG(f),q=fit?.report,model=checkedF(f)?f.checked:null
 if(a.showStress&&currentStressBG(f))return drawStressBG(g,f,x,y,w,h)
 const errors=has?recordResultF(f).errors:null,tiny=w<446,inset=tiny?14:24,left=x+inset,W=w-2*inset
 const headline=q?.status==='review'?'Try a revised design':q?.status==='withheld'?'No reliable match':!has?'Set a target':!errors.length?'All 400 samples match':errors.length+' samples differ'
 const confirmed=a.activeLog&&a.activeLog.text===f.csv?.text&&a.activeLog.rev===f.rev
 const detail=confirmed?'Matched at all '+a.activeLog.settings+' tested component settings. Try different timing next.':q?.selected?'Before and after, using the same input and target.':has?errors.length?'The model first disagrees with the target at '+((errors[0]+1)*10)+' ms.':'This input matches at nominal values. Check tolerances too.':'Open a CSV with a want column, or try a supplied example.'
 g.label(left,y+38,headline,tiny?20:24,t.ink,600)
 let n=g.para(left,y+65,W,detail,14,19,t.quiet,3)+3
 const record=(name,old,value=null,em=false)=>{
    const keyWidth=value===null?W*.5:W*.42
    g.label(left,n+21,ellipsis(name,keyWidth,13.5),13.5,t.quiet,450)
    g.label(left+(value===null?W:W*.69),n+21,ellipsis(String(old),W*(value===null?.49:.25),13.5,true),13.5,t.ink,550,'end')
    if(value!==null)g.label(left+W,n+21,ellipsis(String(value),W*.28,13.5,true),13.5,em?t.accent:t.quiet,600,'end')
    n+=tiny||h<404?28:32
 }
 if(q?.selected){
    lineBG(g,left,n,W)
    record('Setting','Current','Proposed')
    for(const [i,l] of f.d.lanes.entries())record('R'+(i+1),fmtRF(l.r),fmtRF(q.selected.ohms[i]),true)
    record('Hold time',f.d.wait+' ms',q.selected.wait+' ms',true)
    record('Missed samples',q.before.nominal+'/400',q.selected.nominal+'/400',true)
    record('Exact runs',q.before.exact+'/'+q.before.details.length,q.selected.exact+'/'+q.selected.details.length,true)
    lineBG(g,left,n+3,W)
    n+=13
    btnBG(g,left,n,W*.56-4,40,'bg:keep','Apply & retest','checkBG','primary')
    btnBG(g,left+W*.56+4,n,W*.44-4,40,'bg:skip','Keep current','','white')
    n+=61
    g.para(left,n,W,'All '+q.selected.details.length+' tested settings matched. Check new inputs before trusting the timing.',13,18,t.quiet,3)
 }else{
    lineBG(g,left,n,W)
    record('Target trace',has?(400-errors.length)+' / 400 match':'None')
    record('Behavior',!model?'Run checks':model.logic.passed?model.logic.total+' passed':'Needs review')
    record('Passive card',!model?'Run checks':model.board.passed?'Layout passed':'Fix routing')
    record('Physical build','Unverified')
    lineBG(g,left,n+4,W)
    n+=15
    const pass=has&&!errors.length&&fernInputBG(f)
    const first=pass?'bg:stress':has?'bg:fit':'bg:target'
    const title=pass?'Vary timing':has?'Find a match':'Try example'
    btnBG(g,left,n,W*.54-4,41,first,title,'targetBG','primary')
    btnBG(g,left+W*.54+4,n,W*.46-4,41,'bg:run',model?'Recheck':'Run checks','testsF','white')
    n+=61
    const hint=pass?'Try 25 new input patterns at 17 component settings. These times were kept out of the search.':q?.status==='withheld'?'No setting in this search met every requirement. Keep the current design and review the goals.':
       q?.status==='already matches'?'The current values met the supplied target at all tested settings.':
       'The search varies resistance and hold time, then checks each candidate against your rule and tolerances.'
    g.para(left,n,W,hint,13.5,18,t.quiet,4)
 }
}
