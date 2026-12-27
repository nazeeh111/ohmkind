// Two runs, one cursor. Both images, the analog curves, the two command
// tracks and the accessibility table are derived from the same two arrays.
const runColorsF=[{ink:'#475b88',line:'#bac8ff',paper:'#e5eafa',name:'Original'},
 {ink:'#006755',line:'#70efbf',paper:'#d5f4e7',name:'Changed'}]
function compareSceneF(g,q,x,y,w){
 const gap=w<540?7:16,half=(w-gap)/2,small=w<503,h=half*.475
 for(let [i,seq] of [q.rows,q.other].entries()){
    const u=x+i*(half+gap),r=seq[q.at],c=runColorsF[i]
    const title=small?(r.on?'On':'Off'):(r.on?'Requested':r.met?'Wait '+timeF(q.d.wait-r.held):'Off')
    g.line(u+1,y+15,u+17,y+15,c.ink,3,i?'':'4 4')
    g.label(u+24,y+20,c.name,small?13:15,c.ink,600)
    g.label(u+half-1,y+20,title,small?13:14,toneF.ink,550,'end')
    sceneF(g,q.d,r,u,y+31,half,h,q.lane)
 }
 return y+31+h
}
function changeChartF(g,s,q,x,y,w){
 const small=w<485,t=shellG,cut=q.cut,end=cut+q.count
 const from=q.zoom?clip(q.center-50,0,299):0,to=from+(q.zoom?100:399)
 const px=x+(small?37:49),span=w-(px-x)-(small?16:25)
 const h=small?76:s.screenHeight&&s.screenHeight<810?74:101,b=y+48,ticks=b+h
 const X=k=>px+span*(k-from)/(to-from),Y=v=>b+h*(1-v)
 const x1=X(clip(cut,from,to)),x2=X(clip(end,from,to))
 const L=q.lane,meta=inputsF[q.d.lanes[L].id],domain=[q.rows,q.other]
 const ordinate=seq=>seq[q.at].volts[L].toFixed(3)+' V'
 const height=h+157
 g.rect(x,y,w,height,t.stage,12)
 const title=small?addressF(L):addressF(L)+'  '+meta.short
 g.label(x+14,y+28,title,small?13:14,t.chalk,600)
 const offset=small?37:Math.max(113,widthOf(title,14,true)+36)
 for(let [i,seq] of domain.entries()){
    const u=x+offset+i*(small?88:115),c=runColorsF[i].line
    g.line(u,y+23,u+14,y+23,c,2.8,i?'':'4 3')
    g.label(u+20,y+28,ordinate(seq),small?12:14,c,600,'start',true)
 }
 const button=small?75:110
 buttonF(g,x+w-button-4,y+1,button,'f-alt:scale',q.zoom?'Full time':'Zoom','glass',small?'':'sliders')
 if(x1<x2){
    g.rect(x1,b-3,x2-x1,h+6,'#425044')
    g.line(x1,b-3,x1,ticks+3,t.sun,1.5)
    g.line(x2,b-3,x2,ticks+3,t.sun,1.4,'3 4')
 }
 for(let i=0;i<=16;i++)g.line(px+span*i/16,b,px+span*i/16,ticks,i%4?'#304b49':'#4a6664',.8)
 for(let k of [0,.5,1]){
    g.line(px,Y(k),px+span,Y(k),'#496662',.9)
    g.label(px-6,Y(k)+4,k===1?'1 V':String(k),12,'#cce1d8',510,'end',true)
 }
 const threshold=q.d.lanes[L].trip/meta.max
 g.line(px,Y(threshold),px+span,Y(threshold),'#a8c7bf',1,'2 4')
 for(let i=1;i>=0;i--){
    const seq=domain[i],c=runColorsF[i]
    let points=''
    for(let j=from;j<=to;j++)points+=(j===from?'M':'L')+X(j).toFixed(2)+' '+Y(seq[j].volts[L]).toFixed(2)
    g.path(points,c.line,i?2.8:1.85,'none',i?'':'6 4')
 }
 const start=ticks+43
 // Use the same time transform for both physical quantities. The rows use
 // short line samples as keys, leaving all plot space available to the data.
 for(let [i,seq] of domain.entries()){
    const c=runColorsF[i],cy=start+21*i
    g.rect(px,cy-5,span,10,'#2b4746',3)
    g.line(px-25,cy,px-7,cy,c.line,2.3,i?'':'4 3')
    let at=-1
    for(let j=from;j<=to+1;j++){
       if(j<=to&&seq[j].on){
          if(at<0)at=j
       }else if(at>=0){
          const a=X(at),r=Math.min(px+span,X(j))
          g.rect(Math.min(px+span-2,a),cy-5,Math.max(2,r-a),10,c.line,2)
          at=-1
       }
    }
 }
 for(let i=0;i<=4;i++){
    if(small&&i%2)continue
    const k=q.zoom?from+25*i:i?100*i-1:0
    const label=timeF(q.rows[k].ms)
    g.label(X(k),ticks+23,label,12,'#def0e7',500,i===0?'start':i===4?'end':'middle',true)
 }
 const cursor=X(q.at)
 g.line(cursor,b-3,cursor,ticks+4,'#ffffff',1.2)
 g.line(cursor,start-11,cursor,start+30,'#ffffff',1.2)
 for(let [i,seq] of domain.entries())g.circle(cursor,Y(seq[q.at].volts[L]),i?3.4:5.4,t.stage,runColorsF[i].line,1.8)
 const bottom=y+height
 g.label(x+13,bottom-12,outputsF[q.d.output].title+' requests',12,t.chalk,510)
 const marker=small?'Change':('Change   '+timeF(q.rows[cut].ms)+' to '+timeF(q.rows[end].ms))
 g.label(x+w-14,bottom-12,marker,12,t.sun,510,'end')
 const readings=domain.map((seq,i)=>runColorsF[i].name+' '+ordinate(seq)+', request '+(seq[q.at].on?'on':'off')).join('. ')
 s.count=400;s.cursor=q.at/399;s.cursorText=timeF(q.rows[q.at].ms)+'. '+meta.title+'. '+readings+'.'
 s.scopeRegion={x:px,y:b,w:span,h,from,to}
 g.hit(x,y+45,w,height-45,'cursor','Compare at one time. '+s.cursorText,8)
 return bottom
}
function eventRailF(g,q,x,y,w){
 const small=w<528
 const jumps=[['cut','Start',q.cut],['rule','Rule differs',q.diff.gate],['changed','Output differs',q.diff.output]]
 const size=w/3
 g.rect(x,y,w,58,'#e5ece6',9)
 for(let [j,[k,title,at]] of jumps.entries()){
   const u=x+size*j,on=at===q.at
   if(j)g.line(u,y+8,u,y+50,'#c5d1c9')
   if(on)g.rect(u+4,y+3,size-8,52,'#ffffff',7,'#86aba0')
   g.mid(u+size/2,y+17,title,small?12:14,toneF.muted,500)
   g.mid(u+size/2,y+39,at===-1?'Never':timeF(q.rows[at].ms),small?13:15,on?toneF.teal:toneF.ink,600,at>=0)
   if(at>=0){
      g.hit(u,y,size,58,'f-alt:focus:'+k,title+'. Jump to '+timeF(q.rows[at].ms),8)
      pressE(g,on)
   }
 }
 return y+58
}
function sampleBarF(g,q,x,y,w){
 const space=w>=463?178:136,remaining=w-space-8
 buttonF(g,x,y,44,'f-alt:inspect:-1','','normal','leftF','Previous 10 ms')
 buttonF(g,x+remaining-44,y,44,'f-alt:inspect:1','','normal','nextF','Next 10 ms')
 const time=timeF(q.rows[q.at].ms)
 g.mid(x+remaining/2,y+22,time,w<440?13:16,toneF.ink,600,true)
 buttonF(g,x+w-space,y,space,'f-alt:start',w<463?'Start here':'Start change here','normal',w<463?'':'forkG','Begin the change just after '+time)
 return y+44
}
function experimentInputsF(g,q,x,y,w){
 const d=q.d,t=toneF,meta=trialDescriptorF(q),l=d.lanes[q.lane],device=inputsF[l.id]
 const heading=d.lanes.length===2?'Change one input':meta.name
 y=titleBarF(g,x,y,w,heading,'After '+timeF(meta.start))
 if(d.lanes.length===2)y=tabsBarF(g,x,y,w,d.lanes.map((v,i)=>['f-alt:lane:'+i,addressF(i)+' · '+inputsF[v.id].short]),'f-alt:lane:'+q.lane)+5
 y=tabsBarF(g,x,y,w,[['f-alt:level:0',device.low],['f-alt:level:1',device.high]],'f-alt:level:'+q.high)+8
 const value=q.other[q.cut+1].drive[q.lane]
 y=teeF(g,x,y,w,'Set '+meta.name.toLowerCase()+' to '+meta.source+' ('+value.toFixed(3)+' V), then follow the original input again.',14,430,t.muted)+9
 const span=w-96
 buttonF(g,x,y,44,'f-alt:duration:prev','','normal','minusF','Shorten the change by 10 ms')
 g.mid(x+48+span/2,y+22,'Hold for '+timeF(meta.delay),15,t.ink,600)
 buttonF(g,x+w-44,y,44,'f-alt:duration:next','','normal','plusF','Extend the change by 10 ms')
 y+=48
 const end=q.count===399-q.cut
 const active=end?'end':[10,50].includes(q.count)?String(q.count):''
 const choices=[['10','100 ms'],['50','500 ms'],['end','To end']].filter(([k])=>k==='end'||+k<399-q.cut)
 y=tabsBarF(g,x,y,w,choices.map(([k,text])=>['f-alt:duration:'+k,text]),'f-alt:duration:'+active)+10
 y=actionButtonF(g,x,y,w,'f-alt:find','Find the shortest change','normal','searchK','Try every duration in 10 ms steps until a request changes',46)
 if(q.search)y=noteF(g,x,y+9,w,'Shortest hold in this simulation',searchWordsF(q))+5
 else y=teeF(g,x,y+4,w,'Try 10 ms steps until an output request changes within these four seconds.',14,420,t.muted)+3
 return y
}
function trialInspectorF(g,q,x,y,w){
 const t=toneF,r=q.rows[q.at],c=q.other[q.at],l=q.lane
 const precision=r.adc[l]!==c.adc[l]&&r.volts[l].toFixed(3)===c.volts[l].toFixed(3)?5:3
 const data=[['Sensor',p=>unitF(q.d.lanes[l],p.drive[l])],['Filtered',p=>p.volts[l].toFixed(precision)+' V'],
    ['Digital value',p=>String(p.adc[l])],['Rule',p=>p.met?'Met':'Unmet'],['Wait',p=>!p.met?'Reset':p.on?'Done':timeF(p.held)],['Request',p=>p.on?'On':'Off']]
 y=titleBarF(g,x,y,w,'At the cursor',timeF(r.ms))
 const two=x+w,one=x+w*.63
 g.label(x,y+18,inputsF[q.d.lanes[l].id].short,13,t.muted,500)
 for(let [i,u] of [one,two].entries())g.label(u,y+18,runColorsF[i].name,13,runColorsF[i].ink,600,'end')
 y+=29
 for(let [label,fn] of data){
    const a=fn(r),b=fn(c)
    g.line(x,y,x+w,y,t.rule)
    g.label(x,y+21,label,14,t.muted,450)
    g.label(one,y+21,a,14,runColorsF[0].ink,550,'end',true)
    g.label(two,y+21,b,14,a===b?t.ink:runColorsF[1].ink,600,'end',true)
    y+=31
 }
 return y
}
function changeReadF(f,p,table){
 const q=experimentF(f),m=trialDescriptorF(q),l=q.lane,n=trialNoteF(q)
 const sample=[q.rows[q.at],q.other[q.at]]
 const when=i=>i<0?'Never':timeF(q.rows[i].ms)
 return p(n.join('. '))+p('Change '+m.name+' to '+m.level+' at '+m.source+' for '+timeF(m.delay)+' after '+timeF(m.start)+'. The original run remains available.')+
   table('Comparison at '+timeF(sample[0].ms),['Run','Source','Filtered','Digital value','Rule','Request'],sample.map((v,i)=>[runColorsF[i].name,unitF(q.d.lanes[l],v.drive[l]),v.volts[l].toFixed(4)+' V',v.adc[l],v.met?'Met':'Unmet',v.on?'On':'Off']))+
   p('First input difference '+when(q.diff.input)+'. First rule difference '+when(q.diff.gate)+'. First output difference '+when(q.diff.output)+'.')+
   table('Step through it',['Time','What changed','Why'],trialStepsF(q).map(([j,title,text])=>[timeF(q.rows[j].ms),title,text]))+
   p(searchWordsF(q))+p('These four seconds use nominal parts. The 10 ms interval is the model clock. New projects must be tested. Saving both runs includes the device and the two complete input signals.')
}
function experimentPageF(g,s,z,y){
 const f=s.e.product,q=experimentF(f),t=toneF
 const compact=!z.split
 return splitF(g,z,y,(x,y,w)=>{
    y=compareSceneF(g,q,x,y,w)+9
    y=sampleBarF(g,q,x,y,w)+7
    y=changeChartF(g,s,q,x,y,w)+7
    y=eventRailF(g,q,x,y,w)+12
    if(compact)y=experimentInputsF(g,q,x,ruleLineF(g,x,y,w,10),w)
    y=ruleLineF(g,x,y,w,12)
    if(w>=680){
       const cw=Math.round(.45*w),cx=x+w-cw
       const left=trialInspectorF(g,q,x,y,w-cw-24)
       return Math.max(left,trialStoryF(g,q,cx,titleBarF(g,cx,y,cw,'Step through it'),cw))
    }
    y=trialStoryF(g,q,x,titleBarF(g,x,y,w,'Step through it'),w)
    return trialInspectorF(g,q,x,ruleLineF(g,x,y,w,12),w)
 },(x,y,w)=>{
    if(!compact)y=experimentInputsF(g,q,x,y,w)
    y=ruleLineF(g,x,y,w,14)
    y=titleBarF(g,x,y,w,'Keep the result')
    if(f.scratch.length<8&&q.diff.input>=0)y=actionButtonF(g,x,y,w,'f-alt:keep','Try it on a copy','main','deviceF')+5
    else if(f.scratch.length===8)y=teeF(g,x,y,w,'The shelf is full. Save the pair to keep both runs.',14,420,t.muted)+6
    y=actionButtonF(g,x,y,w,'f-alt:save','Save both runs','normal','save')+4
    y=actionButtonF(g,x,y,w,'f-alt:reset','Reset experiment','link','undoF')+9
    return teeF(g,x,y,w,'The file contains the design and both input sequences. Choose Open to reload the two projects. Only nominal parts are used. This experiment does not count as a device test.',14,420,t.muted,9)
 })
}
function trialStoryF(g,q,x,y,w){
 const t=toneF
 const rows=trialStepsF(q)
 for(const [i,[index,title,detail]] of rows.entries()){
    const width=w-87,lines=wrap(detail,width-4,14).length
    const h=37+19*lines,active=index===q.at
    g.rect(x,y,w,h,active?t.mint:'#f0f4ee',9)
    g.circle(x+20,y+21,10,active?t.teal:'#35544e')
    g.mid(x+20,y+21,String(i+1),12,'#ffffff',600)
    g.label(x+39,y+25,title,15,t.ink,600)
    g.label(x+w-26,y+25,timeF(q.rows[index].ms),14,t.teal,600,'end',true)
    g.icon('nextF',x+w-14,y+20,13,t.teal)
    g.para(x+39,y+45,width,detail,14,19,t.muted,lines+1,440)
    g.hit(x,y,w,h,'f-alt:story:'+i,title+' at '+timeF(q.rows[index].ms)+'. '+detail+' Jump to this sample.',9)
    pressE(g,active)
    y+=h+5
 }
 return y
}
function experimentTitleF(g,f,z,y){
 const t=shellG,q=experimentF(f),small=z.iw<740
 const [title,words]=trialNoteF(q)
 const m=trialDescriptorF(q),msg=m.level+' for '+timeF(m.delay)+' after '+timeF(m.start)
 const pad=z.x,w=z.iw
 buttonF(g,pad-4,y,small?71:79,'f-back','Back','quiet','leftF')
 if(small){
    g.label(pad+76,y+28,'What if?',19,t.text,600)
    g.label(pad+w,y+27,'Simulation',13,t.inputA,550,'end')
    y+=44
    const n=wrap(title,w-4,19,true).length
    g.para(pad,y+19,w,title,19,24,t.text,n+1,600)
    y+=n*24+3
    const lines=wrap(words,w-4,14).length
    g.para(pad,y+14,w,words,14,19,t.muted,lines+1,440)
    y+=lines*19+5
    g.label(pad,y+15,addressF(q.lane)+'   /   '+msg,13,t.inputA,570)
    return y+23
 }
 g.line(pad+88,y+6,pad+88,y+37,t.border,1.2)
 const left=pad+107
 const amount=w>=935?24:21
 const info='What if?   /   '+m.name+'   /   '+msg
 g.label(left,y+29,title,amount,t.text,610)
 const room=w-133-widthOf(title,amount,true)
 const full=widthOf(info,14,true)<room
 g.label(pad+w,y+28,full?info:'Simulation',14,t.inputA,540,'end')
 const lines=wrap(words,w-111,15).length
 g.para(left,y+53,w-107,words,15,20,t.muted,lines+1,440)
 return y+43+lines*20
}
