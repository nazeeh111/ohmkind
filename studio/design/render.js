// Orthographic bench. Only the filter card uses exported dimensions.
// Outboard transducers and the readout represent the virtual IO model.
const green='#65e3bc',violet='#baa4ff',orange='#ffbd77',light='#eff4f8',dim='#a0adbb'
const color=i=>i?violet:green
function stage(g,w,h,name='scene'){
 const body=g.body.replaceAll('bgmetal',name+'-metal').replace(/(?:id="|url\(#)clip(\d+)/g,(_,n)=>_.replace('clip',name+'-clip'))
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" class="dg-figure">${body}</svg>`
}
function group(g,name){
 g.add('<g data-aim="'+esc(name)+'" style="cursor:pointer">')
}
function glass(g,x,y,w,h,r=1.4){
 g.rect(x-.3,y-.3,w+.6,h+.6,'#0e191e',r,'#cad7d9',.12)
 g.rect(x,y,w,h,'#091015',r,'#0e1f22',.1)
 g.path(`M${x+.28} ${y+h*.8}V${y+r}Q${x+.28} ${y+.28} ${x+r} ${y+.28}H${x+w*.83}Z`,'none',0,'#ffffff09')
}
function bolt(g,x,y,mat,r=1){
 g.circle(x,y,r*1.18,'#121e21')
 g.circle(x,y,r,mat.aluminium,'#a0b2b8',.12)
 g.circle(x,y,r*.65,'#40525d')
 g.line(x-r*.42,y+r*.42,x+r*.42,y-r*.42,'#14242b',.3*r)
}
function led(g,x,y,c){
 g.circle(x,y,.94,'#10131c')
 g.circle(x,y,.72,c,'#242f39',.08)
 g.circle(x-.21,y-.22,.26,'#ffffffbb')
}
function housing(g,m,x,y,w,h,mat,skin){
 for(let n=4;n>=0;n--){
    m.plane(g,-2.8)
    g.rect(x+1-n*.59,y+2-n*.57,w+n*1.1,h+n*1.1,'#02050724',1+n*.52)
    endE(g)
 }
 prismBG(g,m,x,y,w,h,-1,2,['#0a1116','#0c1013','#233742','#313b43'])
 prismBG(g,m,x,y,w,h,1,.36,['#cba35a','#967b46','#967b46','#ffeeba'])
 prismBG(g,m,x,y,w,h,1.36,2.1,skin)
 m.plane(g,3.46)
 g.rect(x+.17,y+.17,w-.34,h-.34,skin[3],.6,'#bde7fb77',.12)
 g.line(x+.4,y+.33,x+w-.4,y+.33,'#ddf6fa88',.1)
 for(const i of [x+1.5,x+w-1.5])for(const j of [y+1.5,y+h-1.5])bolt(g,i,j,mat,.61)
 endE(g)
}
function devicePort(g,m,x,y,z=3.5){
 prismBG(g,m,x-1.7,y-1.7,3.4,3.4,z,2,['#263136','#10161f','#12171c','#1b2027'])
 m.plane(g,z+2)
 g.rect(x-.88,y-.88,1.76,1.76,'#0e0e0b',.12,'#f1be5b',.25)
 endE(g)
}
function virtualSource(g,m,mat,p,i,l,q){
 const {x,y:cy}=p,y=cy-7,w=22
 group(g,'source:'+i)
 if(l.id==='soil'){
   m.plane(g)
   for(const v of [cy-4.25,cy+4.25]){
      g.path(`M${x+1} ${v-2.2}H${x-10}l-3 2.2 3 2.2H${x+1}Z`,'#697f76',.2,'#142120')
      for(let k=-1.45;k<2;k+=.93){
         g.line(x-9.8,v+k,x+2,v+k,mat.pin,.55)
         g.line(x-11,v+k,x-9.6,v+k,'#f8cb66',.59)
      }
   }
   endE(g)
 }
 const paint=i?['#24468a','#1d2a4e','#132346','#3454a4']:['#0c5a57','#122f32','#082328','#146969']
 housing(g,m,x,y,w,14,mat,paint)
 m.plane(g,3.49)
 g.path(`M${x+5} ${y+3}h5l1.7 1.7h7m-12 6.3h4.2l1.4 -1.4h6.4`,'#ffffff36',.21)
 for(let t=0;t<4;t++){
    g.rect(x+11.82+t*1.27,cy-2.74,.68,5.46,mat.aluminium,.15)
    g.rect(x+11.68+t*1.27,cy-2.32,.95,4.64,'#2c343c',.12)
 }
 g.rect(x+11.3,cy-2.1,5.56,4.2,'#111b22',.33,'#556366',.08)
 g.circle(x+12,cy-1.4,.28,'#99a2a4')
 silkBG(g,x+14.1,cy+.49,'BG',1.52,'#718593')
 silkBG(g,x+10.5,y+12.8,'IN '+refLetter(i),1.52,'#dfeddf')
 led(g,x+14.75,y+1.86,readColor(l,q.drive[i]))
 endE(g)
 const cx=x+6.18
 if(l.id==='light'||l.id==='sound'||l.id==='motion'){
   const dark=l.id==='sound',lens=l.id==='motion'
   const ring=dark?mat.aluminium:lens?'#e9f8fb':'#e5b68b'
   const [tx,ty]=m.project(cx,cy,7.7),r=m.k*4.2
   const [,base]=m.project(cx,cy,3.5)
   ovalBG(g,tx,base,r,r*m.v0,'#141c27')
   g.rect(tx-r,ty,r*2,base-ty,dark?mat.aluminium:lens?'#b9d4d4':'#ba7733')
   ovalBG(g,tx,ty,r,r*m.v0,ring,'#4b4647',.15*m.k)
   m.plane(g,7.71)
   if(dark){
      g.circle(cx,cy,3.23,'#232b36')
      for(let n=0;n<12;n++)g.circle(cx+2.2*Math.cos(n*.524),cy+2.2*Math.sin(n*.524),.41,'#080d15')
      g.circle(cx,cy,1.2,'#090f14')
   }else if(lens){
      for(let n=0;n<15;n++)g.circle(cx+2.82*Math.cos(n*.419),cy+2.82*Math.sin(n*.419),.54,'#d3eff2','#bdd8da',.07)
      g.circle(cx,cy,1.95,'#fff')
   }else{
      g.circle(cx,cy,3.69,'#f2d8ad','#fff1cf',.14)
      g.path(`M${cx-2.73} ${cy-1.6}v3.36h1.18v-4.2h1.12v5.13h1.13v-5.13h1.12v4.2H${cx+2.93}v-3.36`,'#aa4629',.5)
   }
   endE(g)
 }else{
   const metal=l.id==='push'||l.id==='door'
   prismBG(g,m,cx-3.53,cy-3.5,7,7,3.6,1.62,['#374955','#17262e','#2d3538',metal?'#abb8bc':'#18252a'])
   m.plane(g,5.23)
   if(metal){
      for(const i of [-2.72,2.72])for(const j of [-2.72,2.72])bolt(g,cx+i,cy+j,mat,.33)
      g.circle(cx,cy,2.31,'#0a151a')
      g.circle(cx-.23,cy-.25,2.04,q.drive[i]>.5?'#91291c':'#fa6339')
   }else{
      for(let a=-2.4;a<2.5;a+=1.6)for(let b=-2.4;b<2.5;b+=1.6)g.circle(cx+a,cy+b,.38,mat.aluminium)
      silkBG(g,cx,cy+.55,l.id==='heat'?'°C':l.id==='level'?'H2O':'',1.6,light)
   }
   endE(g)
 }
 for(const sy of [cy-2,cy+2])devicePort(g,m,x+w-2.05,sy)
 endE(g)
}
function readColor(l,v){return (l.side==='high'?v>=l.trip/inputsF[l.id].max:v<=l.trip/inputsF[l.id].max)?'#a2ff96':'#7e6760'}
function readerUnit(g,m,mat,x,y,b,f,q,complete){
 const w=33,h=Math.max(34,b.h-2),mid=x+w/2
 group(g,'code')
 housing(g,m,x,y,w,h,mat,['#3d515d','#1c2a34','#132029','#52616c'])
 prismBG(g,m,x+5.25,y+2.1,w-7.25,h-4.2,3.5,4.5,['#293943','#111e26','#0d2029','#273640'])
 m.plane(g,8)
 const left=x+5.25,iw=w-7.25,c=left+iw/2
 g.rect(left+.26,y+2.34,iw-.52,h-4.68,'#25323b',.7,'#7a8990',.15)
 silkBG(g,c,y+6.5,'BENCHGUIDE',2.04,'#e1e8eb')
 glass(g,left+2,y+8.6,iw-4,h-20)
 const glow=complete?(q.on?green:orange):'#84909c'
 const cy=y+h/2-.6
 const label=complete?(q.on?'ON':'OFF'):'—'
 silkBG(g,c,y+12.8,outputName(f.d).toUpperCase(),1.82,'#a2b3bf')
 silkBG(g,c,cy+2.25,label,h>39?6.8:4.6,glow)
 if(h>39&&complete){
   const trace=traceForF(f),start=left+4,low=y+h-14
   const xAt=i=>round(start+i*(iw-8)/Math.max(1,trace.length-1))
   const yAt=i=>round(low-(trace[i].on?3.1:0))
   let path='M'+xAt(0)+' '+yAt(0)
   for(let j=1;j<trace.length;j++)if(trace[j].on!==trace[j-1].on)path+='H'+xAt(j)+'V'+yAt(j)
   g.path(path+'H'+xAt(trace.length-1),glow,.42)
   g.circle(xAt(f.at),yAt(f.at),.73,'#fbffd9','#185348',.16)
 }
 for(let i=0;i<6;i++)g.rect(left+2.57+1.72*i,y+h-8.57,.9,3.83,'#0b131b',.38,'#455667',.11)
 g.circle(left+iw-6.05,y+h-6.8,3.24,'#0e1e24')
 g.circle(left+iw-6.05,y+h-6.8,2.83,mat.aluminium)
 g.circle(left+iw-6.05,y+h-6.8,2.2,'#2d404b')
 g.line(left+iw-6.05,y+h-6.8,left+iw-4.62,y+h-8.33,glow,.42)
 led(g,left+2.75,y+4.5,glow)
 for(const [i] of f.d.lanes.entries())silkBG(g,x+2.54,12+20*i-5,refLetter(i),1.86)
 endE(g)
 for(const [i] of f.d.lanes.entries())for(const t of [-2,2])devicePort(g,m,x+2.61,12+20*i+t)
 endE(g)
}
function cord(g,m,p,a,b){
 const base=color(p.i)
 const dark=p.ground
 const [x,y]=a,[u,v]=b,k=m.k
 const arc=(dx,dy)=>{
   const z=(u-x)*.38
   return `M${x+dx} ${y+dy}C${x+z+dx} ${y+dy-9*k} ${u-z+dx} ${v+dy-11*k} ${u+dx} ${v+dy}`
 }
 g.path(arc(.25*k,3.6*k),'#02060c40',k*1.6)
 g.path(arc(0,0),dark?'#050c12':'#091414',k*1.57)
 g.path(arc(0,0),dark?'#394453':p.i?'#8264d7':'#13b58b',k*1.32)
 g.path(arc(-k*.09,-k*.22),dark?'#657681':base,k*.74)
 g.path(arc(-k*.16,-k*.31),'#ffffff57',k*.21)
 for(const [cx,cy] of [a,b]){
    g.rect(cx-.91*k,cy-.16*k,1.82*k,1.95*k,'#0b121b',.35*k)
    ovalBG(g,cx,cy,.91*k,.46*k,'#465562')
    ovalBG(g,cx,cy,.67*k,.34*k,dark?'#28303b':base)
 }
}
function pickLine(g,x,y,label,value,tx,ty,tint,id){
 const w=Math.max(label.length*7.5,value.length*8)+26
 tx=clip(tx,w/2+5,g.w-w/2-5)
 group(g,id)
 const sx=tx+(tx<x?.42:-.42)*w
 g.path(`M${x} ${y}L${sx} ${ty}H${tx}`,'#9eabb6a3',1.2)
 g.circle(x,y,3.6,tint,'#111c24',1.5)
 g.rect(tx-w/2,ty-20,w,40,'#172027f2',8,'#42505b',1)
 g.mid(tx,ty-7,label,12,light,590)
 g.mid(tx,ty+8,value,12,tint,560,true)
 endE(g)
}
function renderScene(u,w=920,h=480){
 if(u.view==='copper')return cuDrawing(u,w,h)
 const f=product(u),b=boardForF(f),g=new Canvas(w),q=pointNowF(f)
 const system=u.view==='system',flat=u.view==='copper'
 const v=system?u.narrow&&!u.orbited?{...u.pose,yaw:-60,tilt:58}:u.pose:f.view
 const mode=flat?({both:'copper',front:'front',back:'back'})[u.layer]:system?'assembled':u.view
 const a=stateBG(f),box={x:0,y:0,w,h}
 const margin=Math.min(w*.045,h*.07)
 let delta=u.shift
 let m
 const tilt=v.tilt*Math.PI/180,ang=v.yaw*Math.PI/180
 if(system){
    const firstX=-41,lastX=b.w+14,right=lastX+33
    const width=right-firstX+14,depth=Math.max(b.h,37)
    const cos=Math.cos(ang),sin=Math.sin(ang),v0=Math.sin(tilt),v1=Math.cos(tilt)
    const spanX=Math.abs(cos)*width+Math.abs(sin)*depth
    const spanY=(Math.abs(sin)*width+Math.abs(cos)*depth)*v0+15*v1
    const k=Math.min((w-2*margin)/spanX,(h-2*margin)/spanY)*v.zoom
    const midX=(right+firstX-14)/2,midY=b.h*.5
    const ox=w/2+delta[0]-k*(cos*midX-sin*midY)
    const oy=h/2+delta[1]-k*((sin*midX+cos*midY)*v0-5*v1)
    const depthAt=(x,y)=>sin*x+cos*y
    const project=(x,y,z=0)=>[ox+(cos*x-sin*y)*k,oy+(depthAt(x,y)*v0-z*v1)*k]
    const plane=(ctx,z=0)=>ctx.add('<g transform="matrix('+[cos*k,sin*v0*k,-sin*k,cos*v0*k,ox,oy-z*k*v1].join(' ')+')">')
    m={k,v0,v1,depth:depthAt,project,plane,flat:false,explode:0,dx:0,dy:0}
    const mat=materialsBG(g)
    const cords=inspect(f,u.build.wires),ends=new Map()
    const extras=[]
    for(const [i,l] of f.d.lanes.entries()){
       const x=firstX+(l.id==='soil'?0:-3),y=12+20*i
       extras.push({x:x+11,y,paint:()=>virtualSource(g,m,mat,{x,y},i,l,q)})
       for(const p of cords.points.filter(r=>r.i===i)){
          const cp=p.out?lastX+2.61:x+19.95,cy=y+(p.ground?2:-2)
          ends.set(p.remote,m.project(cp,cy,6.1))
       }
    }
    const yc=(b.h-Math.max(34,b.h-2))/2
    extras.push({x:lastX+16,y:b.h/2,paint:()=>readerUnit(g,m,mat,lastX,yc,b,f,q,cords.complete)})
    extras.push({x:b.w*.5,y:b.h*.5,paint:()=>boardBG(g,u.s,box,{camera:m,mode,hideCallout:true})})
    extras.sort((p,r)=>depthAt(p.x,p.y)-depthAt(r.x,r.y))
    for(const v of extras)v.paint()
    for(const [pin,remote] of u.build.wires){
       const p=b.pads.find(r=>r.key===pin),node=cords.points.find(r=>r.remote===remote)
       cord(g,m,node,m.project(p.x,p.y,13.5),ends.get(remote))
    }
    if(a.labels&&v.zoom<=1.16&&!u.turning){
       for(const [i,l] of f.d.lanes.entries()){
          const [x,y]=m.project(firstX+10,12+20*i,3)
          const dir=i?1:-1
          const val=unitF(l,q.drive[i])
          const y1=clip(y+dir*(k*10+31),24,h-24)
          if(Math.abs(y1-y)>31)pickLine(g,x,y,inputsF[l.id].title,val,x-15,y1,color(i),'source:'+i)
       }
    }
 }else{
    const box={x:delta[0]+margin,y:delta[1]+margin,w:w-margin*2,h:h-margin*2}
    m=cameraBG(b,v,{x:box.x+10,y:box.y+10,w:box.w-20,h:box.h-20},f,mode)
    boardBG(g,u.s,box,{camera:m,mode})
 }
 const marked=cuInfo(u).path?.nets||[u.focusNet]
 if((u.focusNet||u.cuPins?.length)&&u.view!=='case'){
    m.plane(g,.07)
    for(const t of b.tracks.filter(v=>marked.includes(v.net)&&(!flat||mode==='copper'||(mode==='front'?!v.side:v.side)))){
       g.line(t.x1,t.y1,t.x2,t.y2,orange,.53)
    }
    for(const p of b.pads.filter(p=>marked.includes(p.net)))g.circle(p.x,p.y,1.91,'none',orange,.44)
    endE(g)
 }
 u.canvas={w,h,k:m.k,flat,points:u.s.sceneRegion.refs}
 return stage(g,w,h)
}
