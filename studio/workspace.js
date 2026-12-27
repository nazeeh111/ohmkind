function sidebarBG(g,s,x,y,w,h){
 const f=s.e.product,t=inkBG,a=stateBG(f),q=pointNowF(f),d=f.d,b=boardForF(f)
 const inset=15,u=x+inset,span=w-inset*2,compact=h<755
 const imgH=span*.475,top=y+4
 sceneF(g,d,q,u,top,span,imgH,f.lane)
 g.hit(u,top,span,imgH,'bg:tab:device','Explore the virtual '+d.name)
 const size=compact?13:14
 let at=g.para(u+1,top+imgH+23,span-2,promiseF(d),size,compact?17:19,t.ink,3,500)+5
 const end=y+h
 lineBG(g,u,at,span)
 at+=27
 headingBG(g,u,at,'Components')
 g.label(u+span,at,b.parts.length+' parts',12.5,t.quiet,450,'end')
 at+=10
 const bottom=end-(compact?119:150)
 const rowH=clip((bottom-at-8)/((b.parts.length/4)*5),compact?26:31,40)
 for(const [i,l] of d.lanes.entries()){
    const lane=addressF(i),color=i?t.indigo:t.accent
    g.circle(u+7,at+rowH/2,4,color)
    g.label(u+20,at+rowH/2+4.5,inputsF[l.id].title,13.5,t.ink,550)
    g.label(u+span-4,at+rowH/2+4.5,lane,12.5,color,600,'end',true)
    g.hit(u,at,span,rowH,'bg:lane:'+i,'Select input '+lane+' · '+inputsF[l.id].title)
    at+=rowH
    for(const p of b.parts.filter(p=>p.i===i)){
       const on=f.ref===p.ref,name=p.value
       if(on)g.rect(u-5,at+1,span+10,rowH-2,'#d3eae5',7)
       g.icon(p.type+'BG',u+14,at+rowH/2,18,on?t.accent:t.quiet)
       g.label(u+34,at+rowH/2+4.6,p.ref,13.5,on?t.accent:t.ink,on?600:500,'start',true)
       g.label(u+span-5,at+rowH/2+4.5,name,13,on?t.accent:t.quiet,on?600:450,'end')
       g.hit(u-6,at,span+12,rowH,'bg:part:'+p.ref,p.ref+' · '+name+' · '+p.type+' · '+lane)
       g.buttons.at(-1).pressed=on
       at+=rowH
    }
    at+=4
 }
 const links=[['f-page:lab','Bench & AD2','probeBG'],['f-page:more','All tools','toolsG'],['f-page:help','First steps','book']]
 const line=compact?35:42
 const start=Math.max(at+6,end-(line*links.length+8))
 lineBG(g,u,start-5,span)
 for(const [i,[id,name,icon]] of links.entries()){
    const yy=start+line*i
    g.icon(icon,u+11,yy+line/2,17,t.quiet)
    g.label(u+30,yy+line/2+5,name,14,t.ink,500)
    g.icon('nextF',u+span-7,yy+line/2,15,t.quiet)
    g.hit(u-3,yy,span+6,line,id,name)
 }
}
function panelButtonBG(g,x,y,w,id,title,icon,kind='white',help=''){
 btnBG(g,x,y,w,39,id,title,icon,kind,help)
 return y+44
}
function panelNoteBG(g,x,y,w,text,lines=4,c=inkBG.quiet){
 return g.para(x,y+14,w,text,13.5,19,c,lines)+2
}
function panelTitleBG(g,x,y,w,title,icon){
 const t=inkBG
 g.icon(icon,x+10,y+12,20,t.accent)
 g.label(x+28,y+18,title,16,t.ink,600)
 return y+37
}
function movementBG(g,f,x,y,w){
 const p=partBG(f),t=inkBG,b=boardForF(f)
 y=panelTitleBG(g,x,y,w,'Place '+p.ref,'routeBG')
 y=panelNoteBG(g,x,y,w,'Each step moves '+p.ref+' by 0.635 mm and recalculates the copper routes.')
 const cx=x+w/2,cy=y+63
 for(const [i,j,key] of [[0,-1,'up'],[-1,0,'left'],[1,0,'right'],[0,1,'down']]){
    const u=cx+i*51,v=cy+j*43
    g.rect(u-22,v-19,44,38,p.locked?t.field:'white',7,t.edge)
    groupE(g,u,v,Math.atan2(j,i)*180/Math.PI)
    g.icon('arrowBG',0,0,18,p.locked?t.faint:t.ink);endE(g)
    if(!p.locked)g.hit(u-22,v-20,44,40,'bg:move:'+i+':'+j,'Move '+p.ref+' '+key)
 }
 g.mid(cx,cy,p.ref,15,t.accent,600,true);y=cy+86
 keyValueBG(g,x,y,w,'Pin 1',mmF(p.x)+' × '+mmF(p.y)+' mm')
 keyValueBG(g,x,y+26,w,'Route length',b.length.toFixed(2)+' mm')
 y+=39
 y=panelButtonBG(g,x,y,w,'f-lock',p.locked?'Unlock part':'Lock part','pin')
 y=panelButtonBG(g,x,y,w,'f-route','Try shorter routing','routeBG')
 return panelButtonBG(g,x,y,w,'bg:panel:layout','Back to properties','leftF','teal')
}
function caseInspectorBG(g,f,x,y,w){
 const c=caseBG(f),t=inkBG
 y=panelTitleBG(g,x,y,w,'Enclosure study','lidBG')
 y=panelNoteBG(g,x,y,w,'A loose tray and lid follow the board outline and connector positions.')
 for(const [name,v] of [['Outer width',c.outerW],['Outer depth',c.outerH],['Overall height',c.total],['Side gap',c.gap]]){
    keyValueBG(g,x,y+16,w,name,+v.toFixed(2)+' mm');y+=28
 }
 y+=3
 y=panelButtonBG(g,x,y,w,'bg:case','Try a '+(c.gap===1?2:1)+' mm gap','sliders')
 y=panelNoteBG(g,x,y+1,w,c.issues[0]||'Nominal openings clear. Check leads, mounting and connector reach on real parts.',5,c.issues.length?t.amber:t.quiet)
 if(!c.issues.length){
    y=panelButtonBG(g,x,y,w,'bg:grab:tray','Tray · STL','exportBG')
    y=panelButtonBG(g,x,y,w,'bg:grab:cover','Lid · STL','exportBG')
 }
 return y
}
function partInspectorBG(g,s,x,y,w,room){
 const f=s.e.product,a=stateBG(f),p=partBG(f),l=f.d.lanes[f.lane],t=inkBG
 const header=p.type==='header',res=p.type==='resistor',cap=p.type==='capacitor',q=pointNowF(f)
 const title=header?'Header':res?'Resistor':'Capacitor',isCompact=room<485
 const v=header?p.value:res?'1% · axial':(l.polar?'Polarized':'Nonpolar')+' · 10%'
 g.label(x,y+15,'Inspector',14,t.quiet,550)
 btnBG(g,x+w-33,y-11,34,34,'bg:learn','','helpBG','quiet','Explain this part and the tools')
 y+=29
 lineBG(g,x,y,w);y+=16
 g.rect(x,y,40,40,t.field,8)
 g.icon(p.type+'BG',x+20,y+20,24,t.accent)
 g.label(x+52,y+15,p.ref+'  '+title,17,t.ink,600)
 g.label(x+52,y+36,v,13,t.quiet,450)
 y+=isCompact?53:61
 if(!header){
    const unit=res?'kΩ':'µF',short=res?'Resistance':'Capacitance'
    g.label(x,y+13,short+' ('+unit+')',13,t.quiet,500)
    const value=f.workspaceBG.draft?.id===p.ref?a.draft.value:String(res?l.r/1000:l.c/1000)
    g.field(x,y+21,w-79,37,'bgValue',p.ref+' '+short+' in '+unit,value,'text')
    btnBG(g,x+w-72,y+19,72,41,'bg:apply','Apply','','white')
    y+=70
 }else y=panelNoteBG(g,x,y,w,'The signal enters or leaves on pin 1. Pin 2 shares the common return.',4)+5
 const pins=stagePinsBG(f,p)
 for(const [i,v] of pins.entries()){
    g.circle(x+8,y+9,8.5,t.field,t.rule)
    g.mid(x+8,y+9,String(i+1),11.7,t.ink,550,true)
    g.label(x+26,y+14,v.role,13,t.quiet,500)
    g.label(x+w,y+14,v.net+'  ·  '+v.target,13,t.ink,500,'end',true)
    y+=isCompact?25:29
 }
 if(header)y=panelNoteBG(g,x,y,w,'Hole labels show reference nodes.',2)
 if(!isCompact)lineBG(g,x,y+1,w)
 y+=isCompact?5:14
 const cut=responseF(l.r,l.c).hz
 keyValueBG(g,x,y+13,w,'Loaded cutoff',cutoffTextBG(cut),t.accent)
 g.hit(x,y-5,w,24,'bg:panel:effect','See the loaded frequency response and tolerance range for input '+addressF(f.lane),4)
 keyValueBG(g,x,y+37,w,addressF(f.lane)+' output',q.volts[f.lane].toFixed(4)+' V',t.accent)
 y+=48
 if(!isCompact){
    const help=header?'A plug connects a source or receiver to this passive filter.':res?'More resistance slows the response to a sudden change.':'More capacitance smooths short pulses but adds delay.'
    y=panelNoteBG(g,x,y,w,help,4)+2
 }
 if(cap)y=panelButtonBG(g,x,y,w,'f-polar',l.polar?'Use nonpolar':'Make polarized','flipBG','white')
 else if(!header)y=panelButtonBG(g,x,y,w,'f-page:stock','Match available parts','switch','white')
 if(header)y=panelButtonBG(g,x,y,w,'f-page:probe','Inspect probe loading','probeBG')
 if(a.tab==='build')return panelButtonBG(g,x,y,w,'f-page:records','Compare bench records','recordG','soft')
 return panelButtonBG(g,x,y,w,a.tab==='pcb'?'bg:tab:circuit':'bg:tab:build',a.tab==='pcb'?'See in schematic':'Find on breadboard',a.tab==='pcb'?'schematicF':'boardBG','teal')
}
function reviewerBG(g,f,x,y,w){
 if(shiftedPlotBG(f))return shiftPanelBG(g,f,x,y,w)
 const t=inkBG,a=stateBG(f),fit=targetBG(f),q=fit?.report,board=boardForF(f),issues=caseBG(f).issues
 y=panelTitleBG(g,x,y,w,'Review & export','testsF')
 if(fernInputBG(f)&&(!a.activeLog||q))y=panelButtonBG(g,x,y,w,'bg:stress','Vary input timing','clockF','soft')
 if(q){
   y=panelNoteBG(g,x,y,w,q.designs.toLocaleString('en-US')+' designs searched. '+q.matching+' match the supplied signal across all tested settings.',5)
   y=panelButtonBG(g,x,y,w,'bg:grab:proposal','Save search report','exportBG')
 }else if(a.impact){
   const reason=a.impact.lanes.length?'Affected practice layouts were cleared.':'Unchanged practice layouts were kept.'
   y=panelNoteBG(g,x,y,w,a.impact.why+'. '+reason,5)
 }
 const ready=checkedF(f)&&f.checked.pass
 if(!q?.selected&&f.csv?.want&&recordResultF(f).errors.length)y=panelButtonBG(g,x,y,w,'bg:error','Next difference','nextG')
 if(!q?.selected)y=panelButtonBG(g,x,y,w,'f-page:check','Detailed tests','testsF')
 y=panelButtonBG(g,x,y,w,'f-page:records','Open bench records','probeBG')
 lineBG(g,x,y+6,w);y+=16
 keyValueBG(g,x,y+14,w,'Parts estimate','$'+board.cost.toFixed(2))
 y+=28
 y=panelNoteBG(g,x,y,w,'Passive card parts only. The controller and sensors are external. Files are review drafts.',5)
 if(ready)y=panelButtonBG(g,x,y,w,'bg:grab:zip','Download draft ZIP','exportBG','primary')
 return y
}
function assistantBG(g,f,x,y,w){
 const t=inkBG,p=partBG(f),l=f.d.lanes[p.i]
 y=panelTitleBG(g,x,y,w,'Start here','helpBG')
 y=panelNoteBG(g,x,y,w,promiseF(f.d),5,t.ink)+6
 const items=[
   ['bg:tab:device','Try an input','deviceF','Change the simulated surroundings.'],
   ['bg:tab:circuit','Trace a signal','schematicF','Follow '+p.ref+' from its pins to the scope.'],
   ['bg:tab:test','Test the timing','testsF','Compare the rule with a target.'],
   ['f-page:practice','Build a filter','boardBG','Place a lead and check the plan.']
 ]
 for(const [id,title,icon,copy] of items){
   btnBG(g,x,y,w,36,id,title,icon,'soft')
   y=panelNoteBG(g,x,y+38,w,copy,3)+6
 }
 return panelButtonBG(g,x,y,w,'bg:escape','Close guide','leftF','teal')
}
function deviceInspectorBG(g,f,x,y,w){
 const q=pointNowF(f),d=f.d,t=inkBG
 y=panelTitleBG(g,x,y,w,'Virtual inputs','sliders')
 for(const [i,l] of d.lanes.entries()){
    const v=inputsF[l.id]
    keyValueBG(g,x,y+14,w,v.title,unitF(l,q.drive[i]),i?t.indigo:t.accent)
    btnBG(g,x,y+24,w,36,'f-input:'+i,'Change sensor '+addressF(i),'switch','soft')
    y+=72
 }
 lineBG(g,x,y+1,w);y+=15
 const info=waitInfoF(d,q)
 y=panelNoteBG(g,x,y,w,info.title,2,t.accent)
 y=panelNoteBG(g,x,y,w,info.detail,5)
 y=panelButtonBG(g,x,y,w,'f-page:rule','Edit the rule','ruleF')
 y=panelButtonBG(g,x,y,w,'f-page:teach','Teach by example','sparkBG')
 btnBG(g,x,y,w,33,'f-page:experiment','Try a change','compareK','teal')
 return y+33
}
function codeInspectorBG(g,f,x,y,w){
 const q=pointNowF(f),d=f.d,t=inkBG
 y=panelTitleBG(g,x,y,w,'At '+q.ms+' ms','codeF')
 y=panelNoteBG(g,x,y,w,sentenceF(d),5)
 for(let [i,l] of d.lanes.entries()){
    keyValueBG(g,x,y+16,w,'Gate '+addressF(i),q.gates[i]?'True':'False',q.gates[i]?t.accent:t.quiet);y+=27
 }
 keyValueBG(g,x,y+16,w,'Held',q.held+' ms');y+=27
 keyValueBG(g,x,y+16,w,'Request',q.on?'High':'Low');y+=31
 y=panelNoteBG(g,x,y,w,'The controller reads a 12-bit signal every 10 ms. Output is a request in simulation.',5)
 y=panelButtonBG(g,x,y,w,'f-page:rule','Edit decision rule','ruleF')
 y=panelButtonBG(g,x,y,w,'f-page:timeline','Draw a test input','pulseG')
 return panelButtonBG(g,x,y,w,'bg:grab:vcd','Export logic · VCD','exportBG','teal')
}
function inspectorBG(g,s,x,y,w,h){
 const f=s.e.product,a=stateBG(f),u=x+19,width=w-38,top=y+20
 if(a.panel==='guide')return assistantBG(g,f,u,top,width)
 if(a.panel==='effect')return effectPanelBG(g,f,u,top,width)
 if(a.tab==='pcb'&&a.panel==='layout')return movementBG(g,f,u,top,width)
 if(a.tab==='pcb'&&a.scene==='case')return caseInspectorBG(g,f,u,top,width)
 if(a.tab==='pcb'&&['copper','front','back'].includes(a.scene))return routingPanelBG(g,f,u,top,width)
 if(a.tab==='device')return deviceInspectorBG(g,f,u,top,width)
 if(a.tab==='test')return reviewerBG(g,f,u,top,width)
 if(a.tab==='code')return codeInspectorBG(g,f,u,top,width)
 return partInspectorBG(g,s,u,top,width,h)
}
function signalStoryBG(g,s,x,y,w,h){
 const f=s.e.product,t=inkBG,a=stateBG(f),newer=a.impact,old=checkedF(f),q=pointNowF(f)
 const has=!!(f.mode==='recorded'&&f.csv?.want),errors=has?recordResultF(f).errors:[]
 const extra=shiftedPlotBG(f)
 const pending=syncedStoryBG(f)
 const revise=!!pending&&!extra&&a.tab!=='test'&&!has
 const primary=extra?'bg:stress-close':a.tab==='test'?'f-page:replay':has?'bg:target':'bg:run'
 const msg=extra?'Original':a.tab==='test'?'Open signal':has?errors.length?w<420?'Review':'Review timing':'See results':'Run checks'
 const stat=revise?(w<545?'Check revision '+f.rev:pending):extra?extra.errors.length+' of 400 differ':w<524?(a.tab==='test'?'Simulation · 10 ms':has?errors.length?errors.length+' of 400 differ':'400 of 400 match':old?'Tests available':'Simulation only'):a.tab==='test'?has?'Sensor CSV · 10 ms samples':'Simulation · 10 ms samples':has?errors.length?'Output misses the target at '+errors.length+' of 400 samples.':'All 400 samples match the target.':old?f.checked.pass?'Standard model checks passed.':'Review the failed checks.':newer?'Revision '+f.rev+' needs a fresh check.':'Run a simulation to check the rule.'
 const c=(revise|| (extra?extra.errors.length:has&&errors.length))?t.amber:t.accent
 lineBG(g,x,y,w)
 g.icon(has&&errors.length?'infoF':'traceBG',x+23,y+h/2,17,c)
 const button=Math.min(150,w*.38)
 g.label(x+40,y+h/2+4.8,ellipsis(stat,w-button-59,13.5),13.5,c,500)
 btnBG(g,x+w-button-9,y+(h-36)/2,button,36,primary,msg,'arrowBG','plain')
}
function speakBG(f){
 const a=stateBG(f),q=shiftedPlotBG(f)?.points[f.at]||pointNowF(f),p=partBG(f)
 return f.d.name+'. '+tabsBG.find(t=>t[0]===a.tab)[1]+'. Simulation at '+q.ms+' milliseconds. '+p.ref+', '+p.value+', selected. '+addressF(f.lane)+' output '+q.volts[f.lane].toFixed(4)+' volts. '+(q.on?'Request high.':'Request low.')
}
function readerBG(s,v){
 const f=s.e.product,t=stateBG(f),q=pointNowF(f),b=boardForF(f),pin=stagePinsBG(f)
 let out='<h1 id="heading" tabindex="-1">'+esc(f.d.name)+'</h1><p>'+esc(s.alert||s.note||speakBG(f))+'</p><p>'+esc(promiseF(f.d))+' Local simulation only.</p>'
 out+='<h2>'+esc(f.ref)+' planned connections</h2><ul>'+pin.map(p=>'<li>'+esc(p.id+' '+p.role+' '+p.net+' · practice '+p.target)+'</li>').join('')+'</ul>'
 out+='<details><summary>Parts and nets</summary><ul>'+b.parts.map(p=>'<li>'+esc(p.ref+' '+p.value+' · '+p.pads.map(v=>v.net).join(', '))+'</li>').join('')+'</ul></details>'
 if(t.tab==='code')out+='<pre>'+esc(hostF(f.d))+'</pre>'
 if(t.tab==='build')out+=labReadingF(f)
 if(t.tab==='test'&&shiftedPlotBG(f)){
   const v=currentStressBG(f)
   out+='<h2>Separate timing check</h2><p>'+v.exact+' of '+v.total+' exact, '+v.within+' within ten milliseconds. Start and end offsets for B are relative to A.</p>'
 }
 const words=[...new Set(v.texts.filter(k=>k.z>=12.5).map(k=>k.t))]
 return out+'<details'+(s.reader?' open':'')+'><summary>Visible information</summary><p>'+esc(words.join(' · '))+'</p></details>'
}
function compactBarBG(g,f,x,y,w,h){
 const t=inkBG,p=partBG(f),a=stateBG(f),small=w<452,verySmall=w<354
 const btn=(u,id,key,label,enabled=true)=>btnBG(g,u,y+2,36,38,id,'',key,enabled?'quiet':'off',label)
 const start=x+4,r=x+w-4
 btn(start,'bg:cycle:-1','angleBG','Previous component')
 const space=small?verySmall?66:103:140
 const show=verySmall?p.ref:p.ref+' · '+p.value
 g.mid(start+36+space/2,y+h/2,ellipsis(show,space-3,13,true),13,t.ink,550)
 btn(start+36+space,'bg:cycle:1','nextF','Next component')
 if(w>=636){
   g.label(start+space+95,y+25,ellipsis(f.d.name,w-509,13,true),13,t.quiet,550)
 }
 const end=r-38
 btn(end,'bg:learn','helpBG','Show a quick explanation')
 const bench=small?36:104
 btnBG(g,end-bench-2,y+2,bench,38,'f-page:lab',small?'':'Bench','probeBG','quiet','Breadboard, instruments and AD2 records')
 btn(end-bench-39,'bg:redo','redoBG','Redo last model edit',a.redo.length>0)
 btn(end-bench-77,'bg:undo','undoF','Undo last model edit',f.past.length>0)
 lineBG(g,x,y+h-1,w)
}
function renderBG(s,width,sim){
 holdViewE(s)
 const w=clip(Math.round(width),320,2048),mobile=w<818,a=stateBG(s.e.product),f=s.e.product
 const t=inkBG,g=new Canvas(w),side=w>=1060?clip(Math.round(w*.158),196,240):0
 const viewH=s.screenHeight||900,short=viewH<812&&!mobile
 const right=mobile?0:clip(Math.round(w*.208),268,328),pad=mobile?5:short?7:10
 const top=mobile?53:short?50:57,x=side||pad,sw=w-x-pad,cw=sw-right,tabH=mobile?45:short?44:51
 const strip=side?0:42
 s.workWidthF=w;s.view=f.view;s.margin=x
 s.sceneRegion=s.scopeRegion=s.valueRegion=s.gridRegion=s.cameraBox=null
 s.slidersF=[]
 const note=s.alert||s.note||'',band=note?Math.max(44,20+wrap(note,sw-71,13.5).length*19):0
 const y=top+tabH+band+strip,scopeH=mobile?246:clip(Math.round(viewH*.255),180,306)
 const call=mobile?44:short?40:46
 const min=mobile?a.tab==='test'?450:a.tab==='code'?410:a.tab==='build'?393:a.tab==='circuit'?389:335:
    a.tab==='test'?386:a.tab==='build'||a.tab==='circuit'||a.tab==='code'?365:347
 const preferred=mobile?clip(cw*.85,min,a.tab==='test'?475:450):clip(viewH-y-scopeH-call-pad,min,850)
 // Draw the inspector independently so long notes can expand the sheet without overlap.
 const aux=new Canvas(w);aux.seq=500
 const stop=inspectorBG(aux,s,mobile?x:x+cw,mobile?0:y,mobile?sw:right,preferred+call)
 const canvasH=mobile?preferred:Math.max(preferred,stop+7-y-call)
 const scopeTop=y+canvasH+call
 const h=Math.ceil(scopeTop+scopeH+pad+(mobile?stop+17:0))
 g.rect(0,0,w,h,t.frame)
 topBG(g,f,w,side,top)
 if(side)sidebarBG(g,s,0,top,side,h-top-pad)
 g.rect(x,top,sw,h-pad-top,t.paper,14,t.rule)
 tabsBarBG(g,f,x,top,sw,tabH)
 if(!side)compactBarBG(g,f,x,top+tabH+band,sw,strip)
 if(note){
    g.rect(x+1,top+tabH+1,sw-2,band-1,s.alert?t.apricot:t.accentLight)
    g.para(x+17,top+tabH+23,sw-65,note,13.5,19,s.alert?t.amber:t.accent,30)
    btnBG(g,x+sw-45,top+tabH+(band-36)/2,38,36,'dismiss','','close','plain','Dismiss message')
 }
 const render={pcb:pcbBG,device:deviceBG,circuit:schematicBG,build:buildBG,code:programBG,test:assessmentBG}[a.tab]
 render(g,s,x+1,y+1,cw-2,canvasH-2)
 signalStoryBG(g,s,x+1,y+canvasH,cw-2,call)
 if(right)g.line(x+cw,y,x+cw,scopeTop,t.rule)
 instrumentBG(g,s,x+1,scopeTop,sw-2,scopeH)
 if(s.reader){
    // A real button remains available in text mode without requiring the skip link.
    g.hit(0,0,1,1,'reader','Return to graphics')
 }
 const offset=mobile?scopeTop+scopeH:0
 if(mobile)lineBG(g,x,offset,sw)
 groupE(g,0,offset);g.add(aux.body);endE(g)
 for(const k of ['texts','fields','buttons'])g[k].push(...aux[k].map(q=>({...q,y:q.y+offset})))
 return {w,h,svg:g.svg(h,sim),buttons:g.buttons,texts:g.texts,fields:g.fields}
}
