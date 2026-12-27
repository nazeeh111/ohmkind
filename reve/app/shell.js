// One frame and one working sheet. Compact layouts move the rail into the lab picker.
const inkE={frame:'#edf2f0',ink:'#172e31',soft:'#526866',muted:'#506561',line:'#dce5e1',edge:'#c6d4ce',bar:'#dfeae5',
  green:'#00685c',tint:'#e2f3ee',sky:'#e8f1fa',blue:'#315d91',amber:'#9c4519',warm:'#fff1db',red:'#aa3c24',white:'#ffffff',pale:'#f5f8f7'}
function frameE(width){
 const w=clip(Math.round(width),320,1640),phone=w<680,rail=w>=1136?224:0,top=phone?56:60
 const px=phone?14:24,gap=phone?0:10,offset=rail||gap
 const x=offset+px,iw=w-x-gap-px,r=iw>=780?Math.round(clip(iw*.296,296,370)):0
 const split=r?iw-r-48:iw
 return {w,phone,top,rail,x,px,iw,gap,offset,r,split,rx:r?x+split+48:x,rw:r||iw}
}
function sheetE(g,f,h){
 const t=inkE
 g.rect(0,0,f.w,h,t.frame)
 g.rect(f.offset,f.top,f.w-f.gap-f.offset,h-f.top-f.gap,t.white,f.phone?0:16)
}
function dividerE(g,f,y,h){
 if(f.r)g.line(f.rx-24,y,f.rx-24,h,inkE.line)
}
function stageE(g,x,y,w,h){
 const id='frame'+(++g.seq)
 g.add('<defs><clipPath id="'+id+'"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="12"/></clipPath></defs><g clip-path="url(#'+id+')">')
}
function endE(g){g.add('</g>')}
Object.assign(glyphs,{
 nightE:'M5 20h7M9 20 5 10l10-6m-2 4 5-4 3 7-8 5zM15 18l1 2m3-5 2 2',
 buttonE:'M3 13h18v7H3zM7 13V9m10 4V9M5 9V6q0-2 2-2h10q2 0 2 2v3z',
 fanE:'M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 11C0 14 0 3 6 6c1 3 4 3 5 4M12 10C9 0 20 0 17 6c-3 1-3 4-3 5M14 12c10-3 10 8 4 5-1-3-4-3-5-3M12 14c3 10-8 10-5 4 3-1 3-4 3-5',
 tankE:'M4 5h16v16H4zM2 5h20M6 12q3-3 6 0t6 0M16 8h2m-2 9h2',
 notesE:'M6 3h14v18H6zM3 7h5m-5 5h5m-5 5h5M12 7h4m-4 5h4',
 leftE:'M15 5l-7 7 7 7',foldE:'M5 15l7-7 7 7',menuE:'M3 5h18M3 12h18M3 19h18',
 helpE:'M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20M9 9a3 3 0 1 1 5 2.5Q12 13 12 14m0 3v.1',
 textE:'M3 19 9 5l6 14M5 15h8M17 12q4-2 4 2v5m0-4c-7-1-6 6 0 3',
 compassE:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 8l-2 6-6 2 2-6z',
 listE:'M3 6h.5M3 12h.5M3 18h.5M8 6h13M8 12h13M8 18h13',
 skipE:'M4 6l9 6-9 6zM17 6v12',
 compareE:'M3 5h7v14H3zM14 5h7v14h-7z',
 resultE:'M4 18v-5m6 5V7m6 11v-8m5 8V4',
 waveE:'M2 12h4q2-15 6 0t6 0h4'
})
function buttonE(g,x,y,w,id,text,kind='normal',icon='',hint='',h=44){
 const t=inkE
 const [fill,fg,edge]={
   normal:[t.white,t.ink,t.edge],link:['none',t.green,'none'],quiet:['none',t.soft,'none'],soft:[t.tint,t.green,'none'],
   main:[t.green,t.white,t.green],selected:[t.tint,t.green,t.green],muted:[t.pale,t.ink,t.line],warn:[t.warm,t.amber,'none']
 }[kind]
 const ny=y+3,bh=h-6
 g.rect(x+1,ny,w-2,bh,fill,8,edge,kind==='selected'?1.6:1)
 const has=!!text,sz=w>142&&h>=48?15:14
 const fs=widthOf(text,sz,true)<=w-10-(icon?23:0)?sz:13
 const str=ellipsis(text,w-10-(icon?23:0),fs,true),a=x+w/2,cy=y+h/2
 if(icon)g.icon(icon,a-(has?widthOf(str,fs,true)/2+4:0),cy,18,fg)
 if(has)g.mid(a+(icon?11:0),cy,str,fs,fg,550)
 g.hit(x,y,w,h,id,hint||text,9)
 if(id&&kind==='selected')g.buttons.at(-1).pressed=true
}
function pressE(g,selected){g.buttons.at(-1).pressed=!!selected}
function linkE(g,x,y,w,id,text,icon,active=false,done=false){
 const t=inkE,c=active?t.green:t.ink
 if(active)g.rect(x,y+2,w,40,t.bar,8)
 g.icon(icon,x+20,y+22,19,c)
 g.label(x+41,y+27,ellipsis(text,w-(done?72:49),14,true),14,c,active?600:450)
 if(done)g.icon('checkD',x+w-18,y+22,16,t.green)
 g.hit(x,y,w,44,id,text+(done?', passed both tests':''),8)
 if(active)g.buttons.at(-1).current=true
}
function sectionE(g,x,y,w,label,minor=''){
 const t=inkE
 g.label(x,y+18,label,17,t.ink,600)
 if(minor)g.label(x+w,y+17,minor,13,t.soft,500,'end')
 return y+32
}
function rowE(g,x,y,w,items,active,kind='normal',h=44){
 const gap=5,rw=(w-gap*(items.length-1))/items.length
 items.forEach(([id,name,icon,hint],i)=>{
   const on=active===id
   buttonE(g,x+(rw+gap)*i,y,rw,id,name,on?'selected':kind,icon,hint,h)
   if(active!=null)pressE(g,on)
 })
 return y+h
}
function messageE(g,x,y,w,head,msg,style='plain'){
 const t=inkE,fg=style==='ok'?t.green:style==='warn'?t.amber:t.ink
 const a=x+16,tw=w-32,h=37+wrap(msg,tw-4,14).length*20+14
 g.rect(x,y,w,h,style==='ok'?t.tint:style==='warn'?t.warm:t.pale,11)
 g.icon(style==='ok'?'checkD':style==='warn'?'info':'lamp',a+9,y+22,18,fg)
 g.label(a+26,y+27,ellipsis(head,tw-24,15,true),15,fg,600)
 g.para(a,y+49,tw,msg,14,20,t.ink)
 return y+h
}
const tabsE=[['try','Try it','play'],['circuit','Circuit','studio'],['build','Build','cube'],['repair','Repair','wrench']]
const menuNamesE={targets:'My design limits',moment:'Why did that happen?','try-part':'Compare spare parts',bench:'My bench',make:'New design',read:'Read a part',menu:'All labs & tools',open:'Open a file',save:'Save your work',help:'How to use BenchGuide',studio:'Circuit studio',adopt:'Try your circuit',compare:'Compare choices',notes:'Lab notebook',input:'Make a test',logic:'See the numbers',restore:'Open a workbook',reset:'Start again',source:'Use your circuit'}
function navE(g,s,f){
 const e=s.e,t=inkE,l=currentE(s),r=f.w-(f.phone?8:18)
 const y=f.phone?6:8
 if(f.rail||!f.phone){
   logo(g,20,y+5)
   g.label(63,y+29,'BenchGuide',20,t.ink,600)
   if(!f.rail)buttonE(g,200,y,79,'e-menu:menu','Labs','normal','menuE')
   if(f.rail||f.w>769){
     const xx=f.rail?f.rail+3:305
     g.icon('lock',xx+8,y+22,16,t.soft)
     g.label(xx+25,y+27,e.menu==='bench'?'Review only':'Simulation only',14,t.soft,500)
   }
   buttonE(g,r-318,y,90,'e-menu:open','Open','quiet','folder')
   buttonE(g,r-224,y,87,'e-menu:save','Save','quiet','save')
   buttonE(g,r-125,y,125,'e-menu:studio','Full studio','normal','studio')
 }else{
   buttonE(g,6,y,44,'e-menu:menu','','quiet','menuE','Choose a lab or tool')
   if(f.w>=374)logo(g,52,y+5)
   g.label(f.w>=374?94:52,y+28,'BenchGuide',f.w<374?16:18,t.ink,600)
   buttonE(g,r-157,y,62,'e-menu:bench','Bench','quiet','','Bench and AD2')
   buttonE(g,r-91,y,44,'e-menu:open','','quiet','folder','Open a file')
   buttonE(g,r-44,y,44,'e-menu:save','','quiet','save','Save your work')
 }
 if(f.rail){
   const x=12,w=f.rail-24
   g.label(x+12,95,'Experiments',13,t.soft,600)
   idsE.forEach((id,i)=>{
     const m=storiesE[id],lab=e.labs[id]
     linkE(g,x,110+44*i,w,'e-lab:'+id,m.name,m.icon,id===l.id&&!e.menu,lab?.check?.pass)
   })
   g.line(24,307,198,307,t.edge)
   g.label(24,340,'Workspace',13,t.soft,600)
   ;[['bench','Bench & AD2','probe'],['notes','Lab notebook','notesE'],['make','New design','edit'],['read','Read a part','sliders']].forEach(([id,title,icon],i)=>linkE(g,x,353+44*i,w,'e-menu:'+id,title,icon,e.menu===id))
   g.line(24,550,198,550,t.edge)
   linkE(g,x,567,w,'e-menu:help','Help & keys','helpE',e.menu==='help')
   linkE(g,x,611,w,'reader',s.reader?'Return to graphics':'Text view','textE')
 }
}
function headE(g,s,f){
 const l=currentE(s),e=s.e,t=inkE,m=storiesE[l.id],x=f.x,y=f.top,w=f.iw
 if(e.menu){
    const back=e.history.at(-1),label=back?menuNamesE[back]:m.name
    const mw=Math.min(w-95,widthOf(label,14,true)+42)
    buttonE(g,x-6,y+8,mw,'e-close',label,'link','back','Back to '+label)
    if(f.phone)g.label(x+w,y+35,'Simulation',12,t.soft,500,'end')
    const n=g.para(x,y+83,w,menuNamesE[e.menu],f.phone?23:26,29,t.ink,2,600)
    return n+2
 }
 g.label(x,y+(f.phone?30:39),m.name,f.phone?23:26,t.ink,600)
 if(f.phone){
    g.icon('lock',x+w-86,y+24,14,t.soft)
    g.label(x+w,y+28,'Simulation',12,t.soft,550,'end')
 }else{
   if(!f.rail)buttonE(g,x+w-137,y+10,137,'e-menu:notes','Notebook','quiet','notesE')
   if(l.custom)g.label(x+widthOf(m.name,26,true)+20,y+37,'Your circuit',14,t.green,550)
 }
 const sub=l.tab==='try'?m.goal:l.tab==='circuit'?m.why.split('.')[0]+'.':l.tab==='build'?'Place the leads on a virtual board. Keep real power disconnected.':'Find the cause on a practice copy. Your own build stays intact.'
 const ty=g.para(x,y+(f.phone?53:64),w,sub,15,21,t.soft)+1
 let left=x
 for(const [id,name,ico] of tabsE){
    const on=l.tab===id,tw=f.phone?w/4:Math.min(132,widthOf(name,15,true)+62),c=on?t.green:t.soft
    const cx=left+tw/2
    if(!f.phone)g.icon(ico,cx-widthOf(name,15,true)/2-4,ty+21,18,c)
    g.mid(cx+(f.phone?0:12),ty+21,name,f.phone?14:15,c,on?600:450)
    g.hit(left,ty,tw,44,'e-tab:'+id,name)
    if(on){g.buttons.at(-1).current=true;g.rect(left,ty+42,tw,3,c,1)}
    left+=tw
 }
 if(f.r&&l.tab==='try'){
   const sw=Math.min(421,x+w-left-10)
   conditionsE(g,l,x+w-sw,ty-4,sw)
 }
 g.line(x,ty+45,x+w,ty+45,t.line)
 return ty+(f.phone?59:65)
}
function studioBarE(g,s,y){
 const x=s.margin,w=g.w-x*2,room=w>=486,third=Math.min(w/3,161)
 buttonE(g,x,y+2,third,'e-return',room?'Back to labs':'Labs','link','back')
 buttonE(g,x+third,y+2,third,'e-review',room?'Bench & AD2':'Bench','link',room?'probe':'','Review this project on my bench')
 if(!s.w.readOnly&&validLabCircuitE(s.w.d))buttonE(g,x+w-third,y+2,third,'e-adopt',room?'Try in a lab':'Try in lab','normal',room?'compassE':'')
 return y+48
}
function renderE(s,width,sim=false){
 holdViewE(s)
 const f=frameE(width),g=new Canvas(f.w),t=inkE,e=s.e,l=currentE(s)
 s.scopeRegion=s.valueRegion=s.gridRegion=s.sceneRegion=s.cameraBox=null
 s.cursorText=null;s.count=1;s.margin=f.x
 navE(g,s,f)
 let y=e.menu==='bench'?benchNameE(g,s,f):headE(g,s,f)
 if(s.alert||s.note){
   const str=s.alert||s.note,n=wrap(str,f.iw-61,14).length,h=Math.max(48,25+20*n)
   g.rect(f.x,y,f.iw,h,s.alert?t.warm:t.tint,9)
   g.para(f.x+13,y+26,f.iw-57,str,14,20,s.alert?t.amber:t.green)
   buttonE(g,f.x+f.iw-44,y+(h-44)/2,44,'dismiss','','quiet','close','Dismiss message')
   y+=h+14
 }
 let end=e.menu?menuE(g,s,f,y):({try:playPageE,circuit:explorePageE,build:workshopE,repair:repairPageE})[l.tab](g,s,f,y)
 const base=end+22
 g.line(f.x,base,f.x+f.iw,base,t.line)
 if(!f.rail){
    const third=f.iw/3
    buttonE(g,f.x,base+7,third,'e-menu:help','Help','quiet','helpE')
    buttonE(g,f.x+third,base+7,third,'reader','Text view','quiet',third>=105?'textE':'',s.reader?'Return to graphics':'Use text view')
    buttonE(g,f.x+2*third,base+7,third,'e-menu:studio','Studio','quiet','studio')
    end=base+59
 }else{
    g.label(f.x,base+27,e.menu==='bench'?'Read-only evidence review. No physical test commands.':'Simulated signals only. No hardware connected to these labs.',13,t.soft)
    g.label(f.x+f.iw,base+27,'BenchGuide E',13,t.soft,450,'end');end=base+45
 }
 const h=Math.ceil(Math.max(f.rail?685:620,end+f.gap)),body=g.body
 g.body='';sheetE(g,f,h);g.add(body)
 return {w:f.w,h,svg:g.svg(h,sim),buttons:g.buttons,texts:g.texts,fields:g.fields}
}
