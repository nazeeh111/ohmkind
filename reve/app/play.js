function snapshotE(l,row=sampleE(l)){
 if(l.id==='lamp')return [(row.source?l.trial===0?'Shadow':'Dark':'Light'),row.gate?'Lamp on':'Lamp off']
 if(l.id==='key')return [row.source?'Closed':'Open',row.hits+(row.hits===1?' point':' points')]
 const m=storiesE[l.id]
 return [row.state.toFixed(1)+' '+m.unit,m.event+(row.gate?' on':' off')]
}
function readingE(l,row=sampleE(l)){
 return timeE(l.id,row.t)+', '+snapshotE(l,row).join(', ')+', '+row.vin.toFixed(3)+' V'
}
function focusEventsE(l){
 const run=runE(l),a=run.samples,ticks=[]
 for(let i=1;i<a.length;i++){
   const q=a[i],p=a[i-1]
   if(q.gate!==p.gate||(!storiesE[l.id].plant&&q.source!==p.source)||
      (storiesE[l.id].plant&&(q.state>q.limit)!==(p.state>q.limit)))ticks.push(i)
 }
 return [...new Set([0,...ticks,a.length-1])]
}
function capE(g,x,y,scale=1,hot=false,polar=true){
 const c=hot?'#087464':'#315779',edge='#173548'
 groupE(g,x,y,0,scale)
 for(let i of [-1,1]){
    g.line(i*6,8,i*6,polar&&i===1?22:26,'#697f83',2.6)
    g.line(i*6-.6,8,i*6-.6,polar&&i===1?21:25,'#c9d4d7',.9)
 }
 if(polar){
    ellipseE(g,0,13,14,4,edge)
    g.rect(-14,-17,28,30,c,1,edge,1.3)
    g.rect(-10,-16,4,29,hot?'#38a89e':'#5982a1',1)
    g.rect(4,-15,7,30,'#e0e8df',1)
    for(let a of [-8,0,8])g.line(6,a,9,a,edge,1.5)
    ellipseE(g,0,-16,14,5,c,edge,1.2)
    ellipseE(g,0,-16.5,11,3.4,'#bdccc7')
    g.path('M-6 -18l12 3m-12 0 12-3','#647378',.95)
 }else{
    g.rect(-15,-14,30,30,'#cd7842',9,edge,1.6)
    g.line(-8,-9,6,-9,'#f4bc73',3)
 }
 endE(g)
}
function dialE(g,x,y,fraction,active,water){
 groupE(g,x,y)
 const c=active?'#00685c':'#46657b'
 if(water){
    g.rect(-15,-18,30,37,'#f1f8f7',4,c,1.8)
    g.rect(-11,14-29*fraction,22,29*fraction,'#65b4cb',2)
    for(let j of [-12,-6,0,6,12])g.line(9,j,14,j,c,1.6)
 }else{
    g.path('M-5 7v-21a5 5 0 0 1 10 0V7a8 8 0 1 1-10 0Z',c,2,'#f1f8f7')
    g.line(0,10,0,8-23*fraction,'#d76a36',4);g.circle(0,13,5,'#d76a36')
    for(let j of [-12,-6,0])g.line(10,j,14,j,c,1.6)
 }
 endE(g)
}
function controlsE(g,s,l,x,y,w){
 const t=inkE,m=storiesE[l.id],v=valueE(l),p=partsE(l.s.w.d).c
 g.label(x,y+21,m.control,17,t.ink,600)
 if(l.undo.length)buttonE(g,x+w-79,y-12,79,'e-undo','Undo','link','undo','Undo last setting')
 else if(!m.plant)g.label(x+w,y+20,p.ref,14,t.soft,550,'end',true)
 const gap=w<312?5:8,cw=(w-gap*3)/4,b=y+37
 const settings=settingsE(l)
 settings.forEach((num,i)=>{
    const selected=Math.abs(v-num)<1e-7,u=x+i*(cw+gap),color=selected?t.green:t.ink
    g.rect(u,b,cw,90,selected?t.tint:t.white,10,selected?t.green:t.edge,selected?1.8:1)
    const cx=u+cw/2
    if(m.plant)dialE(g,cx,b+33,.25+.236*i,selected,l.id==='tank')
    else capE(g,cx,b+32,.72+.1*i,selected,p.polar)
    if(selected){
       g.circle(u+cw-10,b+10,7,t.green)
       g.icon('check',u+cw-10,b+10,10,t.white)
    }
    const label=settingE(l,num)
    g.mid(cx,b+72,label,cw<74?13:14,color,selected?650:500)
    g.hit(u,b,cw,90,'e-set:'+i,m.control+' '+label+(i===0?', '+m.ends[0]:i===3?', '+m.ends[1]:''),10)
    pressE(g,selected)
 })
 const a=b+110
 g.label(x,a,m.ends[0],13,t.soft,450)
 g.label(x+w,a,m.ends[1],13,t.soft,450,'end')
 const ix=x+widthOf(m.ends[0],13)+10,ex=x+w-widthOf(m.ends[1],13)-11
 g.line(ix,a-5,ex,a-5,t.edge,1.5)
 g.path('M'+(ex-5)+' '+(a-9)+'l5 4 -5 4',t.soft,1.4)
 let end=a+28
 if(!settings.some(u=>Math.abs(u-v)<1e-7))end=g.para(x,end,w,'Your circuit uses '+settingE(l)+'. Pick a value to try a change.',14,20,t.green,4,500)+8
 const text=m.plant?m.what:l.id==='key'?m.what:'A capacitor stores charge. Try a larger one to make the lamp wait longer before it turns on.'
 return g.para(x,end,w,text,14,20,t.soft)+3
}
function testsE(g,s,l,x,y,w){
 const t=inkE,m=storiesE[l.id],report=l.check
 g.line(x,y,x+w,y,t.line)
 let b=sectionE(g,x,y+17,w,report?'Your results':'Starter tests',report?(report.hits+' / 10 runs'):'')
 if(!report)buttonE(g,x+w-111,y+7,111,'e-menu:targets','My limits','link','sliders')
 for(let [i,title] of m.targets.entries()){
    const passed=report?.objectives[i]
    if(report)g.icon(passed?'checkD':'warning',x+9,b+11,18,passed?t.green:t.amber)
    else g.circle(x+9,b+11,6.8,t.white,'#889995',1.4)
    b=g.para(x+28,b+16,w-30,title,14,19,t.ink)+1
 }
 if(report){
    const [title,msg]=reasonsE(l,report)
    b=messageE(g,x,b+4,w,title,msg,report.pass?'ok':'warn')+8
    if(report.pass)buttonE(g,x,b,w,'e-tab:circuit','See how it works','main','studio','Inside the circuit',53)
    else buttonE(g,x,b,w,'e-menu:compare','Compare the choices','normal','compareE','Compare all settings',52)
 }else buttonE(g,x,b+2,w,'e-test','Test both conditions','main','checkD','Run both conditions with part tolerances',54)
 b+=60
 const action=report?.pass?['e-menu:logic','Test details','resultE']:['e-menu:compare','Compare','compareE']
 return rowE(g,x,b,w,[report&&!report.pass?['e-menu:logic','Test details','resultE']:action,report?['e-menu:targets','My limits','sliders']:['e-menu:notes','Keep a note','notesE']],null,'link')
}
function sceneControlsE(g,s,l,x,y,w){
 const t=inkE,m=storiesE[l.id],z=sampleE(l),small=w<435,play=l.replay
 const [input,output]=snapshotE(l,z)
 const stepped=s.reader||s.e.reduce
 buttonE(g,x,y,small?87:100,'e-play',stepped?'Step':play?'Pause':'Play',play?'soft':'normal',stepped?'skipE':play?'pause':'play',stepped?'Step to the next change':play?'Pause replay':'Play the experiment')
 const offset=small?90:105
 buttonE(g,x+offset,y,44,stepped?'e-rewind':'e-next','','quiet',stepped?'reset':'skipE',stepped?'Rewind to the start':'Jump to the next change')
 if(!small){
   g.label(x+offset+54,y+27,timeE(l.id,z.t),14,t.ink,500,'start',true)
   if(w>=580)g.label(x+offset+56+widthOf(timeE(l.id,z.t),14,false,true),y+27,'/ '+timeE(l.id,lengthE(l)),13,t.soft,400,'start',true)
 }
 const str=(w<355?'':input+'   ·   ')+output
 const sw=widthOf(str,14,true),cx=x+w-sw-37
 g.circle(cx,y+22,5.4,z.gate?'#f1a039':t.white,z.gate?'#a95116':t.soft,1.5)
 g.label(x+w-24,y+27,str,14,t.ink,600,'end')
 g.icon('info',x+w-9,y+22,17,t.green)
 const size=w<355?130:w<435?177:w<525?177:190
 g.hit(x+w-size,y,size,44,'e-menu:moment','Explain this reading. '+input+', '+output)
 return y+50
}
function timelineE(g,s,l,x,y,w,compact=false){
 const t=inkE,m=storiesE[l.id],z=runE(l),r=sampleE(l,z),a=z.samples,plant=!!m.plant,heat=l.id==='heat'
 const top=y+39,H=compact?80:108,bottom=top+H,xx=x+34,ww=w-45
 const high=plant?(heat?Math.max(50,Math.ceil(z.peak/10)*10):80):1,low=plant&&heat?20:0
 const calcX=(i)=>xx+i*ww/(a.length-1),calcY=v=>bottom-clip((v-low)/(high-low),0,1)*H
 const goal=plant?plantsD[l.id].goal:.6
 const vx=calcX(Math.round(l.at*(a.length-1))),val=r.state,unit=plant?m.unit:'V',value=val.toFixed(plant?1:2)+' '+unit
 g.label(x,y+16,m.measure,15,t.ink,600)
 const cursorText=timeE(l.id,r.t)+'   ·   '+value
 g.label(x+w,y+16,cursorText,w<375?12.5:14,t.green,550,'end',true)
 for(let level of [low,high]){
    const py=calcY(level)
    g.line(xx,py,xx+ww,py,t.line)
    g.label(xx-10,py+4,level,12,t.soft,400,'end',true)
 }
 // Show the input as an aligned step. The source changes at the beginning of its interval.
 if(!plant){
    let src='M'+xx+' '+bottom
    for(let i=1;i<a.length;i++)if(a[i].source!==a[i-1].source)src+='H'+calcX(i-1).toFixed(2)+'V'+calcY(a[i].source)
    src+='H'+(xx+ww)
    g.path(src,t.blue,1.8,'none','6 4')
 }else{
    g.rect(xx,top,ww,calcY(goal)-top,'#fff5e8')
 }
 g.line(xx,calcY(goal),xx+ww,calcY(goal),'#b66a3d',1.4,'3 4')
 g.label(xx-8,calcY(goal)+4,goal,12,t.amber,500,'end',true)
 if(!plant)g.line(xx,calcY(.4),xx+ww,calcY(.4),t.edge,1,'2 4')
 let line=''
 for(let i=0;i<a.length;i++)line+=(i?'L':'M')+calcX(i).toFixed(2)+' '+calcY(a[i].state).toFixed(2)
 g.path(line,t.green,2.7)
 // The lower strip is the exact on/off command, even when the fan is coasting.
 g.rect(xx,bottom+8,ww,5,t.bar,2)
 let begin=null
 for(let i=0;i<a.length;i++){
   if(a[i].gate&&begin===null)begin=i
   if(begin!==null&&(!a[i].gate||i===a.length-1)){
      g.rect(calcX(begin),bottom+8,Math.max(1,calcX(i)-calcX(begin)),5,'#b76826',2);begin=null
   }
 }
 g.line(vx,top-5,vx,bottom+14,t.ink,1.5)
 g.circle(vx,calcY(val),5.7,t.white,t.green,2.8)
 for(let i=0;i<5;i++){
   const frac=i/4
   g.mid(xx+frac*ww,bottom+28,timeE(l.id,lengthE(l)*frac).split(' ')[0],12,t.soft,400,true)
 }
 g.label(xx-8,bottom+32,m.unitTime,12,t.soft,500,'end')
 s.count=a.length;s.cursor=Math.round(l.at*(a.length-1))/(a.length-1);s.cursorText=readingE(l,r)
 s.scopeRegion={x:xx,w:ww}
 g.hit(xx-9,top-7,ww+18,H+43,'cursor','Explore time with arrows, Page Up or Page Down. '+s.cursorText)
 const legs=plant?[[t.green,m.measure],[t.amber,'Limit'],['#b76826',m.event+' on']]:[[t.blue,'Input'],[t.green,'Output'],['#b76826',l.id==='lamp'?'Lamp on':'High']]
 let u=x
 for(let [c,text] of legs){
   g.line(u,bottom+55,u+16,bottom+55,c,c==='#b76826'?4:2.5,c===t.blue||text==='Limit'?'4 3':'')
   g.label(u+23,bottom+60,text,13,t.soft,500)
   u+=widthOf(text,13)+ (w>=410?50:37)
 }
 if(w>=545)g.label(x+w,bottom+60,'Drag to explore',13,t.soft,450,'end')
 return bottom+72
}
function conditionsE(g,l,x,y,w){
 const m=storiesE[l.id],t=inkE
 const names=w<390?({lamp:['Shadow','Night'],key:['One press','Two presses'],heat:['Normal','Heavy'],tank:['Steady','Heavy']})[l.id]:m.tests
 const index=l.trial===2?'e-menu:input':'e-trial:'+l.trial
 const items=names.map((name,i)=>['e-trial:'+i,name,'',m.tests[i]])
 items.push(['e-menu:input',w<390?'Custom':l.trial===2?'Edit test':'Make a test',w<390?'':'sliders','Make your own test'])
 return rowE(g,x,y,w,items,index,'normal')
}
function playPageE(g,s,f,y){
 const l=currentE(s),t=inkE,m=storiesE[l.id],x=f.x,w=f.split,row=sampleE(l),small=!f.r
 const h=Math.round(clip(w/2.4,138,345))
 illustrationE(g,l,row,x,y,w,h)
 g.hit(x,y,w,h,'e-menu:moment','Explain the current scene at '+timeE(l.id,row.t),12)
 let a=sceneControlsE(g,s,l,x,y+h+9,w)
 let b
 if(small){
   a=conditionsE(g,l,x,a,w)
   b=controlsE(g,s,l,x,a+16,w)
   b=testsE(g,s,l,x,b+5,w)
   g.line(x,b+13,x+w,b+13,t.line)
   a=timelineE(g,s,l,x,b+35,w,true)
 }else{
   a=timelineE(g,s,l,x,a+18,w)
   b=controlsE(g,s,l,f.rx,y,f.rw)
   b=testsE(g,s,l,f.rx,b+9,f.rw)
   if(b+62<a&&!l.check)buttonE(g,f.rx,b+8,f.rw,'e-menu:moment','Explain this moment','quiet','helpE')
   dividerE(g,f,y,Math.max(a,b))
 }
 return Math.max(a,b)
}
