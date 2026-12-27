// A sampled timebase, shared by the scene and every engineering view.
// The graph can show the complete record or a one-second interval about a transition.
function focusSpanF(f,rows){
 if(!f.zoom)return [0,rows.length-1]
 let a=clip(f.center-50,0,rows.length-101)
 return [a,a+100]
}
function timelineMarkF(g,cx,cy,label,color,filled){
 g.rect(cx-10,cy-10,20,20,filled?color:'#264447',6,color,1.4)
 g.mid(cx,cy,label,12,filled?'#102b2b':color,600)
}
function darkTraceF(g,s,x,top,w,compact=false,packed=0){
 const f=s.e.product,t=shellG,d=f.d,rows=traceForF(f),r=pointNowF(f),slim=w<508,small=w<373
 let [from,to]=focusSpanF(f,rows)
 const a=x+14,h=packed?packed-103:compact?85:slim?86:104,py=top+(packed?49:54),px=x+(small?37:48),dx=w-(px-x)-(small?14:23)
 const tx=i=>px+dx*(i-from)/(to-from),ty=v=>py+(1-clip(v,0,1))*h
 const time=i=>(rows[i].ms/1000).toFixed(2)+' s'
 const endY=py+h,bottom=packed?top+packed:endY+79
 g.rect(x,top,w,bottom-top,t.stage,12)
 const traces=d.lanes.map((l,i)=>({c:i?t.lavender:t.mint,name:inputsF[l.id].short,i}))
 const zone=slim?Math.min(w/(d.lanes.length+1),145):Math.min((w-153)/d.lanes.length,204)
 for(let {c,name,i} of traces){
    const left=x+i*zone,hot=i===f.lane
    const tag=slim?r.volts[i].toFixed(2)+' V':name+'  '+r.volts[i].toFixed(3)+' V'
    timelineMarkF(g,left+22,top+24,addressF(i),c,hot)
    g.label(left+38,top+29,tag,small?12:14,hot?'#ffffff':'#d5e4dd',540)
    g.hit(left,top,zone,46,'f-channel:'+i,'Follow input '+addressF(i)+' · '+name+' · '+r.volts[i].toFixed(3)+' V')
    pressE(g,hot)
 }
 const ax=x+w-(slim?zone:148)
 const txt=f.zoom?'Full time':'Zoom'
 buttonF(g,ax+4,top+1,(slim?zone:148)-8,'f-zoom',txt,'glass',slim?'':'sliders',f.zoom?'Return to four seconds':'Zoom to one second')
 const marks=firstTimingF(rows),gate=marks[1],request=marks[2]
 const hasWait=gate.name==='Rule met'&&d.wait>0&&request.at>gate.at
 const xGate=tx(clip(gate.at,from,to)),xEnd=tx(clip(request.at,from,to))
 if(hasWait&&xEnd>xGate){
    g.rect(xGate,py,xEnd-xGate,h,'#3d5147',1)
    if(gate.at>=from)g.line(xGate,py,xGate,endY+12,'#9fcebc',1.3,'3 3')
 }
 for(let k=0;k<=20;k++){
    const q=px+k*dx/20
    g.line(q,py,q,endY+12,k%5===0?'#44615e':'#264444',k%5===0?1:.8)
 }
 for(let k=0;k<=8;k++){
    const q=ty(k/8)
    g.line(px,q,px+dx,q,k%4===0?'#496965':'#264444',k%4===0?1:.8)
 }
 for(let value of [0,.5,1])g.label(px-7,ty(value)+4,value===1?'1 V':value?'0.5':'0',small?11:12,'#cfe1d8',500,'end',true)
 if(!request.value&&request.at>=from&&request.at<=to){
    g.line(xEnd,py,xEnd,endY+12,t.sun,1.45,'3 3')
    g.circle(xEnd,endY+9,3.6,t.sun)
 }
 let bar=null
 for(let i=from;i<=to+1;i++){
    if(i<=to&&rows[i].on){
       if(bar===null)bar=i
    }else if(bar!==null){
       g.rect(tx(bar),endY+7,Math.max(2,tx(Math.min(i,to))-tx(bar)),5,t.sun,1)
       bar=null
    }
 }
 const draw=(points,c,thick,dash)=>{
    let body=''
    for(let i=from;i<=to;i++){
       body+=(i===from?'M':'L')+tx(i).toFixed(1)+' '+ty(points(i)).toFixed(1)
    }
    g.path(body,c,thick,'none',dash)
 }
 const limit=d.lanes[f.lane].trip/inputsF[d.lanes[f.lane].id].max
 g.line(px,ty(limit),px+dx,ty(limit),'#9eb6ad',1,'2 5')
 for(const line of [...traces].sort((a,b)=>Number(a.i===f.lane)-Number(b.i===f.lane))){
    const {i,c}=line
    draw(k=>rows[k].volts[i],c,i===f.lane?2.6:1.7,i?'6 4':'')
 }
 const cx=tx(f.at)
 if(f.at>=from&&f.at<=to){
    g.line(cx,py-5,cx,endY+15,'#fffbe9',1.25)
    g.path('M'+(cx-4)+' '+(py-4)+'h8l-4 5Z','none',0,'#fffbe9')
    for(const {i,c} of traces)g.circle(cx,ty(r.volts[i]),i===f.lane?5:3.2,'#132d2d',c,2.2)
 }
 for(let j=0;j<=4;j++){
    const i=f.zoom?from+25*j:j?j*100-1:0,label=j===0&&!from?'10 ms':f.zoom?time(i):j+' s'
    if(small&&j%2)continue
    g.label(tx(i),endY+35,label,small?11:12,'#cfe1d8',500,j===0?'start':j===4?'end':'middle',true)
 }
 const outName=outputsF[d.output].title
 const by=packed?top+23:endY+60
 const legend=packed?x+zone*traces.length:x+15
 g.line(legend,by,legend+17,by,t.sun,4);g.label(legend+24,by+5,outName+' request',13,t.chalk,510)
 const step=hasWait&&request.name==='Request'?timeF((request.at-gate.at)*tickF)+' wait':hasWait?'Wait interrupted':(d.wait?timeF(d.wait)+' set':'No wait')
 const waitEdge=packed?ax:x+w
 if(!packed||waitEdge-legend>=widthOf(step,13,true)+widthOf(outName+' request',13,true)+78){
    g.rect(waitEdge-31-widthOf(step,13,true),by-7,13,14,'#415a50',2,'#bbd5c6')
    g.label(waitEdge-11,by+5,step,13,'#d5e4dd',500,'end')
 }
 s.cursorText=timeF(r.ms)+'. '+inputsF[d.lanes[f.lane].id].title+', '+r.volts[f.lane].toFixed(3)+' V. '+currentlyF(d,r)
 s.scopeRegion={x:px,y:py,w:dx,h,from,to}
 g.hit(x,top+46,w,bottom-top-46,'cursor','Move along the recorded time. '+s.cursorText,8)
 return bottom
}
function channelLineF(g,f,x,y,w,i){
 const l=f.d.lanes[i],t=shellG,r=pointNowF(f),u=inputsF[l.id],c=i?t.inputB:t.inputA
 const value=r.drive[i],active=r.gates[i],name=u.title
 const offset=x+33
 const label=unitF(l,value)
 g.rect(x,y+4,24,24,c,7)
 g.mid(x+12,y+16,addressF(i),14,'#ffffff',600)
 g.label(offset,y+21,name,15,t.ink||toneF.ink,570)
 g.label(x+w,y+21,label,15,c,600,'end',true)
 const x0=x+1,span=w-2,cy=y+44
 if(!u.binary){
    const trip=l.trip/u.max
    g.rect(x0,cy-2,span,5,'#dce4df',2.5)
    g.rect(x0,cy-2,span*value,5,c,2.5)
    g.line(x0+trip*span,cy-9,x0+trip*span,cy+9,'#415a54',1.5)
    g.circle(x0+clip(value,.024,.976)*span,cy,6,'#ffffff',c,2.4)
    g.hit(x,y+19,w,44,'sensor:'+i,'Adjust '+u.title+', '+unitF(l,value)+'. Use arrow keys or drag.')
    g.label(x,y+69,(l.side==='high'?'At least ':'At most ')+l.trip+u.unit,13,t.muted,450)
    g.label(x+w,y+69,active?'Met':'Waiting',13,active?t.inputA:t.muted,550,'end')
    y+=79
 }else y+=37
 const side=l.side==='high'?1:0,high=highLevelF(l,value)
 const button=(from,to,text,selected,k)=>{
    const x0=x+from,sz=widthOf(text,14,true)>(to-from)-27?13:14
    if(selected)g.rect(x0+3.5,y+4,to-from-7,37,'#ffffff',8,'#c8d7ce',1)
    const ink=selected?c:'#445853'
    if(selected)g.circle(x0+(to-from)/2-widthOf(text,sz,true)/2-4,y+22,3,c)
    g.mid(x0+(to-from)/2+(selected?6:0),y+22,text,sz,ink,selected?600:460)
    g.hit(x0,y,to-from,45,'f-switch:'+i+':'+k,(selected?'Selected. ':'Set ')+u.title+' to '+text)
    pressE(g,selected)
 }
 g.rect(x,y+1,w,43,'#e6ece8',10)
 button(0,w/2,u.low,!high,1-side)
 button(w/2,w,u.high,high,side)
 return y+46
}
function manualControlsF(g,f,x,y,w,short=false){
 const d=f.d,r=pointNowF(f)
 let template=d.lanes.map((l,i)=>['f-hot:'+i,toggleLabelF(l,r.drive[i]),l.id==='soil'?'dropF':l.id==='light'?(r.drive[i]<l.trip/100?'sunF':'moonG'):''])
 if(short){
    const col=(w-6*(template.length-1))/template.length
    template.forEach(([id,label,icon],i)=>buttonF(g,x+i*(col+6),y,col,id,label,i?'normal':'orange',w<345?'':icon,undefined,49))
    return y+49
 }
 y=titleBarF(g,x,y,w,'Change the inputs')
 for(let i=0;i<d.lanes.length;i++){
    y=channelLineF(g,f,x,y,w,i)
    if(i===0&&d.lanes.length===2)y=ruleLineF(g,x,y,w,12)
 }
 return y
}
function transportF(g,s,x,y,w){
 const f=s.e.product,r=pointNowF(f),t=shellG,small=w<475,slow=s.e.reduce||s.reader
 const icon=slow?'skipE':f.replay?'pauseF':'playF',label=slow?'Step':f.replay?'Pause':'Play'
 const b=small?44:91
 buttonF(g,x,y,b,'f-play',small?'':label,'main',icon,label+' the signal')
 if(!small)buttonF(g,x+b+5,y,44,'f-next:back','','quiet','previousG','Previous event')
 buttonF(g,x+b+(small?0:50),y,44,'f-next:step','','quiet','nextG','Next event')
 const lx=x+b+(small?45:100)
 const clock=(r.ms/1000).toFixed(2)+' s',status=currentlyF(f.d,r)
 g.label(lx,y+27,clock,small?13:15,t.charcoal,600,'start',true)
 if(w>525)g.label(lx+69,y+27,'/ 4.00 s',14,t.muted,450,'start',true)
 const budget=w-(lx-x)-(w>525?143:70)
 const sz=widthOf(status,14,true)>budget-10?12:14
 if(widthOf(status,sz,true)+24<budget)g.circle(x+w-widthOf(status,sz,true)-17,y+22,5.3,r.on?'#f27e37':'#b1c5bb',r.on?'#aa562b':'#738d82',1.2)
 g.label(x+w-1,y+27,status,sz,t.charcoal,550,'end')
 return y+44
}
function scopeModesF(g,f,x,y,w){
 const short=w<445
 const active=['custom','recorded'].includes(f.mode)?'f-page:timeline':'f-world:'+f.mode
 return tabsBarF(g,x,y,w,[['f-world:hands',short?'Try it':'Manual'],['f-world:pulse',short?'Burst':'Short burst'],['f-world:sweep',short?'Steps':'Sequence'],['f-page:timeline',f.mode==='recorded'?'CSV':short?'Draw':'My signal']],active)
}
function explainedReadyF(d,r){
 const statement=waitInfoF(d,r)
 if(d.output==='flag'&&d.lanes[0].id==='soil'&&d.lanes[0].side==='low'&&d.lanes[1]?.id==='light'&&d.lanes[1].side==='high'&&d.logic==='all'){
    if(!r.gates[0]&&r.drive[0]>d.lanes[0].trip/100)return {title:'The soil is damp',detail:'The flag needs '+d.lanes[0].trip+'% moisture or less and at least '+d.lanes[1].trip+'% light.'}
    if(r.on)return {title:currentlyF(d,r),detail:d.wait?'Both conditions held for '+timeF(d.wait)+'. Water the plant to lower the flag.':'Both conditions are true. Water the plant to lower the flag.'}
 }
 if(r.met&&!r.on)return {title:'Counting down',detail:'Keep the signal steady for another '+timeF(Math.max(0,d.wait-r.held))+'.'}
 return statement
}
function consequenceF(g,f,x,y,w,short=false){
 const t=shellG,d=f.d,r=pointNowF(f),msg=explainedReadyF(d,r)
 const h=short?90:152,accent=r.on?'#006651':r.met?'#925014':'#385750'
 const px=x+28,py=y+27,p=clip(d.wait===0?(r.met?1:0):r.held/d.wait,0,1)
 g.rect(x,y,w,h,r.on?'#def2e9':r.met?'#fff0d9':'#e7efe8',12)
 g.circle(px,py,15,'#ffffff',r.on?'#74b7a0':'#cad9cf',2)
 if(!r.on&&p>0){
   const a=p*2*Math.PI
   g.path('M'+px+' '+(py-15)+'a15 15 0 '+(p>.5?1:0)+' 1 '+(15*Math.sin(a))+' '+(15*(1-Math.cos(a))),accent,3)
 }
 g.icon(r.on?'tickF':r.met?'clockF':d.output==='flag'?'dropF':d.output==='fan'?'fanE':d.output==='lamp'?'nightE':'waveE',px,py,16,accent)
 g.label(x+53,y+33,msg.title,w<333?16:19,r.on?t.inputA:t.text,600)
 g.icon('nextF',x+w-20,y+28,15,accent)
 const max=short?2:3
 g.para(x+15,y+57,w-28,msg.detail,14,18,'#34534b',max,440)
 g.hit(x,y,w,short?h:98,'f-page:insight',msg.title+'. '+msg.detail+' Explain this moment.',12)
 if(!short){
    const action=quickCauseF(f)
    if(f.mode==='hands')buttonF(g,x+10,y+98,w-20,action.id,action.label,'orange','arrowF','',48)
    else buttonF(g,x+10,y+98,w-20,'f-page:insight','Explain this moment','normal','infoF','',48)
 }
 return y+h
}
function modeKeyF(g,f,x,y,w){
 const t=shellG,inside=!!f.inside
 buttonF(g,x,y,w,'f-look',inside?'Show device':'See inside',inside?'selected':'normal',inside?'homeG':'pathK',inside?'Show the device':'Trace the selected signal through the device')
 pressE(g,inside)
}
function homeF(g,s,z,y){
 if(z.fit)return compactDeskF(g,s,z,y)
 const f=s.e.product,d=f.d,r=pointNowF(f),t=shellG
 let left=y,x=z.x,w=z.main
 const h=f.inside?Math.max(w<610?290:342,w*.475):w*.475
 if(f.inside)insideF(g,f,x,left,w,h)
 else{
    sceneF(g,d,r,x,left,w,h,f.lane,true)
    productHitsF(g,f,x,left,w,h)
 }
 left+=h+7
 if(!z.split){
    left=manualControlsF(g,f,x,left,w,true)+6
    left=consequenceF(g,f,x,left,w,true)+6
 }
 const inline=w>=607
 if(inline){
    const ww=w>730?164:135,extra=z.canFit?49:0
    left=transportF(g,s,x,left,w-ww-17-extra)
    modeKeyF(g,f,x+w-ww-extra,left-44,ww)
    if(extra)fitButtonF(g,x+w-44,left-44,false)
 }else left=transportF(g,s,x,left,w)
 left+=7
 if(!inline){
    const share=z.split?0:Math.floor((w-6)/2)
    modeKeyF(g,f,x,left,w-(z.canFit?48:0)-(share?share+6:0))
    if(share)compareKeyF(g,x+w-share,left,share)
    if(z.canFit)fitButtonF(g,x+w-44,left,false)
    left+=50
 }
 left=darkTraceF(g,s,x,left,w,true)+6
 left=timingStripF(g,f,x,left,w)+8
 left=scopeModesF(g,f,x,left,w)+7
 let right=z.split?y:left+11
 const rx=z.rx,rw=z.side
 if(z.split){
    const next=teeF(g,rx,right+2,rw-48,d.name,24,600,t.text,6,28)
    buttonF(g,rx+rw-44,right-4,44,'f-page:rule','','quiet','edit','Edit the device name, inputs and rule')
    right=teeF(g,rx,Math.max(next-9,right+34),rw,promiseF(d),15,430,t.muted,6,20)+3
    right=consequenceF(g,f,rx,right,rw)+16
 }
 right=manualControlsF(g,f,rx,right,rw)
 right=ruleLineF(g,rx,right,rw,12)
 right=settingRowF(g,rx,right,rw,f)
 right=tabsBarF(g,rx,right+2,rw,[['f-page:rule','Edit rule','edit'],['f-page:insight','See why','infoF']])
 if(!z.split)right=actionButtonF(g,rx,right+9,rw,'f-test','Run tests','main','testsF')
 if(z.split||inline){
    const b=Math.min(153,rw*.43)
    compareKeyF(g,rx+rw-b,right+6,b)
    right=actionButtonF(g,rx,right+6,rw-b-6,'f-page:circuit','Trace input '+addressF(f.lane),'link','schematicF','',44)
 }else right=actionButtonF(g,rx,right+6,rw,'f-page:circuit','Trace input '+addressF(f.lane),'link','schematicF')
 if(z.split)g.line(z.rx-z.gutter/2,y,z.rx-z.gutter/2,Math.max(left,right),t.border)
 return Math.max(left,right)
}
function routeStripF(g,f,x,y,w){
 const i=f.lane,p=addressF(i),l=f.d.lanes[i],r=pointNowF(f),c=i?shellG.inputB:shellG.inputA
 const label=p+'  /  '+inputsF[l.id].short
 const value=unitF(l,r.drive[i])+'  ·  '+r.volts[i].toFixed(3)+' V'
 g.label(x,y+21,label,14,c,600)
 g.label(x+w,y+21,value,14,shellG.text,550,'end',true)
 g.label(x,y+46,'J'+(1+i*2)+'  →  R'+(i+1)+' / C'+(i+1)+'  →  J'+(2+i*2),14,shellG.muted,500)
 g.label(x+w,y+46,timeF(r.ms),14,c,550,'end')
 return y+61
}
function miniSignalF(g,f,x,y,w){
 const d=f.d,t=shellG
 const predict=!f.played
 const q=predict?previewActionF(f):traceForF(f)
 const wide=w>445
 const start=40,end=clip(50+Math.ceil(d.wait/10)+20,86,399),sx=x+17,sy=y+38,span=w-34
 g.rect(x,y,w,101,t.stage,11)
 const lane=0,active=q.findIndex((r,i)=>i>=50&&r.met!==q[49].met),output=q.findIndex((r,i)=>i>=50&&r.on!==q[49].on)
 const xx=i=>sx+(i-start)/(end-start)*span
 g.label(sx,y+23,predict?'Preview':'Signal',13,t.chalk,550)
 const highlight=active>=50&&output>=active&&output<=end&&q[output].on
 g.label(x+w-17,y+23,highlight?'Wait  '+timeF((output-active)*10):'Wait set to '+timeF(d.wait),13,t.sun,550,'end')
 for(let k=0;k<=10;k++)g.line(sx+span*k/10,sy,sx+span*k/10,sy+45,'#335352',1)
 if(highlight)g.rect(xx(active),sy,xx(output)-xx(active),45,'#405c4d',2)
 let line='',request=''
 for(let i=start;i<=end;i++){
    const u=xx(i),v=sy+36-34*q[i].volts[lane],v2=sy+(q[i].on?1:45)
    line+=(i===start?'M':'L')+u+' '+v
    request+=i===start?'M'+u+' '+v2:'H'+u+'V'+v2
 }
 g.path(line,t.mint,2.35)
 g.path(request,t.sun,2.1)
 if(!predict&&f.at>=start&&f.at<=end)g.line(xx(f.at),sy-3,xx(f.at),sy+47,'#ffffff',1.1)
 if(wide){
    g.line(sx+77,y+19,sx+92,y+19,t.mint,2.5);g.label(sx+99,y+23,inputsF[d.lanes[0].id].short,13,t.chalk,480)
    g.line(sx+173,y+19,sx+188,y+19,t.sun,2.5);g.label(sx+195,y+23,'Output',13,t.chalk,480)
 }else{
    g.rect(x,y+92,w,25,t.stage,9)
    g.line(sx,y+101,sx+13,y+101,t.mint,2);g.label(sx+20,y+105,inputsF[d.lanes[0].id].short,12,t.chalk,500)
    g.line(sx+110,y+101,sx+123,y+101,t.sun,2);g.label(sx+130,y+105,'Output',12,t.chalk,500)
 }
 return y+(wide?101:117)
}
