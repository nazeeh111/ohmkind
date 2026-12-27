// One continuous workbench. Primary destinations keep the same position across views.
Object.assign(glyphs,{
  homeG:'M2 7h20v11H2zM6 12h2l2-3 2 6 2-3h3M6 4h12M6 21h12',
  pulseG:'M2 12h4l3-7 4 14 3-7h6',recordG:'M4 3h16v18H4zM7 8h10m-10 4h6m-6 4h4',
  sampleG:'M12 3v18M2 12h20M5 5l14 14m0-14L5 19',
  liveG:'M3 6h18v12H3zM6 12h3l2-4 3 8 2-4h2',panelG:'M3 3h18v18H3zM9 3v18',
  toolsG:'M4 5h5v5H4zm11 0h5v5h-5zM4 15h5v5H4zm11 0h5v5h-5z',
  infoG:'M12 17v-5m0-5v.5M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20',
  moonG:'M19 16A9 9 0 0 1 8 4a9 9 0 1 0 11 12Z',
  previousG:'M8 12 20 5v14zM4 5v14', nextG:'M4 5v14l12-7zM20 5v14',
  holdG:'M4 17V6M9 19V3M15 15V8M20 18V6'
})
const shellG={rail:'#132b2a',muted:'#50605e',paper:'#fafaf7',light:'#ffffff',charcoal:'#112b2b',chalk:'#f5f8f0',border:'#d9dfd9',
 stage:'#152f30',cta:'#ff8b51',text:'#182f30',sun:'#ffd276',inputA:'#00705b',inputB:'#4857a0',mint:'#5cf3bc',lavender:'#acb3ff'}
