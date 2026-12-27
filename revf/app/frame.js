const toneF={ink:'#172f2e',deep:'#113e39',teal:'#006859',muted:'#526866',grey:'#607471',edge:'#cddad5',rule:'#dfe7e3',
 bg:'#f2f5f1',base:'#ffffff',wash:'#f1f6f3',shade:'#e0eee7',mint:'#def3e9',orange:'#ffab61',amber:'#954119',ochre:'#fff0d9',
 blue:'#305f99',lilac:'#ecf0fb',plum:'#6c4e8c',red:'#ae3a27',sand:'#fbf8ef'}
Object.assign(glyphs,{
 deviceF:'M5 18v2m14-2v2M3 7q0-3 3-3h12q3 0 3 3v8q0 3-3 3H6q-3 0-3-3ZM8 9v2m7-2v2m-5 3q2 2 4 0',
 ruleF:'M3 4h5v5H3zM3 15h5v5H3zM16 10h5v5h-5zM8 6.5h4v11H8m4-5h4',
 schematicF:'M2 7h4l1-3 3 6 3-6 2 3h6m-3 0v5m-4 0h8m-8 3h8m-4 0v5H3',
 pcbF:'M3 3h18v18H3zM7 6v6l4 4m-4 0h.1M16 18v-6l-4-4m4 0h.1',
 codeF:'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
 testsF:'M3 6l2 2 3-4m3 2h10M3 13l2 2 3-4m3 2h10M4 20h4m3 0h10',
 labF:'M8 3h8M10 3v7L4 19q-1 2 1 2h14q2 0 1-2l-6-9V3M8 14h8',
 pinF:'M4 5h16v14H4zM7 9h1m3 0h1m3 0h1M7 15h1m3 0h1m3 0h1M4 12h16',
 agentF:'M8 20l-3 1 1-4a8 8 0 1 1 5 3h-3m0-9h.1M12 11h.1M16 11h.1',
 tickF:'M4 12l5 5 11-11',dropF:'M12 2q15 20 0 20Q-2 22 12 2Z',downF:'M6 9l6 6 6-6',
 plusF:'M4 12h16M12 4v16',minusF:'M4 12h16',leftF:'M20 12H4m6-6-6 6 6 6',
 undoF:'M4 11l5-5m-5 5 5 5m-5-5h10q7 0 6 8',infoF:'M12 16v-5m0-4v.5M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20',
 playF:'M6 4l13 8-13 8z',pauseF:'M8 5v14m8-14v14',nextF:'M8 5l7 7-7 7',stopF:'M6 6h12v12H6z',
 sunF:'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
 clockF:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 6v6l4 2',stackF:'M12 3 1 9l11 5 11-5zM2 13l10 5 10-5M2 17l10 5 10-5',
 arrowF:'M4 12h16m-6-6 6 6-6 6',sparkF:'M12 1l2 8 8 3-8 2-2 9-3-9-8-2 8-3z'
})
const navF=[
 ['home','Device','deviceF'],['rule','Rule','ruleF'],['circuit','Circuit','schematicF'],['card','PCB layout','pcbF'],['code','Controller','codeF'],['check','Tests','testsF']
]
function teeF(g,x,y,w,text,sz=16,weight=550,c=toneF.ink,max=4,lh=0){
 return g.para(x,y+sz,w,String(text),sz,lh||Math.ceil(sz*1.39),c,max,weight)
}
function titleBarF(g,x,y,w,name,suffix=''){
 const t=toneF
 if(suffix&&widthOf(name,17,true)+widthOf(suffix,14,true)+22>w){
    y=teeF(g,x,y,w,name,17,600)
    return teeF(g,x,y+2,w,suffix,14,500,t.muted)+8
 }
 g.label(x,y+19,name,17,t.ink,600)
 if(suffix)g.label(x+w,y+18,suffix,14,t.muted,500,'end')
 return y+34
}
function ruleLineF(g,x,y,w,gap=16){g.line(x,y+gap,x+w,y+gap,toneF.rule);return y+gap*2}
function noteF(g,x,y,w,head,words='',type='plain'){
 const t=toneF
 const [back,ink,mark]=type==='ok'?[t.mint,t.teal,'tickF']:type==='bad'?[t.ochre,t.amber,'infoF']:[t.wash,t.deep,'infoF']
 const n=wrap(head,w-61,15,true).length,l=words?wrap(words,w-32,14).length:0
 const h=Math.max(48,25+21*n+(l?6+20*l:0))
 g.rect(x,y,w,h,back,11)
 g.icon(mark,x+24,y+23,18,ink)
 g.para(x+43,y+28,w-57,head,15,21,ink,n+1,600)
 if(words)g.para(x+14,y+32+21*n,w-28,words,14,20,t.ink,l+1)
 return y+h
}
function actionButtonF(g,x,y,w,id,text,kind='main',icon='',hint='',h=50){
 buttonF(g,x,y,w,id,text,kind,icon,hint,h);return y+h
}
function statLineF(g,x,y,w,what,value,c=toneF.ink){
 const n=String(value),ww=widthOf(n,14,true)
 if(ww+widthOf(what,14)+18>w){
    y=teeF(g,x,y,w,what,14,400,toneF.muted)
    return teeF(g,x,y,w,n,14,600,c)+5
 }
 g.label(x,y+21,what,14,toneF.muted)
 g.label(x+w,y+21,n,14,c,600,'end')
 return y+34
}
function listChoiceF(g,x,y,w,id,title,caption='',icon='nextF',chosen=false){
 const t=toneF,left=icon==='nextF'?x+10:x+45,rw=w-(left-x)-34
 const h1=wrap(title,rw-4,15,true).length*21,h2=caption?wrap(caption,rw-4,14).length*20+3:0,h=Math.max(48,22+h1+h2)
 if(chosen)g.rect(x,y+2,w,h-4,t.mint,10)
 if(icon!=='nextF')g.icon(icon,x+20,y+25,20,t.teal)
 const c=chosen?t.teal:t.ink
 g.para(left,y+26,rw,title,15,21,c,8,600)
 if(caption)g.para(left,y+28+h1,rw,caption,14,20,t.muted,10)
 g.icon(chosen?'tickF':'nextF',x+w-16,y+h/2,16,c)
 g.hit(x,y,w,h,id,title+(caption?'. '+caption:''),8)
 if(chosen)g.buttons.at(-1).pressed=true
 return y+h
}
function splitF(g,z,y,left,right){
 const b=left(z.x,y,z.main),c=right(z.rx,z.split?y:b+22,z.side)
 if(z.split)g.line(z.rx-z.gutter/2,y,z.rx-z.gutter/2,Math.max(c,b),toneF.rule)
 return Math.max(b,c)
}
function navPickF(id){return id==='labs'?'f-walk:labs':'f-page:'+id}
function renderF(s,width,sim=false){
 holdViewE(s)
 if(s.e.product.page==='welcome')return welcomeF(s,width,sim)
 s.workWidthF=width
 const z=frameF(width),g=new Canvas(z.w),f=s.e.product,t=toneF
 fitDeskF(s,z)
 s.slidersF=[]
 s.margin=z.x;s.view=f.view;s.scopeRegion=s.valueRegion=s.gridRegion=s.sceneRegion=s.cameraBox=null
 s.cursor=f.at/399;s.count=400;s.cursorText=timeF((f.at+1)*tickF)
 navRailF(g,f,z,s.reader)
 let y=topF(g,f,z)
 if(s.alert||s.note){
   const str=s.alert||s.note,n=wrap(str,z.iw-59,14).length,h=Math.max(48,23+20*n)
   g.rect(z.x,y,z.iw,h,s.alert?t.ochre:t.mint,9)
   g.para(z.x+13,y+26,z.iw-55,str,14,20,s.alert?t.amber:t.teal,n+1)
   buttonF(g,z.x+z.iw-44,y+(h-44)/2,44,'dismiss','','quiet','close','Dismiss message')
   y+=h+14
 }
 const render=({receiver:receiverPageF,experiment:experimentPageF,teach:teachPageF,probe:probePageF,stock:stockPageF,records:recordsPageF,example:casePageF,debug:debugPageF,practice:assemblyF,replay:replayPageF,home:homeF,rule:rulesF,card:cardPageF,circuit:circuitPageF,check:checksF,code:controllerPageF,
    new:newPageF,shelf:shelfF,trial:trialF,open:openPageF,files:savePageF,timeline:patternPageF,insight:insightF,agent:agentPageF,inputs:sensorsF,lab:labPageF,more:pickerF,help:helpF,tune:limitsF,load:loadF})[f.page]
 const bottom=deskFootF(g,z,f,render(g,s,z,y)+15,s)
 const h=Math.ceil(Math.max(z.fit?0:z.wide?768:545,bottom+9)),body=g.body
 g.body='';deskBaseF(g,z,h);g.add(body)
 return {w:z.w,h,svg:g.svg(h,sim),buttons:g.buttons,texts:g.texts,fields:g.fields}
}
