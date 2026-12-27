const bgInk={
 paper:'#ffffff',frame:'#eef1f5',field:'#f5f7f9',tint:'#f8fafc',quiet:'#516173',
 ink:'#162637',deep:'#0d2333',rule:'#dce3ea',edge:'#cbd4dd',faint:'#667585',
 accent:'#006e62',accentLight:'#d5efe7',teal:'#088377',green:'#00947c',orange:'#ba590e',
 amber:'#964400',apricot:'#fff2df',gold:'#ffaf5c',indigo:'#555cb9',blue:'#485bb0',
 dark:'#132c3a',line:'#e8edf2',pink:'#a94854'
}
const inkBG=bgInk
Object.assign(glyphs,{
 boardBG:'M3 5h18v14H3ZM6 8h2m3 0h2m3 0h2M6 15h2m3 0h2m3 0h2M6 11.5h12',
 lidBG:'m2 7 10-5 10 5-10 5zM2 11l10 5 10-5M2 16l10 5 10-5',
 resistorBG:'M1 12h4l2-4 3 8 3-8 3 8 2-4h5',
 capacitorBG:'M2 12h7m0-6v12m5-12v12m0-6h8M4 4h4M6 2v4',
 headerBG:'M6 2h12v20H6zM11 7h2v1h-2zM11 16h2v1h-2z',
 tagBG:'M3 4h9l9 9-8 8L3 11ZM8 8h.3',
 focusBG:'M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5M7 12h10M12 7v10',
 redoBG:'M20 11l-5-5m5 5-5 5m5-5H10q-6 0-6 8',
 arrowBG:'M5 12h14m-5-5 5 5-5 5',
 angleBG:'M14 5 7 12l7 7',
 helpBG:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5m0 3h.01',
 ringBG:'M2 11a10 6 0 1 0 9-6m-6-2-3 8 8-2',
 routeBG:'M4 7h9a3 3 0 0 1 0 6h-2a3 3 0 0 0 0 6h9M3 5h3v3H3zM18 17h3v4h-3z',
 bothBG:'M4 6h5v13h6V7h5M4 13h2m5 0h2m5 0h2',
 traceBG:'M2 12h4l3-8 5 16 3-8h5',
 textBG:'M4 8V5h16v3M12 5v14M8 19h8',
 checkBG:'M20 12a8 8 0 1 1-6-8M9 11l3 3 9-10',
 exportBG:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 enterBG:'M20 5v9H4m5 5-5-5 5-5',
 flipBG:'M4 12a8 8 0 0 1 14-5l3 3m-6 0h6V4M20 13a8 8 0 0 1-14 4l-3-3m6 0H3v6',
 sparkBG:'M2 5h12m-5 7h13M2 19h12M20 5h2M2 12h1m17 7h2M14 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M3 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M14 19a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
 targetBG:'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l8-8m-1 4h-3V5',
 chipBG:'M5 5h14v14H5ZM8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M2 8h3m-3 4h3m-3 4h3M19 8h3m-3 4h3m-3 4h3',
 probeBG:'M18 5l1-1q2-2 3 0l-3 3m-2-2-9 9-2 4 4-2 9-9zM4 20l3-3M8 9l7 7',
 navBG:'M3 6h18M3 12h18M3 18h18'
})
function wordmarkF(g,x,y,scale=1,full=true){
 groupE(g,x,y,0,scale)
 g.rect(0,0,36,36,'#0a574f',10)
 g.path('M10 27V9H20A4.45 4.45 0 0 1 20 18H15M20 18H22A4.5 4.5 0 0 1 22 27H16','#ecfff5',2.8)
 g.circle(10,27,2.5,'#ffbd6e');g.circle(15.5,18,2.3,'#ecfff5');g.circle(16,27,2.2,'#ecfff5')
 if(full)g.add('<text x="45" y="25.2" font-size="22" letter-spacing="-.7" font-weight="650" font-family="Helvetica Neue,Helvetica,Arial,sans-serif" fill="#142c39">BenchGuide</text>')
 endE(g)
}
function btnBG(g,x,y,w,h,id,title,icon='',kind='quiet',label=''){
 const t=inkBG
 const [fill,fg,edge]=({
  quiet:['none',t.quiet,'none'],plain:['none',t.ink,'none'],dark:[t.deep,'white','none'],
  active:[t.accentLight,'#065d54','none'],white:['white',t.ink,t.edge],primary:[t.accent,'#ffffff','none'],
  soft:[t.field,t.ink,'none'],warn:[t.apricot,t.amber,'none'],off:['none','#929da9','none'],
  teal:['none',t.accent,'none'],tile:['white',t.ink,'none']
 })[kind]
 const cy=y+h/2,cx=x+w/2
 const titleSpace=w-8-(icon&&title?22:0)
 const sz=widthOf(title,14,true)>titleSpace?12.5:h>=40?14:13.5
 const txt=ellipsis(title,titleSpace,sz,true)
 const span=widthOf(txt,sz,true)
 if(fill!=='none')g.rect(x+.5,y+1.5,w-1,h-3,fill,7,edge)
 if(icon)g.icon(icon,cx-(txt?span/2+4:0),cy,txt?16.5:18,fg)
 if(txt)g.mid(cx+(icon?11:0),cy+.3,txt,sz,fg,kind==='dark'||kind==='primary'?600:550)
 if(kind!=='off'){
    g.hit(x,y,w,h,id,label||title||id,7)
    if(kind==='active')g.buttons.at(-1).pressed=true
 }
 return x+w+6
}
function segmentsBG(g,x,y,w,items,chosen,h=35){
 const t=inkBG
 g.rect(x,y,w,h,'#ecf0f4',8)
 const span=(w-6)/items.length
 for(let [i,[id,label]] of items.entries()){
    const a=x+3+i*span,active=id===chosen
    if(active)g.rect(a,y+3,span,h-6,'#ffffff',6,'#d4dbe3')
    g.mid(a+span/2,y+h/2,ellipsis(label,span-3,13,true),13,active?t.ink:t.quiet,active?600:500)
    g.hit(a,y,span,h,id,label,6)
    g.buttons.at(-1).pressed=active
 }
}
function lineBG(g,x,y,w){g.line(x,y,x+w,y,inkBG.rule,.95)}
function keyValueBG(g,x,y,w,key,value,color=inkBG.ink){
 const tw=Math.min(w*.6,widthOf(value,13.5,true)+6)
 g.label(x,y,ellipsis(key,w-tw-4,13),13,inkBG.quiet)
 g.label(x+w,y,ellipsis(value,tw,13.5,true),13.5,color,550,'end')
}
function headingBG(g,x,y,label){
 g.label(x,y,label,14,inkBG.ink,610)
}
function topBG(g,f,w,side,h=56,hasWorkspace=true){
 const t=inkBG,x=16,cy=h/2,small=w<736,micro=w<482
 const mark=micro?(w<358?.66:.77):.86
 wordmarkF(g,x,cy-mark*18,mark)
 g.hit(7,cy-21,Math.ceil(mark*181)+6,42,hasWorkspace?'bg:home':'f-page:welcome','BenchGuide workspace')
 if(small){
   if(!micro){
      const lw=w-160-185
      g.label(180,cy+5,ellipsis(f.d.name,lw-27,14,true),14,t.ink,600)
      g.hit(176,cy-21,lw,42,'f-page:shelf','Projects and revisions')
   }
   for(const [i,[id,icon,title]] of [['f-page:more','searchK','Find tools'],['f-page:open','folder','Open a file'],['f-page:files','exportBG','Save or export'],['f-page:new','plusF','New project']].entries())
     btnBG(g,w-8-(4-i)*39,cy-20,38,40,id,'',icon,i===3?'dark':'quiet',title)
   return
 }
 const left=side||190
 g.line(left-14,cy-12,left-14,cy+12,t.edge,1)
 const room=w>=1230?270:w>=970?228:170
 const name=ellipsis(f.d.name,room-42,15,true),press=Math.min(room,widthOf(name,15,true)+37)
 g.label(left+4,cy+5.5,name,15,t.ink,600)
 g.icon('chevDownK',left+press-14,cy,15,t.quiet)
 g.hit(left-3,cy-21,press+2,42,'f-page:shelf',f.d.name+' · Switch projects or review revisions.')
 if(w>=1020)g.label(left+press+9,cy+5,'Rev '+f.rev,12.5,t.quiet,500)
 const right=w-14
 const newW=w>=965?86:40,saveW=w>=965?93:40,openW=w>=965?80:40
 const newX=right-newW,saveX=newX-8-saveW,openX=saveX-7-openW
 btnBG(g,newX,cy-19,newW,38,'f-page:new',newW===40?'':'New','plusF','dark','New project from a description or example')
 btnBG(g,saveX,cy-19,saveW,38,'f-page:files',saveW===40?'':'Save','exportBG','white','Save a project or export files')
 btnBG(g,openX,cy-19,openW,38,'f-page:open',openW===40?'':'Open','folder','quiet','Open a circuit, project, measurements or CSV')
 const len=w>=1230?201:w>=970?143:47
 const tx=openX-len-16
 if(len>50){
   g.rect(tx,cy-17,len,34,'#ffffff',7,t.rule)
   g.icon('searchK',tx+18,cy,17,t.quiet)
   g.label(tx+34,cy+5,len>180?'Find a tool':'Tools',13.5,t.quiet,450)
   g.label(tx+len-12,cy+4.6,typeof navigator!=='undefined'&&/Mac|iPhone|iPad/.test(navigator.platform||'')?'⌘ K':'Ctrl K',12,t.quiet,500,'end')
   g.hit(tx,cy-20,len,40,'f-page:more','Find tools · Command or Control K')
 }else btnBG(g,tx,cy-20,len,40,'f-page:more','','searchK','quiet','Find a tool')
 const history=left+press+(w>=1020?86:9)
 if(tx-history>=86){
    btnBG(g,history,cy-19,38,38,f.page==='bench'?'bg:undo':'f-undo','','undoF',f.past.length?'quiet':'off','Undo last model edit')
    if(f.page==='bench')btnBG(g,history+40,cy-19,38,38,'bg:redo','','redoBG',stateBG(f).redo.length?'quiet':'off','Redo last model edit')
 }
}
function toolsNavBG(g,f,z,reader){
 const t=inkBG,{w,x,top,iw}=z,H=top>95?53:43
 g.rect(0,0,w,H,t.frame)
 topBG(g,f,w,196,H)
 g.rect(0,H,w,top-H,t.paper)
 const mobile=w<736
 const backW=mobile?42:136
 btnBG(g,mobile?5:x,H+(top-H-38)/2,backW,38,'bg:home',mobile?'':'Workspace','leftF','teal','Return to workspace')
 const left=(mobile?10:x+14)+backW
 const items=mobile?[['home','Device'],['rule','Rule'],['practice','Build'],['check','Tests'],['lab','Lab']]:
    [['home','Device'],['rule','Rule'],['circuit','Circuit'],['card','Layout'],['practice','Build'],['code','Code'],['check','Tests'],['lab','Bench']]
 const width=Math.min(831,w-left-(w>1060?202:12)),cell=width/items.length
 for(const [i,[id,label]] of items.entries()){
    const a=left+i*cell,on=id===f.page
    g.mid(a+cell/2,H+(top-H)/2,label,cell<60?12.5:14,on?t.accent:t.quiet,on?600:500)
    if(on)g.rect(a+7,top-3,cell-14,3,t.accent,1)
    g.hit(a,H+1,cell,top-H-2,'f-page:'+id,label)
    if(on)g.buttons.at(-1).current=true
 }
 if(w>1060){
    btnBG(g,w-188,H+(top-H-38)/2,89,38,'f-walk:labs','Labs','labF')
    btnBG(g,w-96,H+(top-H-38)/2,77,38,'f-page:help','Help','helpBG')
 }
 lineBG(g,0,top,w)
}
function tabsBarBG(g,f,x,y,w,h){
 const a=stateBG(f),t=inkBG,mobile=w<580,thin=w<746
 const condensed=['Device','Circuit','PCB','Build','Code','Test']
 const widths=thin?[1,.99,.84,.84,.84,.86]:[1.04,1.31,.84,1.39,.91,1.06]
 const room=w>925?w-180:w
 const unit=Math.min(121,(room-12)/widths.reduce((q,n)=>q+n,0))
 let u=x+6
 for(const [i,[id,name,icon]] of tabsBG.entries()){
    const span=unit*widths[i],active=id===a.tab
    const label=thin?condensed[i]:name,fg=active?t.accent:t.quiet
    const z=mobile?12.5:14,show=!mobile&&span>=widthOf(label,z,true)+36
    if(show)g.icon(icon,u+span/2-widthOf(label,z,true)/2-5,y+h/2,17,fg)
    g.mid(u+span/2+(show?11:0),y+h/2,label,z,fg,active?600:500)
    if(active)g.rect(u+8,y+h-3,span-16,3,t.accent,1)
    g.hit(u,y,span,h,'bg:tab:'+id,name+' · Keyboard '+(i+1),3)
    if(active)g.buttons.at(-1).current=true
    u+=span
 }
 lineBG(g,x,y+h,w)
 if(w>925){
    g.circle(x+w-128,y+h/2,3.6,t.teal)
    g.label(x+w-118,y+h/2+4.7,'Simulation',13,t.quiet,500)
    btnBG(g,x+w-47,y+(h-38)/2,38,38,'bg:learn','','helpBG','quiet','Show a short explanation')
 }
}
