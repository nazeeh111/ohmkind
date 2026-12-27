// The first screen starts at the signal. Building the physical version is optional.
function selectLead(s,k){
 requireBG(s.w.plan.keys.includes(k),'That terminal is unavailable.')
 s.w.selected=k;s.valueText=null;s.bank=null;s.probes=false
}
function setPin(s,k){selectLead(s,k)}
function selectPart(s,ref){
 const p=s.w.plan.pieces.find(p=>p.ref===ref)
 requireBG(p,'Select a listed component.')
 selectLead(s,pinsOf(p).find(k=>!s.w.placed[k])||pinsOf(p)[0])
}
function sliderD(g,x,y,w,t,key,description,color=D.accent){
 g.rect(x,y-2,w,4,'#dbe4e1',2)
 g.rect(x,y-2,w*clip(t,0,1),4,color,2)
 g.circle(x+w*clip(t,0,1),y,7,D.paper,color,2.5)
 g.hit(x-8,y-14,w+16,28,key,description)
}
function schematicPanel(g,s,x,y,w,h){
 card(g,x,y,w,h)
 const a=x+18,mini=w<480
 g.label(a,y+31,'Schematic',17,D.ink,600)
 if(w>=607)act(g,x+w-455,y+11,155,32,'go:probes','Signal explorer','link','probe')
 if(!mini)act(g,x+w-294,y+11,109,32,'go:parts','Parts list','mute','layers')
 segments(g,x+w-178,y+10,162,[['design','Design'],['actual','As built']],s.asBuilt?'actual':'design','schema')
 divider(g,x,y+53,w)
 const area=h-110
 if(!s.asBuilt)dots(g,x+2,y+55,w-4,area,19)
 if(s.asBuilt)drawObservedD(g,s,x+14,y+56,w-28,area-8)
 else if(!s.drawing&&s.w.d.parts.length===3&&s.w.d.nets.length===3&&w>=415&&simpleLadder(s.w.d)){
   drawLadder(g,s,x+12,y+55,w-24,area)
 }else if(!s.asBuilt&&s.drawing){
   drawingSurface(g,s.drawing,x+12,y+58,w-24,area-8,{focus:pinName(s.w.selected),preview:true})
 }else drawSchematic(g,s,x+14,y+56,w-28,area-8)
 const p=activePart(s.w)
 const note=s.asBuilt?(s.w.report?.graph?.full?mini?'N = net   ? = unknown':'N = measured net. ? = unknown contact.':'Positions only until electrical checks pass.'):
   (s.w.d.acPractice?'AC amplitude reused for practice DC and step.':p.ref+'   ·   '+p.nets.map(printableNet).join(' → '))
 divider(g,x+16,y+h-51,w-32)
 g.circle(a+5,y+h-25,4,D.accent)
 g.label(a+18,y+h-20,ellipsis(note,w-(mini?132:200),13),13,D.quiet,500)
 const pager=g.buttons.find(b=>b.id==='sym-page'&&b.y>y)
 if(pager){
    s.symPages=Number(pager.label.split('/').at(-1))
    return
 }
 if(mini)act(g,x+w-106,y+h-43,92,35,'go:parts','Parts','link','layers')
 else act(g,x+w-174,y+h-43,158,35,'next-part','Next component','link','','right')
}
function simpleLadder(d){
 const supply=d.parts.find(p=>p.kind==='V')
 return d.canSim&&supply&&d.parts.some(p=>p.kind!=='V'&&p.nets.includes(supply.nets[0])&&p.nets.includes(d.out))&&d.parts.some(p=>p.kind!=='V'&&p.nets.includes('0')&&p.nets.includes(d.out))
}
function drawLadder(g,s,x,y,w,h){
 const d=s.w.d,src=d.parts.find(p=>p.kind==='V'),p=d.parts.find(p=>p!==src&&!p.nets.includes('0')),q=d.parts.find(p=>p!==src&&p!==d.parts.find(p=>p.kind!=='V'&&!p.nets.includes('0')))
 const sync=s.page==='studio'&&w>555&&['step','pulse','sine'].includes(s.mode)
 let reading=null
 if(sync){try{reading=instantD(s)}catch{}}
 const focus=activePart(s.w),hue=p=>p.ref===focus.ref?D.accent:'#344f55'
 const a=x+w*.175,b=x+w*.785,t=y+61,u=y+h-32,c=(a+b)/2,m=(t+u)/2
 g.line(a,t,b,t,D.quiet,2);g.line(a,u,b,u,D.quiet,2)
 g.line(a,t,a,u,D.quiet,2);g.line(b,t,b,u,D.quiet,2)
 g.path('M'+c+' '+u+'v7m-10 0h20m-16 5h12m-9 5h6',D.quiet,1.9)
 for(let [n,X,col] of [[src.nets[0],a,'#9f4d2e'],[d.out,b,D.accent]]){
   g.circle(X,t,4.3,col)
   const text=reading?ellipsis(n.toUpperCase(),45,12)+'  '+si(reading.nodes[n],'V'):ellipsis(n.toUpperCase(),52,12)
   const bw=reading?132:58
   g.rect(X-bw/2,t-43,bw,26,col===D.accent?D.mint:D.sand,6)
   g.mid(X,t-30,text,12,col,600,true)
 }
 if(reading){
   const r=d.parts.find(p=>p.kind==='R')
   if(r){
     const current=reading.parts[r.ref].current,dir=r.nets[0]===src.nets[0]?1:-1
     if(p===r&&Math.abs(current)>1e-11){
       const sign=Math.sign(current)*dir
       for(let z0 of [(a+c)/2,(b+c)/2]){
         const u=z0+sign*(s.cursor-.5)*27
         g.path('M'+(u-sign*6)+' '+(t-4)+'l'+(sign*7)+' 4l'+(-sign*7)+' 4',D.accent,2.2)
       }
     }
     const power=reading.parts[r.ref].power
     const label=si(Math.abs(current),'A')+'  ·  '+si(power,'W')
     g.mid(c,m-2,ellipsis(r.ref+'  '+label,b-a-140,13),13,D.link,550,true)
     const cap=d.parts.find(t=>t.kind==='C')
     if(cap)g.mid(c,m+22,cap.ref+' energy   '+si(reading.parts[cap.ref].energy,'J'),12.5,D.quiet,450)
   }
 }
 for(const [item,px,py,vert] of [[p,c,t,false],[src,a,m,true],[q,b,m,true]]){
   const hot=item.ref===focus.ref,fg=hue(item)
   const scale=vert?Math.min((u-t)/77,1.2):Math.min((b-a)/125,1.24)
   if(hot)g.rect(px-(vert?29:48),py-(vert?37:23),vert?58:96,vert?74:46,D.mint,9,'#9bcfc5')
   symbol(g,item,px,py,vert?(item.nets[0]==='0'?-90:90):(item.nets[0]===d.out?180:0),scale,fg)
   if(vert){
     const left=item===src,tx=px+(left?(w>520?-38:35):(w>520?38:-35))
     const anch=tx<px?'end':'start'
     g.label(tx,py-3,item.ref,14,fg,600,anch)
     g.label(tx,py+16,partValue(item),13,fg,450,anch)
   }else g.mid(px,py-31,item.ref+'   '+partValue(item),14,fg,600)
   g.hit(px-(vert?30:55),py-(vert?34:43),vert?60:110,vert?68:67,'part:'+item.ref,'Select '+item.ref+' '+partValue(item))
 }
}
function previewCard(g,s,x,y,w,h){
 card(g,x,y,w,h,'#e8efed','#d7e0de')
 g.label(x+18,y+31,'Build preview',17,D.ink,600)
 act(g,x+w-115,y+10,104,34,'go:build','Open 3D','link','','arrowup')
 modelView(g,s,x+8,y+49,w-16,h-89)
 const p=activePart(s.w)
 g.mid(x+w/2,y+h-21,ellipsis(p.ref+'   /   '+pinsOf(p).map(k=>s.w.plan.map[k]).join('   →   ')+'   ·   Planned',w-26,12.5),12.5,D.quiet,500,true)
}
function partPanel(g,s,x,y,w,h){
 const a=x+19,iw=w-38,p=activePart(s.w),ref=p.ref,refTitle=NAMES[p.kind]||p.kind
 card(g,x,y,w,h)
 partArt(g,p,a+24,y+34,.54)
 g.label(a+60,y+30,ellipsis(ref+'   '+refTitle,iw-143,16,true),16,D.ink,600)
 g.label(a+60,y+48,ellipsis(p.nets.map(printableNet).join(' → '),iw-122,12.5),12.5,D.quiet)
 act(g,x+w-85,y+16,32,32,'prev-part','','tile','back')
 act(g,x+w-47,y+16,32,32,'next-part','','tile','arrow')
 divider(g,a,y+65,iw)
 const edit=!s.w.readOnly&&!s.live&&p.kind!=='W'
 if(edit){
    const label=({R:'Resistance',C:'Capacitance',L:'Inductance',V:'Voltage',E:'Gain'})[p.kind]
    g.label(a,y+90,label+' ('+UNITS[p.kind]+')',13,D.quiet,500)
    g.label(a+iw,y+90,partValue(p),14,D.accent,600,'end',true)
    fieldD(g,a,y+101,iw-91,41,'value',ref+' '+label,s.valueText??editable(p))
    act(g,a+iw-83,y+101,83,41,'value','Apply','primary')
    const presets=valuesFor(p),v=p.value
    const near=presets.map(k=>Math.abs(Math.log(k/v)))
    const active=near.indexOf(Math.min(...near))
    sliderD(g,a+8,y+168,iw-16,active/(presets.length-1),'values','Drag to change '+p.ref+' through standard values')
    s.valueRegion={x:a+8,w:iw-16,presets}
    g.label(a,y+196,si(presets[0],UNITS[p.kind]),12,D.quiet)
    g.label(a+iw,y+196,si(presets.at(-1),UNITS[p.kind]),12,D.quiet,450,'end')
    g.mid(a+iw/2,y+192,'Standard values',11.5,D.quiet)
    g.para(a,y+221,iw,s.technical?partExplain(p,true):editorHelp(s,p),13.5,18,D.quiet,3)
 }else{
    g.para(a,y+101,iw,p.kind==='W'?'This jumper links two strips. Its two ends must conduct.':'Recorded components stay read only. A practice copy can be changed and retested.',15,22,D.quiet)
 }
 const cw=(iw-9)/2
 act(g,a,y+h-54,cw,37,'go:optimize','Tune design','mint','tune')
 act(g,a+cw+9,y+h-54,cw,37,s.w.readOnly?'copy':'undo-design',s.w.readOnly?'Practice copy':'Undo edit',s.w.readOnly||s.undo.length?'normal':'off','undo')
}
function studio(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<975,mini=w<500
 const side=n?w:Math.max(346,Math.floor(.335*w)),wide=n?w:w-side-16,right=n?m:m+wide+16
 const ah=mini?342:336
 schematicPanel(g,s,m,y,wide,ah)
 let leftEnd=y+ah+16,ry=n?leftEnd:y,chart,error=''
 try{chart=responseFor(s)}catch(e){error=e.message}
 if(!n){previewCard(g,s,right,ry,side,ah);ry+=ah+16}
 partPanel(g,s,right,ry,side,332)
 if(n)leftEnd=ry+348
 let extra=null
 if(chart&&s.baseline){
    try{
     extra=responseD(s.baseline,s.mode,s.hz,s.window,chart.time?chart.span:null).y
    }catch{}
 }
 const h=wide<640?361:332
 leftEnd+=scopeD(g,s,m,leftEnd,wide,chart,{error,extra,h,read:chart?.pole?'Cutoff  '+si(chart.pole,'Hz'):'Model'})+14
 let bottom=Math.max(leftEnd,ry+346)
 const b=bottom,span=n?w:wide
 const ss=span<570
 const ih=ss?106:56
 card(g,m,b,span,ih)
 const option=ss?span-24:Math.min(300,span*.46)
 segments(g,m+12,b+11,option,[['100','100 Hz'],['330','330 Hz'],['1000','1 kHz'],['3000','3 kHz']],String(s.hz),'hz')
 const x=ss?m+12:m+option+25,ty=ss?b+56:b+10,space=ss?span-24:span-option-37
 act(g,x,ty,space*.5-4,36,'pin-design',s.baseline?'Clear overlay':'Pin design',s.baseline?'mint':'link','pin')
 if(s.stepBase&&s.mode==='step')act(g,x+space*.5+4,ty,space*.5-4,36,'fit-time','Fit time','mint','expand')
 else act(g,x+space*.5+4,ty,space*.5-4,36,'go:probes','Probe nodes','link','probe')
 if(!n){
    act(g,right,b+6,(side-10)/2,43,'go:cases','Try a fault','normal','wrench')
    act(g,right+(side+10)/2,b+6,(side-10)/2,43,'go:goals','Design goal','primary','tune')
 }
 bottom+=ih
 if(n){
    act(g,m,bottom+14,w/2-4,41,'go:spec','Checks','normal','checkD')
    act(g,m+w/2+4,bottom+14,w/2-4,41,'go:goals','Design goal','primary','tune')
    previewCard(g,s,m,bottom+69,w,310);bottom+=379
 }
 if(s.spec){
    const sy=bottom+13
    card(g,m,sy,w,94)
    const target=specText(s.spec.target,s.spec.mode)+' ±'+s.spec.band+'%'
    let line,col
    try{
       const z=projectSpec(s)
       line='Prediction '+specText(z.nominal,s.spec.mode)+'   /   '+(z.pass?'All sampled corners match':'Review the tolerance range')
       col=z.pass?D.accent:D.amber
    }catch{line='Review this design against your target.';col=D.amber}
    g.label(m+16,sy+32,ellipsis('Goal  '+target,w-153,15,true),15,D.ink,600)
    g.label(m+16,sy+68,ellipsis(line,w-31,13),13,col)
    act(g,m+w-124,sy+9,110,37,'go:spec','Review','link','','arrow')
    bottom=sy+94
 }
 return bottom
}

function editorHelp(s,p){
 const d=s.w.d
 if(simpleLadder(d)&&d.parts.length===3&&p.kind==='C'&&p.nets.includes('0'))return 'Drag the slider right to store more charge. Watch the output rise more slowly and the cutoff fall.'
 if(simpleLadder(d)&&d.parts.length===3&&p.kind==='C')return 'This capacitor blocks steady voltage. A larger value lets slower changes through.'
 if(p.kind==='R'&&d.parts.length===3&&d.parts.some(p=>p.kind==='C'))return 'Resistance controls the speed of charging. Increase it to lengthen the time constant.'
 return partExplain(p,false)
}
