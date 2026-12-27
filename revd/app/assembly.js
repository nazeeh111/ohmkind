function probePoints(w){
 requireBG(w.d.canSim&&!w.conflict,'Use a consistent design with a grounded source and separate output.')
 const src=w.d.parts.find(p=>p.kind==='V'),map=Object.fromEntries(w.plan.keys.map(k=>[k,w.placed[k]||w.plan.map[k]])),used=new Set(Object.values(map))
 return [src.nets[0],w.d.out,'0'].map(net=>{
   const keys=w.d.parts.flatMap(p=>pinsOf(p).filter((k,j)=>p.nets[j]===net))
   const h=keys.flatMap(k=>stripPins(column(map[k]))).find(z=>!used.has(z))
   requireBG(h,'No spare hole for '+net+'. Review a separate pickup.')
   used.add(h);return h
 })
}
function guideSites(s){
 const w=s.w
 if(s.camera?.running||s.page!=='build'||w.surface==='mini'||w.readOnly||w.d.modelOnly||w.d.acPractice)return []
 if(s.probes)return s.probeSites
 const p=activePart(w),k=w.selected
 return [...new Set([w.placed[k]||w.plan.map[k],w.plan.map[k],...pinsOf(p).map(v=>w.placed[v]||w.plan.map[v])])].slice(0,4)
}
function orbitControl(g,s,x,y,w,label='3D assembly',flavor='build'){
 const short=w<490,h=clip(w*.585,short?340:394,532)
 card(g,x,y,w,h,'#eaf0ef')
 const py=short?y+45:y+12
 g.label(x+17,y+33,label,16.5,D.ink,600)
 const start=short?x+12:x+w-277,ww=short?(w-68)/3:71
 ;[['orbit','Orbit'],['top','Top'],...(s.w.surface==='mini'&&flavor==='build'?[]:[['explode','Layers']])].forEach(([k,t],i)=>{
   act(g,start+i*(ww+3),py,ww,33,'view:'+k,t,(s.explode?k==='explode':s.view.tilt>=87?k==='top':k==='orbit')?'normal':'mute')
 })
 act(g,x+w-46,py,34,33,'view:reset','','normal','reset')
 const inner=py+39
 modelView(g,s,x+7,inner,w-14,y+h-inner-49,flavor)
 const bottom=y+h-39
 act(g,x+12,bottom,31,30,'yaw:-15','','normal','back','','Rotate left')
 act(g,x+48,bottom,31,30,'yaw:15','','normal','arrow','','Rotate right')
 const centerText=flavor==='hardware'||s.page==='tour'?'Drag to orbit':w<414?'Drag to orbit':s.explode?'Guide and '+(s.layer==='cold'?'cold selector':'receiver'):'Drag to rotate   ·   Select a socket'
 g.mid(x+w/2,bottom+16,ellipsis(centerText,w-166,12.5),12.5,D.quiet)
 act(g,x+w-80,bottom,31,30,'zoom:0.85','','normal','minus','','Zoom out')
 act(g,x+w-44,bottom,31,30,'zoom:1.18','','normal','plus','','Zoom in')
 return h
}
function precision(g,s,x,y,w,read=false){
 const work=s.w,selected=work.selected,tip=work.placed[selected]||work.plan.map[selected],mini=w<550,span=mini?6:12
 const items=Object.fromEntries(Object.entries(work.placed).map(([k,h])=>[h,k]))
 const base=mini?s.bank??(column(tip)>6?7:1):1
 const dy=mini?39:38,dx=(w-68)/span,xx=x+39,yy=y+82,h=dy*5+121
 card(g,x,y,w,h)
 g.label(x+17,y+33,mini||read?'Socket map':'Choose any free hole',16,D.ink,600)
 if(mini)segments(g,x+w-147,y+12,135,[['1','1–6'],['7','7–12']],String(base),'bank',false,31)
 else g.label(x+w-18,y+33,'A–E share a strip',13,D.quiet,500,'end')
 const lit=s.probes?s.probeSites:pinsOf(activePart(work)).map(k=>work.placed[k]||work.plan.map[k])
 for(let a=0;a<span;a++){
   const i=base+a,u=xx+dx*(a+.5),focus=column(tip)===i
   g.mid(u,yy-18,i,13,focus?D.accent:D.quiet,550,true)
   g.rect(u-dx*.425,yy+1,dx*.85,dy*5-2,focus?D.mint:'#f2f5f4',9,focus?'#79ada6':D.light)
   g.line(u,yy+11,u,yy+dy*5-12,focus?'#7ebcb2':'#c6cfcc',1.8)
   for(let j=0;j<5;j++){
      const z=rows[j]+i,v=yy+(j+.5)*dy,occupied=items[z],on=lit.includes(z)
      const fault=work.report?.graph?.status[occupied]?.state==='poor'||work.conflict?.site===z
      const uncertain=s.camera?.state?.occupied?.[z]&&!occupied
      const col=fault?D.red:uncertain?D.orange:s.probes&&on?D.navy:on?D.accent:'#42616b'
      if(a===0)g.mid(x+22,v,rows[j],13,D.quiet,600,true)
      g.circle(u,v,10.4,'#ffffff','#c1cdca',1)
      g.circle(u,v,occupied||uncertain?7.5:5.2,occupied||uncertain?col:'#273e44',occupied?'none':'#af936c',1)
      if(occupied)g.circle(u,v,2.5,'#eff9f3')
      if(on||fault||uncertain)g.circle(u,v,13.2,'none',col,2.1)
      if(z===tip&&!s.probes)g.circle(u+10,v-10,4.3,D.orange,'white',1.3)
      if(!read)g.hit(xx+dx*a+.5,yy+j*dy+.5,dx-1,dy-1,'hole:'+z,z+(occupied?' · '+occupied:' · empty'))
   }
 }
 const preview=s.probes?'Input '+s.probeSites[0]+'    Output '+s.probeSites[1]+'    Return '+s.probeSites[2]:selected+'   →   '+tip+(items[tip]?'   ·   Placed':'   ·   Target')
 g.mid(x+w/2,y+h-19,ellipsis(preview,w-20,13,true),13,s.probes?D.navy:D.accent,550)
 return h
}
function ordinaryGuide(g,s,x,y,w){
 const q=s.w,p=activePart(q),k=q.selected,ks=pinsOf(p),h=q.plan.map[k],actual=q.placed[k],num=Object.keys(q.placed).length,total=q.plan.keys.length
 const a=x+19,iw=w-38,done=total===num,con=q.conflict,id=con?.key||k
 const hint=q.readOnly?'This is a record. Make a practice copy to change anything.':s.probes?'The highlighted sockets are candidate probe positions. Keep the real instrument and supply disconnected.':con?'A different strip would change this circuit. Check '+id+' at '+con.site+'. The planned hole is '+q.plan.map[id]+'.':done?'The practice layout is complete. Check continuity, lead quality and signal response.':actual?'The selected end is at '+actual+'. Remove it to try another location, or choose an unplaced end.':'Select '+h+' on the map, or any free hole that keeps these connections. The guide will adjust.'
 const note=partExplain(p,s.technical),n=wrap(hint,iw-4,14).length+wrap(note,iw-4,14).length
 const height=365+(ks.length-2)*43+Math.max(5,n)*20
 card(g,x,y,w,height)
 g.label(a,y+33,'Assembly guide',16,D.ink,600)
 g.label(x+w-19,y+33,num+' of '+total,13,D.quiet,550,'end',true)
 g.rect(a,y+50,iw,5,D.light,3);g.rect(a,y+50,iw*num/total,5,D.accent,3)
 const title=con?'Check the strip':done?'Check the build':(actual?'Inspect ':'Place ')+p.ref
 g.label(a,y+91,ellipsis(title,iw-70,22,true),22,con?D.red:D.ink,600)
 partArt(g,p,x+w-49,y+87,.6)
 g.label(a,y+119,NAMES[p.kind]+'  ·  '+partValue(p),14,D.quiet,500)
 ks.forEach((key,i)=>{
    const yy=y+137+i*43,selected=k===key,hole=q.placed[key]||q.plan.map[key]
    g.rect(a,yy,iw,37,selected?D.mint:'#f0f3f2',8)
    if(q.placed[key])g.icon('check',a+16,yy+18,16,D.accent)
    else g.circle(a+16,yy+18,4,selected?D.orange:'#9faead')
    g.label(a+31,yy+23,pinRole(p,i),14,D.ink,selected?550:450)
    if(iw>260)g.label(a+iw-65,yy+23,ellipsis(printableNet(p.nets[i]),62,12),12,D.quiet,400,'end')
    g.label(a+iw-10,yy+23,hole,14,D.accent,600,'end',true)
    g.hit(a,yy,iw,37,'pin:'+key,'Select '+key+' · '+hole)
 })
 let yy=g.para(a,y+151+ks.length*43,iw,hint,14,20,D.ink)
 divider(g,a,yy,iw)
 g.para(a,yy+22,iw,note,14,20,D.quiet)
 let b=y+height-108
 let primary=q.readOnly?['copy','Practice copy']:s.probes?['probes','Hide probe positions']:con?['correct','Move to '+q.plan.map[id]]:done?['inspect','Check this build']:actual?['resume','Next lead']:['place','Place lead in '+h]
 act(g,a,b,iw,43,primary[0],primary[1],'primary','','arrow')
 const cw=(iw-8)/2
 act(g,a,b+54,cw,37,actual?'remove':'undo',actual?'Remove':'Undo',!q.readOnly&&(actual||q.undo.length)?'normal':'off','undo')
 act(g,a+cw+9,b+54,cw,37,'probes',s.probes?'Hide probes':'Probe points','normal','probe')
 return height
}
function partsList(g,s,x,y,w,extra=false){
 const arr=s.w.plan.pieces,h=63+arr.length*47
 card(g,x,y,w,h)
 g.label(x+18,y+33,extra?'Parts & leads':'Design parts',16,D.ink,600)
 g.label(x+w-18,y+33,extra?'Design':s.w.report?'Seen':'Sockets',12,D.quiet,450,'end')
 for(let [i,p] of arr.entries()){
   const yy=y+47+i*47,active=activePart(s.w)===p
   if(active)g.rect(x+8,yy,w-16,43,D.mint,8)
   partArt(g,p,x+39,yy+21,.43)
   const hs=pinsOf(p).map(k=>s.w.placed[k]||(s.w.report?'?':s.w.plan.map[k])).join(' ')
   g.label(x+73,yy+26,ellipsis(p.ref,w<355?55:72,14,true),14,active?D.accent:D.ink,600)
   if(w>365&&!extra)g.label(x+147,yy+26,ellipsis(partValue(p),w-255,13),13,D.quiet)
   g.label(x+w-19,yy+25,extra?partValue(p):hs,12,D.ink,500,'end',true)
   g.hit(x+8,yy,w-16,43,'part:'+p.ref,'Select '+p.ref+' '+partValue(p)+' '+hs)
 }
 return h
}
function buildPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<936,sw=n?w:clip(.31*w,351,409),wide=n?w:w-sw-16,right=n?m:m+wide+16
 const mini=s.w.surface==='mini'
 const text=mini?'Manual practice. Use strips 1–12 in the top bank. Gray holes are spare. Simulated tests keep the D load.':'60 illuminated sockets on a 76 × 58 mm guide. Select a hole to place a practice lead.'
 const ww=wide<710?wide:257
 segments(g,m,y,ww,[['guide','Rev D guide'],['mini','Mini board']],mini?'mini':'guide','surface',false,39)
 const hint=ww===wide?g.para(m+3,y+60,wide-6,text,13,18,D.quiet)+7:g.para(m+ww+17,y+14,wide-ww-20,text,13,18,D.quiet)+1
 let l=Math.max(y+49,hint)
 l+=orbitControl(g,s,m,l,wide,mini?'170-point mini board':'3D assembly')
 const tg=n?l+14:y
 let r=tg+ordinaryGuide(g,s,right,tg,sw)
 if(n)l=r
 l+=14;l+=precision(g,s,m,l,wide)
 r=(n?l:r)+14
 const cw=(sw-8)/2
 const fit=fitD(s.w)
 if(fit.length){
   r=g.para(right+4,r+15,sw-8,'Check physical fit. '+fit.slice(0,2).join(', ')+'. Check body length and lead spacing on the actual parts.',13,18,D.amber)+8
 }
 act(g,right,r,cw,40,'layout',s.w.variant?'Spread out':'Compact',s.w.readOnly?'off':'normal','board')
 act(g,right+cw+8,r,cw,40,'assemble',s.w.readOnly?'Record':'Fill practice',s.w.readOnly||s.live?'off':'mint','play')
 r+=53
 r+=partsList(g,s,right,r,sw)
 r+=12
 act(g,right,r,cw,40,'go:camera','Camera','normal','camera')
 act(g,right+cw+8,r,cw,40,'go:hardware','Hardware','normal','usb')
 if(!n){
   act(g,m,l+14,wide/2-5,41,'go:tour','Watch insertion replay','normal','play')
   act(g,m+wide/2+5,l+14,wide/2-5,41,'go:learn','Read the board','normal','book')
   l+=55
 }else{
   act(g,m,r+50,w,39,'go:tour','Watch insertion replay','mint','play')
   r+=48
 }
 return Math.max(l,r+42)
}
function partsPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<740,wide=n?w:Math.min(550,w*.48),x=n?m:m+wide+16,side=n?w:w-wide-16
 const t=sectionTitle(g,s,m,y,w,'Parts & connections','Pick any part to see its value, pins and planned sockets. Export a parts list or the design netlist.',true)
 let a=t+partsList(g,s,m,t,wide,true)
 const p=activePart(s.w),b=n?a+14:t
 card(g,x,b,side,325)
 g.label(x+18,b+34,p.ref+'   ·   '+NAMES[p.kind],17,D.ink,600)
 pinsOf(p).forEach((k,i)=>rowD(g,x+18,b+69+32*i,side-36,pinRole(p,i)+'   '+printableNet(p.nets[i]),s.w.placed[k]||s.w.plan.map[k]))
 g.para(x+18,b+206,side-36,partExplain(p,s.technical),14,21,D.quiet,3)
 act(g,x+18,b+264,side-36,42,'go:studio','Edit in Studio','primary','','arrow')
 const c=(side-8)/2
 act(g,x,b+338,c,40,'file:parts','Parts CSV','normal','save')
 act(g,x+c+8,b+338,c,40,'file:netlist','SPICE','normal','save')
 act(g,x,b+390,side,40,'go:markings','Read a part marking','mint','layers','arrow')
 return Math.max(a,b+430)
}
