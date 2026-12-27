const D={ink:'#172f36',paper:'#ffffff',page:'#f3f5f4',quiet:'#566d73',stroke:'#d8e0df',light:'#e9efee',
 accent:'#006b62',link:'#086665',mint:'#e1f4ef',orange:'#c45a2d',amber:'#9f421e',tangerine:'#f08757',sand:'#fff1e5',
 dark:'#122935',scope:'#142f3b',grid:'#365361',white:'#f8ffff',aqua:'#53e1c3',gold:'#ffc184',red:'#ab3c2b',
 navy:'#3d5c88',blue:'#35669b',frost:'#eaf0fa'}
Object.assign(glyphs,{
 studio:'M3 12h3m0-7h12v14H6zM18 12h3M11 5V2M11 22v-3M9 12h1l1.2-3 2 6 1.3-3H16',
 cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
 code:'m7.5 6-6 6 6 6m9-12 6 6-6 6m-3-15-3 18',
 folder:'M3 6h7l3 3h8v11H3zM3 11h18',
 new:'M4 12h16M12 4v16',branch:'M5 6h6v12h8M5 6V4h2v4H5zM17 16h4v4h-4zM11 12h8M19 10h2v4h-2z',
 checkD:'M9 12l2 2 4-5M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
 layers:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
 switch:'M3 8h17l-4-4m4 12H3l4 4',camera:'M4 7h4l2-3h4l2 3h5v13H3V7zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 graph:'M3 3v18h18M5 6h5c6 0 4 11 11 11',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 expand:'M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6',
 reset:'M4 4v6h6M4 10a8 8 0 1 1 0 5',
 sliders:'M4 6h4m4 0h8M8 4v4m-4 4h12m0-2v4m4-2h-1M4 18h6m3 0h7m-8-2v4',
 pin:'M8 3h8l-1 7 3 5H6l3-5zM12 15v6',
 arrowup:'M5 19 19 5M8 5h11v11',
 pause:'M8 5v14m8-14v14',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2M4 20l2-2M20 4l-2 2m2 14-2-2',
 chip:'M5 5h14v14H5zM8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M2 8h3m-3 4h3m-3 4h3M19 8h3m-3 4h3m-3 4h3'
})
const actionTitles={close:'Close',plus:'Increase',minus:'Decrease',reset:'Reset',undo:'Undo',expand:'Expand view',back:'Back',right:'Next',save:'Download',usb:'Hardware',new:'New',tune:'Tune'}
function pill(g,x,y,text,fg=D.accent,bg=D.mint,icon=''){
 const w=Math.ceil(widthOf(text,12,true))+20+(icon?20:0)
 g.rect(x,y,w,25,bg,6)
 if(icon)g.icon(icon,x+14,y+12.5,14,fg)
 g.label(x+(icon?30:10),y+17,text,12,fg,550)
 return w
}
function card(g,x,y,w,h,bg=D.paper,border=D.stroke,r=14){
 g.rect(x,y+1.7,w,h,'#e8edeb',r)
 g.rect(x,y,w,h,bg,r,border,.95)
}
function act(g,x,y,w,h,id,text,kind='normal',icon='',end='',hint=''){
 const theme={normal:[D.paper,D.ink,'#cbd6d4'],primary:[D.accent,'white',D.accent],link:['none',D.accent,'none'],
  mute:['none',D.quiet,'none'],tile:[D.light,D.ink,'none'],off:['#eef1f0','#566966','none'],mint:[D.mint,D.link,'none'],
  dark:['#254452','#edfafa','#45616d'],tab:['#f0f4f3',D.accent,'none'],hot:[D.sand,D.amber,'none'],aqua:[D.aqua,D.dark,'none']}[kind]
 const [bg,fg,edge]=theme
 g.rect(x,y,w,h,bg,8,edge)
 let fs=h>=42?15:13.5
 const max=w-14-(icon?21:0)-(end?20:0)
 if(widthOf(text,fs,true)>max)fs=13
 const msg=text?ellipsis(text,max,fs,true):'',tw=widthOf(msg,fs,true)
 const u=x+w/2,cy=y+h/2
 if(text){
    g.mid(u+(icon?11:0)-(end?11:0),cy,msg,fs,fg,550)
    if(icon)g.icon(icon,u-tw/2-5-(end?10:0),cy,16,fg)
    if(end)g.icon(end,u+tw/2+5+(icon?11:0),cy,16,fg)
 }else if(icon)g.icon(icon,u,cy,h<=35?17:19,fg)
 if(kind!=='off')g.hit(x,y,w,h,id,hint||text||actionTitles[icon]||id)
}
function segments(g,x,y,w,entries,active,key,dark=false,h=34){
 g.rect(x,y,w,h,dark?'#0e222d':'#eaf0ef',8)
 const cw=(w-6)/entries.length
 entries.forEach(([v,t],i)=>{
    const left=x+3+cw*i,on=v===active
    if(on)g.rect(left,y+3,cw,h-6,dark?'#375560':'#ffffff',6,dark?'none':'#d2dcdb',.7)
    g.mid(left+cw/2,y+h/2,ellipsis(t,cw-5,12.7,true),12.7,dark?(on?'#fff':'#b7cdd2'):on?D.ink:D.quiet,on?600:450)
    g.hit(left,y+2,cw,h-4,key+':'+v,t)
    g.buttons.at(-1).pressed=on
 })
}
function sectionTitle(g,s,x,y,w,title,subtitle,back=false){
 if(back){
   act(g,x,y+3,36,36,'back','','normal','back')
 }
 const xx=x+(back?48:0)
 g.label(xx,y+31,ellipsis(title,w-(back?52:0),24,true),24,D.ink,600)
 return g.para(x,y+59,w,subtitle,14,20,D.quiet,4)+13
}
function rowD(g,x,y,w,left,right,ink=D.ink,z=14){
 g.label(x,y,ellipsis(left,w*.62,z),z,D.quiet,450)
 g.label(x+w,y,ellipsis(right,w*.44,z,true),z,ink,550,'end')
}
function dots(g,x,y,w,h,spacing=20){
 const id='dots'+(++g.seq)
 g.add('<defs><pattern id="'+id+'" x="'+x+'" y="'+y+'" width="'+spacing+'" height="'+spacing+'" patternUnits="userSpaceOnUse"><circle cx="1.4" cy="1.4" r=".9" fill="#cedcdb"/></pattern></defs>')
 g.rect(x,y,w,h,'url(#'+id+')',10)
}
function fieldD(g,x,y,w,h,k,label,value,kind='text'){
 g.field(x,y,w,h,k,label,value??'',kind)
}
function divider(g,x,y,w){g.line(x,y,x+w,y,D.stroke,1)}
const SEG=[['step','Step'],['pulse','Pulse'],['sine','Sine'],['db','Gain'],['phase','Phase']]
function labTitle(g,s){
 const W=g.w,m=s.margin,n=W<970,mini=W<530
 const h=n?111:66
 g.rect(0,0,W,h,D.paper)
 logo(g,m,16)
 g.label(m+44,40,'BenchGuide',W<354?15:mini?18:21,D.ink,600)
 let nav=[['studio','Studio','studio'],['build','3D board','cube'],['test','Test','scope'],['program','Controller','code'],['systems','Systems','branch'],['learn','Learn','book']]
 const current=({notebook:'studio',logic:'program',probes:'studio',spec:'studio',edit:'studio',optimize:'studio',sweep:'test',recordings:'test',station:'test',evidence:'test',diagnosis:'test',tour:'build',camera:'build',cases:'test',challenge:'learn'})[s.page]||s.page
 let left=n?m:m+188
 const avail=n?W-2*m:Math.min(773,W-left-304-m)
 const spans=n?[.171,.183,.13,.168,.191,.157]:[.158,.177,.13,.206,.188,.141]
 for(let i=0;i<nav.length;i++){
    const [id,title,ico]=nav[i],w=avail*spans[i],cy=n?86:33,on=current===id
    const fs=W<348?11:mini?12:14,txt=mini?({build:'Board',program:'Code',systems:'Loops'})[id]||title:title
    const show=(!mini&&w>widthOf(txt,fs,true)+30)
    const u=left+w/2,c=on?D.accent:D.quiet
    if(on)g.line(left+6,h-1.5,left+w-6,h-1.5,D.accent,3)
    if(show)g.icon(ico,u-widthOf(txt,fs,true)/2-4,cy,17,c)
    g.mid(u+(show?11:0),cy,txt,fs,c,on?600:450)
    g.hit(left,cy-23,w,46,'go:'+id,title)
    left+=w
 }
 const right=W-m
 if(mini){
    act(g,right-160,15,36,36,'go:commands','','link','grid','','Find tools')
    act(g,right-120,15,36,36,'go:hardware','','link','usb')
    act(g,right-78,15,36,36,'go:import','','normal','upload','','Import')
    act(g,right-36,15,36,36,'save','','normal','save','','Save project')
 }else{
    act(g,right-290,15,40,36,'go:commands','','normal','grid','','Find tools · Ctrl K or ⌘K')
    act(g,right-243,15,43,36,'go:hardware','','link','usb','','Hardware and costs')
    act(g,right-194,15,95,36,'go:import','Import','normal','upload')
    act(g,right-91,15,91,36,'save','Save','normal','save')
 }
 divider(g,0,h,W)
 return h
}
function projectTitle(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<760,mini=w<440
 const guide=s.page==='studio'&&!s.tutorial&&!s.live&&(n||w>940)
 const name=s.w.d.name,txt=ellipsis(name,(n?w-40:w-585)-(guide?112:0),24,true),tw=widthOf(txt,24,true)
 g.label(m,y+35,txt,24,D.ink,600)
 g.icon('chevron',m+tw+16,y+26,18,D.quiet)
 g.hit(m,y+7,tw+35,38,'go:projects','Choose or create a project')
 if(guide)act(g,m+tw+43,y+9,105,33,'first-start',s.finishedLab?'Replay lab':'First lab','mint','book','','Start a guided filter project')
 const status=s.w.readOnly?'Saved observations':s.w.d.acPractice?'AC practice':s.live?'Guide linked':'Simulation'
 g.circle(m+4,y+56,3.4,s.live?D.orange:D.accent)
 const sub=status+'    /    '+s.w.d.parts.length+' parts    /    '+s.w.d.nets.length+' nets'
 g.label(m+16,y+60,ellipsis(sub,n?w-20:w-565,13),13,D.quiet)
 let right=n?m:m+w-536,ty=y+(n?76:19)
 const aw=n?(w-16)/3:128
 ;[['go:projects','Projects','folder'],['go:editor','Edit circuit','edit'],['go:lab',mini?'Explore':'Experiment','scope'],...(n?[]:[['go:spec','Checks','checkD']])].forEach(([id,label,icon],i)=>{
   act(g,right+i*(aw+7),ty,aw,39,id,label,i===2?'primary':'normal',mini?'':icon)
 })
 return y+(n?128:83)
}
function drawNotice(g,s,y,text,warning){
 if(!text)return y
 const m=s.margin,w=g.w-2*m
 const n=wrap(text,w-88,14).length,h=24+Math.min(n,5)*20
 g.rect(m,y,w,h,warning?D.sand:D.mint,10)
 g.icon(warning?'warning':'checkD',m+20,y+21,17,warning?D.amber:D.accent)
 g.para(m+38,y+26,w-80,text,14,20,warning?D.amber:D.accent,5)
 act(g,m+w-37,y+6,32,32,'dismiss','','mute','close')
 return y+h+12
}
