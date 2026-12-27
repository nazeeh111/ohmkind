function stepperF(g,x,y,w,label,value,back,forward,hint=''){
 const t=toneF
 g.label(x,y+17,label,14,t.muted,500)
 y+=24
 g.rect(x,y+3,w,38,t.wash,8)
 if(back)buttonF(g,x,y,48,back,'','normal','minusF','Decrease '+label)
 if(forward)buttonF(g,x+w-48,y,48,forward,'','normal','plusF','Increase '+label)
 g.mid(x+w/2,y+22,value,16,t.ink,600,true)
 y+=46
 if(hint)y=teeF(g,x,y+4,w,hint,14,420,t.muted,7)
 return y+10
}
function settingRowF(g,x,y,w,f){
 const d=f.d
 return stepperF(g,x,y,w,'Wait before acting',timeF(d.wait),d.wait>0?'f-wait:-1':'',d.wait<2000?'f-wait:1':'')
}
function laneRowF(g,x,y,w,f){
 if(f.d.lanes.length===1)return titleBarF(g,x,y,w,inputsF[f.d.lanes[0].id].title,'A')
 return tabsBarF(g,x,y,w,f.d.lanes.map((l,i)=>['f-channel:'+i,addressF(i)+' · '+inputsF[l.id].short]),'f-channel:'+f.lane)+10
}
function currentlyF(d,r){
 if(d.output==='flag'&&r.pose!=null&&r.pose!==(r.on?8:0))return r.on?'Raising flag':'Lowering flag'
 if(d.output==='fan'&&!r.on&&r.motor>.01)return 'Slowing down'
 if(r.on)return outputsF[d.output].on
 if(r.met&&d.wait)return 'Waiting '+timeF(Math.max(0,d.wait-r.held))
 return outputsF[d.output].off
}
function explainNowF(f){
 const d=f.d,r=pointNowF(f),a=r.gates.map((v,i)=>[v?'Met':'Waiting',describeLaneF(d.lanes[i],true),addressF(i)])
 const miss=a.filter((t,i)=>!r.gates[i]).map(q=>q[2])
 if(r.on)return 'The rule is true'+(d.wait?' and the wait is over':'')+'. The controller has requested the '+outputsF[d.output].title.toLowerCase()+'.'
 if(r.met)return 'The signal has crossed the limit. It needs to stay there for another '+timeF(d.wait-r.held)+'.'
 if(d.logic==='all'&&miss.length===1)return 'Both inputs have to agree. Input '+miss[0]+' is outside the active range.'
 if(d.logic==='any')return 'Either sensor can trigger this rule. Neither is active yet.'
 if(d.lanes.length===2)return 'Both sensors need to reach their limits at the same time. Neither has yet.'
 const l=d.lanes[0],side=l.side==='low'?'fall to':'reach'
 return 'The filtered signal must '+side+' '+(l.trip/inputsF[l.id].max).toFixed(2)+' V first.'
}
function plotF(g,s,x,y,w,large=false){
 const f=s.e.product,d=f.d,rows=traceForF(f),q=pointNowF(f),t=toneF
 const px=x+32,dx=w-40,top=y+13,h=large?143:w<450?88:106
 const X=i=>px+i*dx/(rows.length-1),Y=u=>top+(1-u)*h
 const focus=X(f.at),bottom=top+h
 for(let y0 of [0,.5,1]){
    g.line(px,Y(y0),px+dx,Y(y0),t.rule,1,y0===.5?'3 4':'')
    g.label(px-7,Y(y0)+4,y0===1?'1 V':String(y0),12,t.muted,500,'end')
 }
 const lanes=d.lanes.length
 if(large)for(let [i,l] of d.lanes.entries()){
    const yp=Y(l.trip/inputsF[l.id].max)
    g.line(px,yp,px+dx,yp,i?t.blue:t.teal,1.15,'4 5')
 }
 let start=null
 for(let i=0;i<=rows.length;i++){
    if(rows[i]?.on&&start===null)start=i
    else if(!rows[i]?.on&&start!==null){
       g.rect(X(start),bottom+6,Math.max(2,X(Math.min(i,399))-X(start)),6,'#d5732c',2);start=null
    }
 }
 for(let i=lanes-1;i>=0;i--){
    const c=i?t.blue:t.teal
    let p=''
    for(let k=0;k<rows.length;k++){
       p+=(k?'L':'M')+X(k).toFixed(1)+' '+Y(rows[k].volts[i]).toFixed(2)
    }
    g.path(p,c,2.45,'none',i?'6 4':'')
 }
 g.line(focus,top-4,focus,bottom+14,t.deep,1.8)
 for(let i=0;i<lanes;i++)g.circle(focus,Y(q.volts[i]),5,'#ffffff',i?t.blue:t.teal,2.4)
 for(let j=0;j<=4;j++){
   const label=j===0?'10 ms':j+' s'
   g.label(px+dx*(j===0?0:(100*j-1)/399),bottom+31,label,12,t.muted,450,j===0?'start':j===4?'end':'middle')
 }
 s.scopeRegion={x:px,y:top,w:dx,h}
 s.cursorText=timeF(q.ms)+'. '+q.volts.map((v,i)=>addressF(i)+' '+v.toFixed(3)+' V').join(', ')+'. '+currentlyF(d,q)
 g.hit(x,y,w,h+49,'cursor','Explore time. '+s.cursorText,10)
 const by=bottom+57
 let left=x
 for(let i=0;i<lanes;i++){
    const c=i?t.blue:t.teal
    g.line(left,by-4,left+15,by-4,c,2.8,i?'5 4':'')
    g.label(left+21,by,addressF(i)+' '+q.volts[i].toFixed(2)+' V',13,c,550)
    left+=w<335?92:105
 }
 g.line(left,by-4,left+15,by-4,'#bf6024',4)
 g.label(left+21,by,w<386?'On':'Output on',13,t.amber,550)
 if(w>463)g.label(x+w,by,'Drag to explore',13,t.muted,450,'end')
 return by+14
}
function liveControlsF(g,s,x,y,w){
 const t=toneF,f=s.e.product,d=f.d,r=pointNowF(f),slow=s.reader||s.e.reduce
 const title=slow?'Step':f.replay?'Pause':'Play',tight=w<397
 const n=tight?81:100
 buttonF(g,x,y,n,'f-play',title,'normal',slow?'skipE':f.replay?'pauseF':'playF')
 if(!tight)buttonF(g,x+n+5,y,44,'f-next:step','','quiet','skipE','Next signal change')
 g.label(x+n+(tight?8:60),y+27,timeF(r.ms),tight?13:15,t.ink,550,'start',true)
 const status=currentlyF(d,r)
 const space=w-n-(tight?73:139)
 if(space>widthOf(status,14,true)+27)g.circle(x+w-widthOf(status,14,true)-15,y+22,5.5,r.on?t.orange:t.edge,r.on?t.amber:t.muted,1.3)
 g.label(x+w,y+27,status,widthOf(status,14,true)>space?12:14,r.on?t.deep:t.muted,600,'end')
 return y+44
}
function insightF(g,s,z,y){
 const f=s.e.product,d=f.d,r=pointNowF(f),t=toneF
 return splitF(g,z,y,(x,y,w)=>{
    const h=w*.475
    sceneF(g,d,r,x,y,w,h,f.lane,true)
    y=liveControlsF(g,s,x,y+h+8,w)+14
    y=darkTraceF(g,s,x,y,w)+8
    y=timingStripF(g,f,x,y,w)+9
    return tabsBarF(g,x,y,w,[['f-next:back','Earlier','leftF'],['f-next:step','Later','arrowF']])
 },(x,y,w)=>{
    y=titleBarF(g,x,y,w,'A closer look',timeF(r.ms))
    y=teeF(g,x,y,w,explainNowF(f),16,500,t.deep)+19
    for(let [i,l] of d.lanes.entries()){
       y=titleBarF(g,x,y,w,addressF(i)+' · '+inputsF[l.id].title,r.gates[i]?'Active':'Waiting')
       y=statLineF(g,x,y,w,'World',unitF(l,r.drive[i]))
       y=statLineF(g,x,y,w,'Sensor',r.drive[i].toFixed(3)+' V')
       y=statLineF(g,x,y,w,'After the filter',r.volts[i].toFixed(3)+' V')
       y=statLineF(g,x,y,w,'Digital reading',r.adc[i]+' / 4095')
       y=ruleLineF(g,x,y,w,10)
    }
    y=statLineF(g,x,y,w,'Condition',r.met?'True':'False')
    y=statLineF(g,x,y,w,'Time held',timeF(r.held)+' / '+timeF(d.wait))
    y=statLineF(g,x,y,w,'Request',currentlyF(d,r))
    return actionButtonF(g,x,y+9,w,'f-page:code','See the logic','main','codeF')
 })
}
function rulePreviewF(g,f,x,y,w){
 const r=pointNowF(f),sw=Math.min(w,425),h=sw*.475,xx=x+(w-sw)/2
 sceneF(g,f.d,r,xx,y,sw,h,f.lane,true)
 productHitsF(g,f,xx,y,sw,h)
 const title=currentlyF(f.d,r)
 g.label(x,y+h+24,title,14,toneF.ink,580)
 if(widthOf(title,14,true)+159<w)g.label(x+w,y+h+24,'Tap an input to try it',14,toneF.muted,450,'end')
 return y+h+43
}
function rulesF(g,s,z,y){
 const f=s.e.product,d=f.d,t=toneF,l=d.lanes[f.lane],u=inputsF[l.id]
 return splitF(g,z,y,(x,y,w)=>{
    if(!z.split)y=rulePreviewF(g,f,x,y,w)
    y=actionButtonF(g,x,y,w,'f-page:teach','Teach by example','normal','pathK','Choose what the output should do for each pair of inputs')+14
    y=titleBarF(g,x,y,w,'When this happens')
    y=laneRowF(g,x,y,w,f)
    y=listChoiceF(g,x,y,w,'f-input:'+f.lane,u.title,'Change the sensor for input '+addressF(f.lane),l.id==='soil'?'dropF':'sliders')+6
    y=tabsBarF(g,x,y,w,[['f-side:low',u.binary?u.low:'At or below'],['f-side:high',u.binary?u.high:'At or above']],'f-side:'+l.side)+12
    if(!u.binary)y=stepperF(g,x,y,w,'Trigger',l.trip+u.unit,l.trip>u.max*.1?'f-threshold:-1':'',l.trip<u.max*.9?'f-threshold:1':'')
    const level=l.trip+(l.side==='low'?1:-1)*u.max*.04
    y=teeF(g,x,y,w,u.binary?u.description:'Resets at '+Number(level.toFixed(2))+u.unit+'. A little space between on and off helps prevent chatter.',14,400,t.muted)+14
    if(d.lanes.length===1)y=actionButtonF(g,x,y,w,'f-input:1','Add a second input','normal','plusF')
    else{
       y=titleBarF(g,x,y,w,'Combine A and B')
       y=tabsBarF(g,x,y,w,[['f-logic:all','Both (AND)'],['f-logic:any','Either (OR)']],'f-logic:'+d.logic)+6
       y=actionButtonF(g,x,y,w,'f-remove','Remove input B','quiet')
    }
    y=ruleLineF(g,x,y,w)
    y=settingRowF(g,x,y,w,f)
    return actionButtonF(g,x,y,w,'f-page:tune','Set exact timing','link','clockF')
 },(x,y,w)=>{
    if(z.split)y=rulePreviewF(g,f,x,y,w)
    y=titleBarF(g,x,y,w,'Then do this')
    y=tabsBarF(g,x,y,w,[['f-output:lamp','Lamp','nightE'],['f-output:flag','Flag','pinF']],'f-output:'+d.output)+4
    y=tabsBarF(g,x,y,w,[['f-output:fan','Fan','fanE'],['f-output:bell','Chime','waveE']],'f-output:'+d.output)+10
    y=teeF(g,x,y,w,outputsF[d.output].why,14,420,t.muted)+12
    y=noteF(g,x,y,w,'Current rule',sentenceF(d))+12
    y=actionButtonF(g,x,y,w,'f-page:home','Try it now','main','playF')+5
    y=actionButtonF(g,x,y,w,'f-test','Run the tests','normal','testsF')
    y=ruleLineF(g,x,y,w)
    y=titleBarF(g,x,y,w,'Device name')
    g.field(x,y,w,46,'nameF','Name this device',f.fieldName)
    return actionButtonF(g,x,y+54,w,'f-name','Rename','link','edit')
 })
}
function sensorsF(g,s,z,y){
 const f=s.e.product,items=Object.entries(inputsF),chosen=f.d.lanes[f.slot]
 const tile=(group)=>(x,y,w)=>{
    for(let [id,q] of group)y=listChoiceF(g,x,y,w,'f-sensor:'+id,q.title,q.description,'sliders',id===chosen?.id)+6
    return y
 }
 y=teeF(g,z.x,y,z.iw,'Input '+addressF(f.slot)+'. Each virtual sensor supplies 0 to 1 V. Changing it resets this channel to its starter filter.',15,440,toneF.muted)+20
 return splitF(g,z,y,tile(items.slice(0,4)),tile(items.slice(4)))
}
function patternPageF(g,s,z,y){
 const f=s.e.product,d=f.d,t=toneF
 return splitF(g,z,y,(x,y,w)=>{
    y=teeF(g,x,y,w,'Tap a step to change the sensor for 250 ms. Filled steps ask for the active condition. Time runs left to right.',15,430,t.muted)+20
    const n=w>=752?16:w>=376?8:4,sw=w/n
    for(let [i,l] of d.lanes.entries()){
       y=titleBarF(g,x,y,w,addressF(i)+' · '+inputsF[l.id].title,describeLaneF(l,true))
       for(let j=0;j<16;j++){
          const bit=f.pattern[i][j]==='1',a=x+(j%n)*sw,b=y+Math.floor(j/n)*49
          g.rect(a+2,b+2,sw-4,42,bit?t.teal:t.wash,7,bit?t.teal:t.edge)
          g.mid(a+sw/2,b+18,j+1,14,bit?t.base:t.ink,550)
          g.line(a+sw/2-7,b+32,a+sw/2+7,b+32,bit?t.orange:t.muted,bit?5:1.3)
          g.hit(a,b,sw,46,'f-bit:'+i+':'+j,addressF(i)+' at '+timeF(j*250)+', '+(bit?'active':'resting'))
          pressE(g,bit)
       }
       y+=Math.ceil(16/n)*49+16
    }
    y=tabsBarF(g,x,y,w,[['f-pattern:off','All rest'],['f-pattern:on','All active'],['f-pattern:reset','Reset']])+6
    if(f.mode==='custom')y=plotF(g,s,x,y,w)
    return y
 },(x,y,w)=>{
    y=noteF(g,x,y,w,'Your own test','Try two short events just a step apart. The personal input is saved with this project. It cannot change the standard score.')+16
    y=actionButtonF(g,x,y,w,'f-world:custom','Try my test','main','playF')
    y=actionButtonF(g,x,y+6,w,'f-test','Run standard tests','normal','testsF')
    return actionButtonF(g,x,y+6,w,'f-page:replay','Replay a sensor CSV','link','waveE')
 })
}