function buttonF(g,x,y,w,id,text,kind='normal',icon='',hint='',h=44){
 const t=shellG
 let [bg,ink,stroke]=({
   main:[t.charcoal,t.chalk,'none'],normal:[t.light,t.text,'#cbd4cc'],link:['none','#006654','none'],quiet:['none',t.muted,'none'],
   selected:['#d9f2e7','#005644','#8abdae'],muted:['#eef1ec',t.text,'none'],soft:['#d7f1e6','#005d4f','none'],warn:['#fff1dd','#904723','none'],
   orange:[t.cta,'#2d2117','none'],dark:['#2c4747',t.chalk,'none'],glass:['none',t.chalk,'none']
 })[kind]
 const cy=y+h/2,bh=h-6
 if(bg!=='none'){
    if(!['dark','soft','warn','selected','muted'].includes(kind))g.rect(x+1,y+4,w-2,bh,'#c8d0c9',kind==='main'?9:8)
    g.rect(x+1,y+3,w-2,bh,bg,kind==='main'?9:8,stroke,1)
 }
 const sz=w>150&&h>=49?15:14,space=w-12-(icon?23:0)
 const k=widthOf(text,sz,true)>space?13:sz
 const val=ellipsis(text,space,k,true)
 if(icon)g.icon(icon,x+w/2-(val?widthOf(val,k,true)/2+4:0),cy,18,ink)
 if(val)g.mid(x+w/2+(icon?11:0),cy,val,k,ink,550)
 g.hit(x,y,w,h,id,hint||text,10)
 if(kind==='selected')g.buttons.at(-1).pressed=true
}
function tabsBarF(g,x,y,w,items,active,kind='normal',h=44){
 const gap=5,n=items.length,tab=active!=null
 const span=tab?w/n:(w-gap*(n-1))/n
 if(tab)g.rect(x,y+1,w,h-2,'#e8ede8',11)
 for(let [i,[id,title,icon,hint]] of items.entries()){
    const at=x+i*(span+(tab?0:gap)),center=at+span/2
    if(!tab){
       buttonF(g,at,y,span,id,title,kind,icon,hint,h)
       continue
    }
    const on=active===id,fg=on?'#123f36':'#4a5f5b'
    if(on){
       g.rect(at+4,y+6,span-8,h-9,'#c6d0c7',8)
       g.rect(at+3,y+4,span-6,h-9,'#ffffff',8,'#d5dcd6',.8)
    }
    const iconOk=icon&&widthOf(title,14,true)+44<=span
    let size=widthOf(title,14,true)+13<=span?14:13
    if(iconOk)g.icon(icon,center-widthOf(title,size,true)/2-4,y+h/2,16,fg)
    g.mid(center+(iconOk?11:0),y+h/2,title,size,fg,on?600:500)
    g.hit(at,y,span,h,id,hint||title,8)
    pressE(g,on)
 }
 return y+h
}
function frameF(width){
 const w=clip(Math.round(width),320,1640),mobile=w<720,wide=w>=1036
 const pad=mobile?14:w>=1340?32:22,x=pad,iw=w-2*pad,split=iw>=779,gutter=split?(w>=1280?42:34):0
 const side=split?clip(Math.round(iw*.305),306,432):iw
 const main=split?iw-gutter-side:iw
 return {w,x,iw,rail:0,mobile,wide,top:mobile?101:112,side,main,pad,gutter,gap:12,rx:split?x+main+gutter:x,split}
}
function placeNameF(g,f,z,x,y,max){
 const label=f.d.name,size=16,shell=shellG
 const shown=widthOf(label,size,true)+40>max?'Projects':label
 const span=Math.min(max,widthOf(shown,size,true)+40)
 g.label(x+7,y+28,shown,size,shell.text,600)
 g.icon('chevDownK',x+span-12,y+22,16,shell.muted)
 g.hit(x,y,span,44,'f-page:shelf',label+'. Switch projects or compare previous revisions.',7)
 if(max-span>85)g.label(x+span+13,y+27,'Rev '+f.rev,13,shell.muted,480)
}
Object.assign(glyphs,{
 chevDownK:'M5 9l7 7 7-7',
 searchK:'M20 20l-5.2-5.2M16.5 10a6.5 6.5 0 1 0-13 0 6.5 6.5 0 0 0 13 0Z',
 stackK:'M13 2L2 8l10 5 10-5-9-6ZM2 12l10 5 10-5M2 16l10 5 10-5',
 compareK:'M5 4v12m-3-3 3 3 3-3M19 20V8m-3 3 3-3 3 3M12 1v22',
 pathK:'M5 8a3 3 0 1 0 0-6 3 3 0 1 0 0 6ZM19 22a3 3 0 1 0 0-6 3 3 0 1 0 0 6ZM8 5h8c4 0 4 7 0 7H8c-4 0-4 7 0 7h8',
 fastK:'M4 18V6l9 6-9 6M16 6v12',
 expandK:'M3 10V3h7M14 3h7v7M3 14v7h7M21 14v7h-7'
})
function navRailF(g,f,z,reader){
 const {x,w,iw,top,mobile,wide}=z,t=shellG,right=x+iw
 const chrome=mobile?54:z.fit?50:62,cy=chrome/2
 const stamp='Open my projects'
 if(mobile){
    buttonF(g,5,cy-22,44,'f-page:more','','quiet','menuE','Find a tool or project')
    wordmarkF(g,54,cy-(w>=370?16:13),w>=370?.78:.65)
    g.hit(51,cy-22,w>=370?132:111,44,'f-page:shelf',stamp,8)
    buttonF(g,w-144,cy-22,44,'f-page:open','','quiet','folder','Open a local file')
    buttonF(g,w-99,cy-22,44,'f-page:files','','quiet','save','Save or export this project')
    buttonF(g,w-53,cy-22,44,'f-page:new','','main','plusF','New device')
 }else{
    wordmarkF(g,x,cy-18,.89)
    g.hit(x-1,cy-22,148,44,'f-page:welcome','Meet Ohmkind',6)
    g.line(x+163,cy-12,x+155,cy+12,'#c6cfca',1.5)
    const compact=w<938
    const start=right-(compact?205:335)
    let next=start-(compact?48:150)
    if(compact)buttonF(g,next,cy-22,44,'f-page:more','','quiet','searchK','Find a tool · Control or Command K')
    else{
       g.rect(next+2,cy-17,134,34,'#eff1ed',8)
       g.icon('searchK',next+19,cy,17,t.muted)
       g.label(next+33,cy+5,'Tools',14,t.text,500)
       const combo=typeof navigator!=='undefined'&&/Mac|iPhone|iPad/.test(navigator.platform||'')?'⌘ K':'Ctrl K'
       g.label(next+122,cy+5,combo,13,t.muted,500,'end')
       g.hit(next,cy-22,138,44,'f-page:more','Find a tool · Command K or Control K',7)
    }
    if(f.past.length){
       next-=48
       buttonF(g,next,cy-22,44,'f-undo','','quiet','undoF','Undo the last design edit')
    }
    placeNameF(g,f,z,x+174,cy-22,next-(x+176))
    const c=compact
    buttonF(g,start,cy-22,c?46:88,'f-page:open',c?'':'Open','quiet','folder','Open a local file')
    buttonF(g,start+(c?48:94),cy-22,c?46:90,'f-page:files',c?'':'Save','normal','save','Save this project or export files')
    buttonF(g,right-(c?106:144),cy-22,c?106:144,'f-page:new',c?'New':'New device','main','plusF')
 }
 g.line(0,chrome,w,chrome,'#e7ebe6')
 const labels=['Device','Rule','Circuit','PCB','Code','Tests']
 const secondary={receiver:'circuit',experiment:'home',probe:'circuit',stock:'circuit',practice:'lab',debug:'lab',records:'lab',example:'check',tune:'rule',inputs:'rule',teach:'rule',timeline:'home',insight:'home',replay:'home'}
 const area=secondary[f.page]||f.page
 const nav=navF.slice(0,6).map(([id,label,icon],i)=>[id,labels[i],i?icon:'homeG'])
 if(wide)nav.push(['lab','BenchGuide','pinF'],['labs','Labs','labF'],['agent','Review','agentF'])
 const room=wide?iw-(w>=1230?306:155):iw-(mobile?0:147)
 const blocks=[1.06,.84,.97,.82,.84,.86,1.34,.84,.99]
 const show=wide?w>=1180:!mobile&&w>=910
 const factor=room/blocks.slice(0,nav.length).reduce((a,b)=>a+b,0)
 const h=top-chrome,y=chrome
 let pos=x
 for(let [i,[id,name,icon]] of nav.entries()){
    let cell=mobile?room/6:factor*blocks[i]
    const selected=area===id,fg=selected?'#045c4e':'#485854'
    const size=mobile?13:14,mid=pos+cell/2,draw=show&&cell>widthOf(name,size,true)+32
    if(selected){
       g.rect(pos+5,top-3,cell-10,3,'#007460',1.5)
    }
    if(draw)g.icon(icon,mid-widthOf(name,size,true)/2-5,y+h/2,18,fg)
    g.mid(mid+(draw?12:0),y+h/2+1,name,size,fg,selected?610:500)
    g.hit(pos,y+1,cell,h-2,navPickF(id),id==='lab'?'BenchGuide · Breadboard and AD2':name,5)
    if(selected)g.buttons.at(-1).current=true
    pos+=cell
    if(i===5&&wide)g.line(pos,y+14,pos,top-14,'#ced9d5',1)
 }
 if(!mobile){
    if(w>=1230){
       g.circle(right-264,y+h/2,4,'#00715e')
       g.label(right-252,y+h/2+5,'Simulation',14,'#365e53',500)
    }
    if(f.page==='check')buttonF(g,right-142,y+(z.fit?1:3),142,'f-page:files','Project files','quiet','save')
    else buttonF(g,right-142,y+(z.fit?1:3),142,'f-test',checkedF(f)?f.checked.pass?'Retest':'Review tests':'Run tests','quiet','testsF')
 }
}
function topF(g,f,z){
 const t=shellG,x=z.x,w=z.iw,tab=tabsF.includes(f.page),small=z.mobile
 let y=z.top+(small?6:z.fit?10:16)
 if(f.page==='experiment')return experimentTitleF(g,f,z,y)
 if(f.page==='home'&&z.split)return y
 const back=tab?'':f.page==='more'?'Close':'Back'
 if(!tab){
   buttonF(g,x-5,y,88,'f-back',back,'quiet','leftF')
   const art=f.page==='receiver'||f.page==='probe'?'Simulation only':f.page==='records'?'File viewer':['debug','practice'].includes(f.page)?'Board practice':'Project rev '+f.rev
   g.label(x+w,y+27,art,13,t.muted,450,'end')
   return teeF(g,x,y+47,w,pagesF[f.page],small?23:28,590,t.text)-7
 }
 const title=f.page==='home'?f.d.name:({card:'PCB layout',code:'Controller',check:'Tests',circuit:'Circuit',rule:'Rule'})[f.page]
 const right=w-107
 if(small||f.page==='home'){
   const text=wrap(title,right-9,21,true)
   const height=Math.max(44,6+text.length*26)
   g.para(x,y+27,right-4,title,21,26,t.text,10,600)
   g.hit(x,y,right,height,f.page==='home'?'f-page:shelf':'f-page:home',f.page==='home'?title+' · Projects':'Return to my device')
   g.label(x+w,y+17,'Simulation',12,toneF.teal,550,'end')
   g.label(x+w,y+33,'Rev '+f.rev,12,t.muted,470,'end')
   if(f.page==='home')return y+height+1
   y+=height
 }else{
   g.label(x,y+23,title,25,t.text,600)
   y+=35
 }
 return teeF(g,x,y+1,w,(small?f.d.name+'  /  ':'')+({rule:'Choose what triggers a response.',circuit:'Follow a signal from the sensor to the controller.',card:'This draft contains the passive input card only.',code:'Follow the decisions or export the controller for a host test.',check:'Check timing, signal routes and board geometry.'})[f.page],15,420,t.muted,6,20)+9
}
function deskBaseF(g,z,h){
 const t=shellG
 g.rect(0,0,z.w,h,t.paper)
 g.rect(0,0,z.w,z.top,'#ffffff')
 g.line(0,z.top,z.w,z.top,'#cfd7d2')
}
function deskFootF(g,z,f,y,s){
 const t=shellG
 if(!z.wide){
    const n=z.iw/3
    g.line(z.x,y,z.x+z.iw,y,t.border)
    buttonF(g,z.x,y+6,n,'f-page:lab','Bench','quiet','pinF','BenchGuide · Breadboard and AD2')
    buttonF(g,z.x+n,y+6,n,'f-walk:labs','Labs','quiet','labF')
    buttonF(g,z.x+2*n,y+6,n,'reader',s.reader?'Graphics':'Text view','quiet',n>=105?'textE':'')
    return y+61
 }
 const yy=z.fit?y:Math.max(704,y)
 g.line(z.x,yy,z.x+z.iw,yy,t.border)
 g.label(z.x,yy+32,'No hardware connected',13,t.muted,450)
 buttonF(g,z.x+z.iw-246,yy+4,114,'f-page:help','Guide','quiet','helpE')
 buttonF(g,z.x+z.iw-126,yy+4,126,'reader',s.reader?'Graphics':'Text view','quiet','textE')
 return yy+54
}
