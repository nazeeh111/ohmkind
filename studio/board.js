// Analytic orthographic projection. Positions, terminal pitch and copper come
// from the same grid as the CAD export. Bodies and silkscreen are illustrations.
const metalsBG={
 mask:['#218477','#0a695e','#0c655c','#074b4b'],
 edge:['#166159','#104039','#122f32'],pin:['#815324','#ffec9d','#efbe54','#ae6929'],
 can:['#07152d','#223854','#526887','#223956','#071934','#061632'],
 film:['#0a416b','#3992ba','#9ce0f1','#72c5e1','#3888af','#143b61'],
 gloss:['#466682','#dae8ee','#ffffff','#637784','#b8c5ce','#374c5c'],
 base:['#222c36','#384856','#0a141f'],aluminium:['#7b93a2','#e3eef1','#abbfc9','#f4f9fc'],
 ceramic:['#713312','#c97821','#fec264','#e5902e','#ac5120','#7a3318']
}
function materialsBG(g){
 const names={}
 const grads=Object.entries(metalsBG).map(([key,colors])=>{
    const id='bgmetal'+(++g.seq)
    names[key]='url(#'+id+')'
    const axes=key==='film'?'x1="0" y1="0" x2="0" y2="1"':key==='mask'||key==='aluminium'?'x1=".1" y1="0" x2=".85" y2="1"':''
    return '<linearGradient id="'+id+'" '+axes+'>'+colors.map((col,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+col+'"/>').join('')+'</linearGradient>'
 }).join('')
 g.add('<defs>'+grads+'</defs>')
 return names
}
function shadeBG(g,opacity,fn){
 g.add('<g opacity="'+opacity+'">');fn();g.add('</g>')
}
function ovalBG(g,x,y,a,b,color,edge='none',line=1){
 g.add('<ellipse cx="'+x+'" cy="'+y+'" rx="'+Math.abs(a)+'" ry="'+Math.abs(b)+'" fill="'+color+'" stroke="'+edge+'" stroke-width="'+line+'"/>')
}
function silkBG(g,x,y,t,z=1.65,c='#e4fff3',a='middle'){
 g.add('<text x="'+x+'" y="'+y+'" fill="'+c+'" font-size="'+z+'" font-family="Menlo,Consolas,monospace" font-weight="600" text-anchor="'+a+'">'+esc(String(t))+'</text>')
}
function polygonBG(g,ps,c,edge='none',width=.05){
 g.path('M'+ps.map(v=>v.map(a=>+a.toFixed(3)).join(' ')).join('L')+'Z',edge,width,c)
}
function bandsBG(r){
 // Three significant figures and a 1% band. Unrepresentable values are unbanded.
 const scale=Math.floor(Math.log10(r))-2,v=r/10**scale
 if(Math.abs(v-Math.round(v))>1e-7)return []
 return [...String(Math.round(v)),scale,1].map(n=>['#152331','#743b17','#cf3223','#f5861d','#ffdf24','#10734b','#2446aa','#683c94','#586269','#f3f7f5'][n])
}
function resistorBG(g,x,y,angle,span,thick,r,mat){
 g.add('<g transform="translate('+x+' '+y+') rotate('+angle+') scale('+span/16+' '+thick/4+')">')
 const tube='M-5.6 0Q-5.5-2.2-4.45-2.2H-3.5L-2.7-1.87H2.7L3.5-2.2H4.45Q5.5-2.2 5.6 0Q5.5 2.2 4.45 2.2H3.5L2.7 1.87H-2.7L-3.5 2.2H-4.45Q-5.5 2.2-5.6 0Z'
 g.path(tube,'#194668',.12,mat.film)
 for(let [i,c] of bandsBG(r).entries()){
    const q=[-3.9,-2.1,-.6,1,3.75][i],h=i===0||i===4?2.16:1.87
    g.rect(q-.36,-h,.72,2*h,c,.12)
 }
 shadeBG(g,.36,()=>g.line(-4.9,-.96,4.9,-.96,'#effdff',.31))
 shadeBG(g,.34,()=>g.line(-4.6,1.45,4.6,1.45,'#102438',.38))
 endE(g)
}
function cameraBG(b,v,box,f,mode){
 const flat=['copper','back','front'].includes(mode)
 const radians=Math.PI/180,angle=flat?0:v.yaw*radians,elev=flat?Math.PI/2:v.tilt*radians
 const cos=Math.cos(angle),sin=Math.sin(angle),v0=Math.sin(elev),v1=Math.cos(elev)
 const depth=(x,y)=>sin*x+cos*y
 const raw=(x,y,z=0)=>[cos*x-sin*y,depth(x,y)*v0-z*v1]
 const surface=mode==='case',explode=mode==='exploded'?7:0
 const lid=surface?caseBG(f):null
 const ax=surface?lid.outerW/pitchF:b.w,ay=surface?lid.outerH/pitchF:b.h
 const dx=(ax-b.w)/2,dy=(ay-b.h)/2
 const bounds=(x,y,w,h,z)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(([u,t])=>raw(u,t,z))
 const hull=[...bounds(-dx,-dy,ax,ay,flat?0:surface?-10:-1.6/pitchF),...bounds(-dx,-dy,ax,ay,0)]
 if(!flat)for(let p of b.parts)hull.push(...bounds(p.mx-p.w/2,p.my-p.h/2,p.w,p.h,heightBG(p,f)+explode))
 if(surface)hull.push(...bounds(-dx,-dy,ax,ay,22))
 const positions=hull.map(q=>q[0]),depths=hull.map(q=>q[1])
 const minX=Math.min(...positions),minY=Math.min(...depths),maxX=Math.max(...positions),maxY=Math.max(...depths)
 const k=Math.max(.01,Math.min(box.w/(maxX-minX),box.h/(maxY-minY))*v.zoom)
 const cx=box.x+box.w/2-k*(minX+maxX)/2,cy=box.y+box.h/2-k*(minY+maxY)/2
 const project=(x,y,z=0)=>{const [u,t]=raw(x,y,z);return [cx+k*u,cy+k*t]}
 const plane=(g,z=0)=>g.add('<g transform="matrix('+[cos*k,sin*v0*k,-sin*k,cos*v0*k,cx,cy-z*k*v1].join(' ')+')">')
 return {k,depth,project,plane,flat,v0,v1,explode,dx,dy}
}
function prismBG(g,m,x,y,w,d,z,h,style,bevel=.12){
 const corners=[[x,y],[x+w,y],[x+w,y+d],[x,y+d]]
 const foot=corners.map(p=>m.project(...p,z)),top=corners.map(p=>m.project(...p,z+h))
 for(let i=0;i<4;i++){
    const j=(i+1)%4
    if(top[j][0]<top[i][0])polygonBG(g,[foot[i],foot[j],top[j],top[i]],style[1+i%2],style[3]||'none',bevel*m.k)
 }
 polygonBG(g,top,style[0],style[3]||'none',bevel*m.k)
}
function headerBG(g,p,m,mat,z){
 const pins=[...p.pads].sort((a,b)=>m.depth(a.x,a.y)-m.depth(b.x,b.y))
 const {k,project}=m
 for(const q of pins){
    const [x,y]=project(q.x,q.y,z),[u,v]=project(q.x,q.y)
    g.line(u,v,x,y,mat.pin,.88*k)
    prismBG(g,m,q.x-1.91,q.y-1.91,3.82,3.82,z,3.8,['#354350','#17202a','#0b1621','#13232e'],.085)
    m.plane(g,z+3.82)
    g.rect(q.x-1.73,q.y-1.73,3.46,3.46,'#33414f',.43,'#54616e',.07)
    g.rect(q.x-.85,q.y-.85,1.7,1.7,'#0a161f',.28,'#4c5a6a',.1)
    endE(g)
 }
 for(const q of pins){
    const box=(r,start,h)=>prismBG(g,m,q.x-r,q.y-r,2*r,2*r,z+start,h,['#ffe9a1','#e8ae40','#a36e26','#92661e'],.043)
    box(.54,3.82,8.95);box(.42,12.77,.36);box(.29,13.13,.19)
    const [u,v]=project(q.x,q.y,z+13.32),[,yy]=project(q.x,q.y,z+4.15)
    g.line(u-.19*k,v+.45*k,u-.19*k,yy,'#ffe49a',.16*k)
 }
}
function capacitorBG(g,p,l,m,mat,z){
 const {k,project,v0}=m
 const h=l.polar?15:10,r=3.79*k
 const [cx,y]=project(p.mx,p.my,z+.7),[,top]=project(p.mx,p.my,z+h)
 for(const q of p.pads){
    const [u,v]=project(q.x,q.y),[x1,y1]=project(q.x,q.y,z+2)
    g.line(u,v,x1,y1,'#617e85',.8*k);g.line(u-.12*k,v,x1-.12*k,y1,'#d6e2eb',.34*k)
 }
 const body=l.polar?mat.can:mat.ceramic
 ovalBG(g,cx,y,r,r*v0,'#102535','#13202b',.08*k)
 g.rect(cx-r,top,2*r,y-top,body)
 ovalBG(g,cx,y-.38*k,r,.97*r*v0,body)
 if(l.polar){
    const [gx]=project(p.mx,p.my+3,z),sign=gx>cx?1:-1,dx=Math.min(.68,Math.abs(gx-cx)/r)
    const cx1=cx+sign*r*dx,sw=r*.40
    const [px,py]=project(p.mx,p.my+2,z+h-2)
    if(m.depth(p.mx,p.my+2)>=m.depth(p.mx,p.my)&&y-top>2.3*k){
       const off=r*v0*Math.sqrt(Math.max(0,1-dx*dx))
       g.rect(cx1-sw/2,top+off-.18*k,sw,y-top-.14*k,'#acc6d8',.13*k)
       for(let j=top+off+1.65*k;j<y+off-.53*k;j+=3.15*k)g.line(cx1-.44*k,j,cx1+.44*k,j,'#132c42',.33*k)
    }
    if(y-top>5*k){
       const align=dx<.27?cx-sign*r*.53:cx-sign*r*.23
       silkBG(g,align,top+r*v0+(y-top)*.53,Number((l.c/1000).toPrecision(3))+'µ',Math.min(1*k,Math.max(.46*k,r*.97/String(l.c/1000).length)),'#edf9ff')
    }
 }
 ovalBG(g,cx,top,r,r*v0,body,l.polar?'#0d223c':'#985811',.12*k)
 if(l.polar){
    ovalBG(g,cx,top,r*.89,r*v0*.89,'#8399ac','#425875',.16*k)
    ovalBG(g,cx,top,r*.78,r*v0*.78,mat.aluminium,'#edf7fa',.14*k)
    m.plane(g,z+h+.01)
    for(let t of [0,Math.PI*2/3,Math.PI*4/3]){
       const x=p.mx+2.32*Math.cos(t),y=p.my+2.32*Math.sin(t)
       g.line(p.mx,p.my,x,y,'#738b98',.18)
       g.line(p.mx+.055,p.my+.1,x+.055,y+.1,'#f8fffd',.09)
    }
    endE(g)
 }else ovalBG(g,cx-.7*k,top-.4*k,r*.72,r*v0*.43,'#ffc475')
}
function solderBG(g,x,y,mat,first=false,flat=false){
 if(first)g.rect(x-1.337,y-1.337,2.674,2.674,mat.pin,.12,'#8d6323',.08)
 else g.circle(x,y,1.337,mat.pin,'#8d6323',.08)
 g.circle(x,y,1.045,flat?'#aa6b2b':mat.aluminium,'#e6c871',.06)
 g.circle(x,y,.785,flat?'#0c2a30':'#667784')
}
function maskBG(g,b,f,m,mat,mode){
 const {plane,k,project,flat}=m,v=stateBG(f),under=mode==='back'
 const thick=1.6/pitchF
 if(!flat){
    // Front and side facets of the laminate. Keep gold and glass fibre layers thin.
    let z=-thick
    for(const [h,color] of [[.21,'#113633'],[.13,'#be9548'],[thick-.7,'#6b7955'],[.13,'#d0aa64'],[.23,'#08483e']]){
       prismBG(g,m,0,0,b.w,b.h,z,h,[color,color,color,'none'])
       z+=h
    }
 }
 plane(g)
 g.rect(0,0,b.w,b.h,flat?'#123d43':mat.mask,.04,'#0c4945',.13)
 if(!flat){
    g.line(.1,.17,b.w-.1,.17,'#6dc5aa',.12)
    g.line(.12,.24,.12,b.h-.18,'#4baf98',.08)
    g.line(.1,b.h-.1,b.w-.1,b.h-.1,'#266e5b',.13)
 }
 const part=partBG(f)
 for(const t of b.tracks){
    if((!flat||mode==='front')&&t.side||under&&!t.side)continue
    const mark=part.pads.some(q=>q.net===t.net)&&t.net!=='GND'
    const line=(c,size)=>g.line(t.x1,t.y1,t.x2,t.y2,c,size)
    if(mark)shadeBG(g,.22,()=>line(flat?'#fbce63':'#71f8cf',1.62))
    line(flat?'#0a272f':'#08473c',.67)
    line(flat?(mark?'#ffce72':t.side?'#84bafb':'#77e7bd'):(mark?'#73e8b7':'#3aa183'),t.width/pitchF)
    if(!flat)g.line(t.x1,t.y1-.085,t.x2,t.y2-.085,mark?'#afefc7':'#6dc09f',.06)
 }
 if(v.labels){
    const white=flat?'#fffef4':'#e2f5de'
    // These are assembly cues. They are deliberately excluded from manufacturing layers.
    silkBG(g,2.2,3.25,'BG',2.03,white,'start')
    silkBG(g,b.w-2,3.12,'INPUT  /  '+(b.parts.length/4)+' CH',1.34,'#ccedde','end')
    if(b.h>36){
       g.line(2.1,b.h/2,b.w-2.1,b.h/2,'#8fc7b1',.10,'1.3 1.2')
    }
    for(const p of b.parts){
       const r=p.type==='resistor',c=p.type==='capacitor'
       const x=p.mx,y=p.my,ink=p.ref===f.ref?'#ffdd86':white
       if(c)g.circle(x,y,4.05,'none',ink,.17)
       else g.rect(x-p.w/2,y-p.h/2,p.w,p.h,'none',r?.43:.11,ink,.14)
       if(c&&f.d.lanes[p.i].polar)silkBG(g,x-4.7,y-.84,'+',2.33,white)
       const text=p.ref+(r&&!flat?'  '+Number(f.d.lanes[p.i].r/1000)+'K':'')
       silkBG(g,x,y+p.h/2+2.18,text,1.58,ink)
       if(r&&flat)silkBG(g,x,y+.55,Number(f.d.lanes[p.i].r/1000)+'K',1.7,white)
       if(p.type==='header')silkBG(g,x,y-4.8,p.pads[0].net.endsWith('_IN')?'IN':'OUT',1.33,white)
    }
 }
 if(!flat)for(const p of b.parts){
    const tall=p.type==='capacitor',R=p.type==='resistor'
    for(let i=4;i>=0;i--){
       const r=i*.32
       shadeBG(g,.105,()=>{
          if(tall)ovalBG(g,p.mx+1.35,p.my+1.75,p.w/2+r,p.h/2+r,'#0b2022')
          else g.rect(p.mx-(R?5:1.58)-r,p.my-(R?1.66:3.14)-r,(R?11:5)+r*2,(R?4.5:8)+r*2,'#061c1d',1+r)
       })
    }
 }
 for(const p of b.pads)solderBG(g,p.x,p.y,mat,p.no===1,flat)
 endE(g)
}
function boardBG(g,s,box,options={}){
 const f=s.e.product,a=stateBG(f),b=boardForF(f),mode=options.mode||a.scene,selected=partBG(f)
 const mat=materialsBG(g),border=10
 const viewport={x:box.x+border,y:box.y+border,w:box.w-2*border,h:box.h-2*border}
 const m=options.camera||cameraBG(b,f.view,viewport,f,mode)
 const {k,plane,project,depth,explode,flat}=m
 const stack=[...b.parts].sort((p,q)=>depth(p.mx,p.my)-depth(q.mx,q.my))
 if(!options.camera)stageE(g,box.x,box.y,box.w,box.h)
 if(!flat){
    for(let i=8;i>=0;i--){
       const dif=.25*i
       shadeBG(g,.028,()=>{plane(g,-4.7);g.rect(.85-dif,1.5-dif,b.w+2*dif,b.h+2*dif,'#16283a',.48+dif);endE(g)})
    }
    if(mode==='case')shellBG(g,b,f,m,false)
 }
 maskBG(g,b,f,m,mat,mode)
 const refs=[]
 for(const p of stack){
    const h=flat?0:heightBG(p,f),z=explode
    if(!flat){
       if(explode)for(const q of p.pads)g.line(...project(q.x,q.y),...project(q.x,q.y,z),'#ffdb84',1.4,'3 3')
       if(p.type==='header')headerBG(g,p,m,mat,z)
       if(p.type==='capacitor')capacitorBG(g,p,f.d.lanes[p.i],m,mat,z)
       if(p.type==='resistor'){
          const start=project(p.x,p.y,z+2.6),end=project(p.x+p.dx,p.y,z+2.6)
          for(const [i,pad] of p.pads.entries()){
             const [u,v]=project(pad.x,pad.y),[x,y]=project(pad.x,pad.y,z+2.6),[p1,p2]=project(pad.x+(i?-4:4),pad.y,z+2.6)
             const path='M'+u+' '+v+'Q'+x+' '+y+' '+(x+(p1-x)*.25)+' '+(y+(p2-y)*.25)+'L'+p1+' '+p2
             g.path(path,'#455f64',k*.94);g.path(path,'#c2d7de',k*.74);g.path(path,'#f7ffff',k*.27)
          }
          const angle=Math.atan2(end[1]-start[1],end[0]-start[0])*180/Math.PI
          resistorBG(g,...project(p.mx,p.my,z+2.6),angle,Math.hypot(end[0]-start[0],end[1]-start[1]),4*k,f.d.lanes[p.i].r,mat)
       }
    }
    const [cx,cy]=project(p.mx,p.my,z+h*.55)
    refs.push({ref:p.ref,cx,cy,r:Math.max(14,k*(p.type==='resistor'?8.5:5.7)),p,h})
 }
 if(mode==='case')shellBG(g,b,f,m,true)
 if(!options.hideCallout&&a.labels&&mode!=='case'){
    const ref=refs.find(p=>p.ref===f.ref)
    const [x,y]=project(selected.mx,selected.my,explode+ref.h)
    const left=x<box.x+box.w*.51,dir=left?-1:1
    const tx=clip(x+dir*(k*8+28),box.x+26,box.x+box.w-26)
    const ty=clip(y-(k*5+20),box.y+16,box.y+box.h-16)
    const path='M'+x+' '+y+'L'+(x+dir*Math.min(Math.abs(tx-x)*.51,Math.abs(ty-y)))+' '+ty+'L'+tx+' '+ty
    g.path(path,'#ffffff',3.6);g.path(path,'#253b44',1.4)
    g.circle(x,y,4.8,'#ffb459','#ffffff',2)
    g.rect(tx-20,ty-12,40,24,'#1d2d39',6)
    g.mid(tx,ty,f.ref,13,'#ffffff',600,true)
    refs.push({ref:f.ref,cx:tx,cy:ty,r:22,h:0})
 }
 if(!options.camera)endE(g)
 s.sceneRegion={...box,refs}
 g.hit(box.x,box.y,box.w,box.h,'orbit','Select a part or drag to rotate. Use arrow keys to rotate and Home to reset.',4)
}
function pickBG(s,x,y){
 const picks=s.sceneRegion?.refs||[]
 const hit=picks.map(v=>({...v,d:Math.hypot(v.cx-x,v.cy-y)})).filter(v=>v.d<=v.r).sort((p,q)=>p.d-q.d)[0]
 return hit?.ref||null
}
