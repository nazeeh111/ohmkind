// Make the object, its controls and its signal fit on a short screen together.
// Actual height comes from the window. Unknown sizes use the full-size layout.
function fitDeskF(s,z){
 const f=s.e.product,h=s.screenHeight
 if(z.w<980||s.reader)return
 if(f.page==='experiment'&&finite(h)&&h>0&&h<1080){
    z.fit=true;z.top=96;z.height=h
    z.main=Math.round(clip(z.iw*.629,465,z.iw-355-z.gutter))
    z.rx=z.x+z.main+z.gutter;z.side=z.iw-z.main-z.gutter
    return
 }
 if(f.page!=='home')return
 z.canFit=true
 if(s.fullDesk||!finite(h)||h<=0||h>=1080&&!s.fitDesk)return
 z.fit=true
 z.top=96
 z.height=clip(Math.floor(h),592,1080)
 z.gutter=z.w<1200?24:32
 const floor=Math.max(470,z.iw*.44),cap=Math.min(z.iw-422-z.gutter,z.iw*.618)
 z.main=Math.round(clip((z.height-353)/.475,floor,cap))
 z.side=z.iw-z.main-z.gutter
 z.rx=z.x+z.main+z.gutter
}
function fitButtonF(g,x,y,fit){
 buttonF(g,x,y,44,'f-size','','quiet',fit?'expandK':'fitG',fit?'Larger device view':'Fit the device and signal on one screen')
}
function compareKeyF(g,x,y,w){
 buttonF(g,x,y,w,'f-try',w>=174?'What if I change it?':'What if?','soft','forkG','Try changing one input at the cursor and compare both signals')
}
Object.assign(glyphs,{
 fitG:'M3 7h4V3m10 0v4h4M3 17h4v4m10 0v-4h4M10 12h4',
 forkG:'M5 19v-7c0-4 2-6 6-6h9m-4-4 4 4-4 4M5 18c0-3 2-5 5-5 4 0 3 6 8 6h2m-4-4 4 4-4 4'
})
function deskMessageF(g,f,x,y,w,h){
 const r=pointNowF(f),msg=explainedReadyF(f.d,r),t=shellG
 const action=quickCauseF(f),manual=f.mode==='hands'
 const accent=r.on?t.inputA:r.met?'#85440c':'#34594f'
 const b=Math.min(182,Math.max(w*.34,150)),cx=x+24
 const title=msg.title,body=w-b-65
 const extra=h>=79&&wrap(msg.detail,body-4,13).length<=2
 const cy=extra?y+24:y+h/2,sz=widthOf(title,17,true)<body?17:15
 g.rect(x,y,w,h,r.on?'#daf1e7':r.met?'#fff0d9':'#e6eee6',10)
 g.circle(cx,cy,13,'#ffffff',accent,1.4)
 if(r.met&&!r.on&&r.held>0&&f.d.wait>0){
    const p=r.held/f.d.wait,a=p*Math.PI*2
    g.path('M'+cx+' '+(cy-13)+'a13 13 0 '+(p>.5?1:0)+' 1 '+(13*Math.sin(a))+' '+(13*(1-Math.cos(a))),accent,3)
 }
 g.icon(r.on?'tickF':r.met?'clockF':'infoG',cx,cy,16,accent)
 g.label(x+45,cy+5.5,title,sz,accent,600)
 if(extra)g.para(x+45,y+46,body,msg.detail,13,17,'#324d46',2,440)
 g.icon('nextF',x+w-b-13,cy,15,accent)
 g.hit(x,y,w-b-3,h,'f-page:insight',title+'. '+msg.detail+' Explain this moment.',9)
 buttonF(g,x+w-b,y+(h-46)/2,b-7,manual?action.id:'f-page:insight',manual?action.label:'See why',manual?'orange':'normal',manual?'arrowF':'infoF','',46)
}
function shortWaitF(g,f,x,y,w){
 const d=f.d,t=shellG,button=Math.min(205,Math.floor(w*.337))
 const left=x+(w>=556?142:49),lw=Math.min(185,w-button-(left-x)-14)
 g.label(x,y+27,w>=556?'Wait before acting':'Wait',14,t.muted,520)
 g.rect(left,y+2,lw,40,'#e7ede8',8)
 if(d.wait)buttonF(g,left,y,44,'f-wait:-1','','normal','minusF','Decrease the wait')
 if(d.wait<2000)buttonF(g,left+lw-44,y,44,'f-wait:1','','normal','plusF','Increase the wait')
 g.mid(left+lw/2,y+22,timeF(d.wait),15,t.text,620,true)
 compareKeyF(g,x+w-button,y,button)
}
function momentsDeskF(g,f,x,y,w,h){
 const d=f.d,rows=traceForF(f),clock=firstTimingF(rows),t=shellG
 const step=(h-12)/3
 g.rect(x,y,w,h,'#e5ede7',11)
 const sx=x+25
 for(const [i,m] of clock.entries()){
    const u=y+6+i*step,cy=u+step/2,c=i===2?'#a34419':'#035f50'
    const chosen=f.at===m.at
    if(chosen)g.rect(x+6,u+1,w-12,step-2,'#ffffff',7,'#7da999')
    const title=m.value&&i===2?'Output':i===2&&m.name==='Request'?outputsF[d.output].title+' on':m.name
    const value=m.value||timeF(rows[m.at].ms)
    const slot=w-90-widthOf(value,14,true,!m.value)
    g.circle(sx,cy,10,c)
    g.mid(sx,cy,String(i+1),12,'#ffffff',610)
    g.label(x+45,cy+5,title,widthOf(title,14,true)<=slot?14:12,chosen?t.inputA:t.text,560)
    g.label(x+w-31,cy+5,value,14,c,600,'end',!m.value)
    g.icon('nextF',x+w-17,cy,14,c)
    g.hit(x+5,u,w-10,step,'f-mark:'+i,m.hint+'. '+timeF(rows[m.at].ms)+(m.value?', '+m.value:'')+'. Jump to this sample.',7)
    pressE(g,chosen)
    if(i<2&&!chosen&&clock[i+1].at!==f.at)g.line(x+16,u+step,x+w-16,u+step,'#c7d5cc')
 }
}
function compactDeskF(g,s,z,y){
 const f=s.e.product,d=f.d,r=pointNowF(f),t=shellG
 const {x,rx,main,side,iw}=z
 const picture=main*.475
 const nameSize=side>=500?23:21
 const text=promiseF(d),desc=wrap(text,side-4,14)
 const nameH=wrap(d.name,side-104,nameSize,true).length*26
 const titleH=Math.max(nameH+desc.length*18+9,54)
 const space=Math.floor(Math.max(279,picture,f.inside?286:0,titleH+234))
 const room=space-titleH-125-44
 const statusH=clip(room-20,50,83),pad=(room-statusH)/3
 const h=space+50,top=y+space+6
 const ph=f.inside?space:picture
 const py=y+(space-ph)/2
 if(f.inside)insideF(g,f,x,py,main,ph)
 else{
    sceneF(g,d,r,x,py,main,ph,f.lane,true)
    productHitsF(g,f,x,py,main,ph)
 }
 const tools=main>=702?157:133
 transportF(g,s,x,top,main-tools-62)
 modeKeyF(g,f,x+main-tools-47,top,tools)
 fitButtonF(g,x+main-44,top,true)
 if(z.w<1230&&widthOf(d.name,nameSize,true)+218<side){
    const u=rx+widthOf(d.name,nameSize,true)+22
    g.circle(u,y+nameSize-5,3.5,t.inputA)
    g.label(u+10,y+nameSize,'Simulation',13,t.inputA,530)
 }
 g.para(rx,y+nameSize,side-100,d.name,nameSize,26,t.text,6,610)
 buttonF(g,rx+side-95,y-5,95,'f-page:rule','Edit rule','quiet','edit','Edit the rule, timing or name')
 g.para(rx,y+nameH+16,side,text,14,18,t.muted,6,430)
 const stateY=y+titleH
 deskMessageF(g,f,rx,stateY,side,statusH)
 let controls=stateY+statusH+pad
 const gap=24,both=d.lanes.length===2,cw=both?(side-gap)/2:side
 if(both)g.line(rx+side/2,controls+9,rx+side/2,controls+116,t.border)
 for(let [i,l] of d.lanes.entries()){
    const u=rx+i*(cw+gap),binary=!!inputsF[l.id].binary
    channelLineF(g,f,u,controls,cw,i)
    if(binary){
       g.label(u,controls+108,l.side==='low'?inputsF[l.id].low:inputsF[l.id].high,13,t.muted,500)
       g.label(u+cw,controls+108,r.gates[i]?'Met':'Waiting',13,r.gates[i]?t.inputA:t.muted,550,'end')
    }
    if(!binary)s.slidersF[i]={x:u+1,w:cw-2}
 }
 shortWaitF(g,f,rx,y+space-44,side)
 scopeModesF(g,f,rx,top,side)
 const bottom=y+h+11,mw=clip(Math.round(iw*.219),246,315),tw=iw-mw-14
 const th=Math.floor(clip(z.height-bottom-10,154,257))
 darkTraceF(g,s,x,bottom,tw,true,th)
 momentsDeskF(g,f,x+iw-mw,bottom,mw,th)
 return bottom+th
}
