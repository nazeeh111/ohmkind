function componentE(l,kind){
 const {v,r,c}=partsE(l.s.w.d),m=storiesE[l.id],at=sampleE(l)
 const titles={
  lamp:['Light sensor','Lamp switch','The sensor gives 1 volt when it is dark and 0 volts in the light.','The lamp turns on at 0.60 V and stays on until the signal falls to 0.40 V. This gap keeps it from chattering.'],
  key:['Push button','Counter','A closed switch gives 1 volt. As the contacts bounce apart, the input jumps back to 0 volts.','Each rise through 0.60 V scores one point. The signal must fall to 0.40 V before another press can count.'],
  heat:['Heat sensor','Fan control','The sensor converts 10 to 50 °C into 0 to 1 volt. A hotter chip makes a bigger signal.','The controller averages three readings. Two high averages start the fan. Cooling takes time, so the temperature can keep rising at first.'],
  tank:['Level sensor','Pump control','The sensor converts 0 to 80 cm of water into 0 to 1 volt. The float rises with the surface.','The controller averages three readings. Two high averages start the pump. Low readings turn it off to leave water in the tank.']
 }[l.id]
 const time=r.value*c.value
 const rNote='The resistor limits current. More resistance makes the capacitor charge and discharge more slowly.'
 const cNote=m.plant?'This capacitor stores charge and smooths changes between readings. The controller also averages its readings.':'A capacitor stores charge. It takes time to fill through the resistor. A short pulse can end before the voltage reaches the switch point.'
 const info={
   V:[v,titles[0],titles[2],'In this simulation, '+v.ref+' stands in for the sensor. Its terminals are placeholders for the input and return.'],
   R:[r,'Resistor',rNote,'This example uses '+partValue(r)+'. Both ends work the same way. The assumed value tolerance is ±1%.'],
   C:[c,'Capacitor',cNote,(c.polar?'The stripe marks the negative end. Match it to the return.':'This capacitor has no polarity mark. Either orientation works.')+' The model assumes ±5%.'],
   gate:[null,titles[1],titles[3],m.plant?'The virtual switch uses a 12-bit input. An independent power stage would be needed in a physical design.':'The virtual switch reads the buffered signal. It adds no lamp or motor current to this circuit.']
 }[kind]
 return {part:info[0],name:info[1],story:info[2],tip:info[3],tau:time,at}
}
function schematicE(g,l,x,y,w){
 const t=inkE,n=w<445,q=sampleE(l),h=n?275:315,yy=y+(n?82:88),by=y+h-52,cy=(yy+by)/2
 const vx=x+w*.13,rx=x+w*.35,cx=x+w*.575,gx=x+w*.846,rr=n?15:20,line='#476367',fg=t.green
 g.rect(x,y,w,h,t.pale,12)
 g.label(x+18,y+27,'Signal path',15,t.ink,600)
 g.label(x+w-18,y+26,timeE(l.id,q.t),14,t.soft,450,'end',true)
 g.path('M'+vx+' '+cy+'V'+yy+'H'+cx+'V'+by+'H'+vx+'Z',line,2.5)
 g.line(cx,yy,gx,yy,line,2.3,'5 5')
 const fy=y+h-33
 g.line(cx,by,cx,fy,line,2.3)
 for(let i=0;i<3;i++)g.line(cx-14+i*5,fy+i*5,cx+14-i*5,fy+i*5,line,2)
 g.label(cx+25,fy+7,'0 V',13,t.soft,500)
 const dx=clip(w*.147,50,108)
 for(const [k,xx,zz,bw,bh] of [['V',vx,cy,dx,100],['R',rx,yy,dx,79],['C',cx,cy,dx,100],['gate',gx,yy+24,dx+20,118]]){
   const z=componentE(l,k),p=z.part,on=l.focus===k,c=on?fg:t.ink,top=zz-bh/2,left=xx-bw/2
   g.rect(left,top,bw,bh,on?t.tint:t.white,10,on?fg:t.edge,on?1.8:1)
   const ref=p?p.ref:'Output',value=p?k==='V'?q.source.toFixed(2)+' V':partValue(p):snapshotE(l,q)[1]
   g.mid(xx,top+15,ref,n?12.5:14,c,600)
   g.mid(xx,top+bh-14,ellipsis(value,bw-5,n?12:14),n?12:14,c,500)
   if(k==='V'){
     g.line(xx,top,xx,top+5,line,2.4);g.line(xx,zz+bh/2-5,xx,zz+bh/2,line,2.4)
     g.circle(xx,zz,rr,t.white,c,2)
     g.line(xx-4,zz-6,xx+4,zz-6,c,1.8);g.line(xx,zz-10,xx,zz-2,c,1.8);g.line(xx-4,zz+7,xx+4,zz+7,c,1.8)
   }else if(k==='R'){
     const half=bw*.38
     g.line(left,zz,left+bw,zz,c,1.9)
     g.rect(xx-half,zz-7,2*half,14,t.white,1,c,2.2)
   }else if(k==='C'){
     g.line(xx,zz-22,xx,zz-5,c,2);g.line(xx,zz+5,xx,zz+22,c,2)
     for(let dy of [-5,5])g.line(xx-rr,zz+dy,xx+rr,zz+dy,c,2.5)
     if(p.polar)g.mid(xx-11,zz-17,'+',14,c,600)
   }else{
     g.icon(storiesE[l.id].icon,xx,zz,q.gate?32:29,q.gate?t.amber:t.soft)
     g.circle(xx,zz+26,3.2,q.gate?'#e59c3b':t.soft)
   }
   g.hit(left,top,bw,bh,'e-focus:'+k,'Explore '+z.name+', '+ref+', '+value,10)
   pressE(g,on)
 }
 g.circle(cx,yy,5,t.green,t.white,1.4)
 g.circle(cx,by,4,line)
 g.mid(cx,yy-18,q.vin.toFixed(2)+' V',n?12:14,fg,550,true)
 return y+h
}
function explorePageE(g,s,f,y){
 const t=inkE,l=currentE(s),m=storiesE[l.id],x=f.x,w=f.split,z=componentE(l,l.focus),p=z.part
 let a=schematicE(g,l,x,y,w)
 a=timelineE(g,s,l,x,a+24,w,w<400)
 a=sceneControlsE(g,s,l,x,a+2,w)
 const u=f.rx,r=f.rw
 let b=f.r?y:a+20
 b=sectionE(g,u,b,r,z.name,p?p.ref:'Virtual')
 if(p){
   g.rect(u,b,r,76,t.pale,10)
   partArt(g,p,u+61,b+40,.92)
   g.label(u+121,b+33,partValue(p),18,t.ink,600)
   g.label(u+121,b+55,l.focus==='V'?'Input model':p.polar?'Striped side is −':'Either way around',14,t.soft)
   b+=103
 }else b+=14
 b=g.para(u,b,r,z.story,15,22,t.ink)+12
 b=g.para(u,b,r,z.tip,14,21,t.soft)+9
 if(p){
   for(const [j,k] of pinsOf(p).entries()){
      const hole=l.s.w.placed[k]||l.s.w.plan.map[k]
      g.line(u,b,u+r,b,t.line)
      g.label(u,b+28,pinRole(p,j),14,t.ink,500)
      g.label(u+r-33,b+28,hole,15,t.green,600,'end',true)
      g.icon('right',u+r-11,b+23,16,t.green)
      g.hit(u,b,r,46,'e-lead:'+k,'Locate '+p.ref+' '+pinRole(p,j)+' at '+hole+' in Build')
      b+=46
   }
 }
 const {r:res,c:cap}=partsE(l.s.w.d)
 b+=9
 buttonE(g,u,b,r,'e-why',l.why?'Hide the math':'Show the math','muted',l.why?'foldE':'chevron')
 pressE(g,l.why)
 b+=54
 if(l.why){
    b=messageE(g,u,b,r,'Time constant','R × C = '+partValue(res)+' × '+partValue(cap)+' ≈ '+si(z.tau,'s')+'. An ideal step gets about 63% of the way there in this time. The trace includes the modeled receiver load.')+11
 }
 buttonE(g,u,b,r,p?'e-lead:'+pinsOf(p)[0]:'e-tab:try',p?'Find '+p.ref+' on the board':'Back to the experiment','main',p?'cube':'play','',51)
 b+=58
 buttonE(g,u,b,r,'e-menu:logic','Thresholds & test details','link','graph')
 b+=44
 dividerE(g,f,y,Math.max(a,b))
 return Math.max(a,b)
}
