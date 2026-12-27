// Millimetres. Top-left origin on the PCB, positive Z points up. Project every vertex.
const PITCH=.3175,deckW=76.2,deckH=57.785
const site3D=(h,z=4.7)=>[7.62+5.08*(column(h)-1),10.795+2.54*rowOf(h),z]
const mix3=(p,q,t)=>p.map((v,i)=>v*(1-t)+q[i]*t)
const move3=(a,x,y,z)=>[a[0]+x,a[1]+y,a[2]+z]
const verts3=(x,y,z,w,d)=>[[x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z]]
const rgb3=(hex,f=1)=>'#'+[1,3,5].map(i=>clip(Math.round(parseInt(hex.slice(i,i+2),16)*f),0,255).toString(16).padStart(2,'0')).join('')
function path3(pts,close=true){return 'M'+pts.map(p=>Math.round(p[0]*10)/10+' '+Math.round(p[1]*10)/10).join('L')+(close?'Z':'')}
function cubics3(a,b,c,d,n=10){
 return Array.from({length:n+1},(_,i)=>{let t=i/n,u=1-t;return a.map((x,j)=>u**3*x+3*u*u*t*b[j]+3*u*t*t*c[j]+t*t*t*d[j])})
}
class Camera3{
 constructor(g,x,y,w,height,yaw,tilt,zoom,exploded,detail,mini=false){
  this.g=g;this.box={x,y,w,h:height}
  const a=yaw*pi/180,b=tilt*pi/180
  this.sn=Math.sin(a);this.cs=Math.cos(a);this.up=Math.sin(b);this.pitch=Math.cos(b)
  this.detail=detail;this.scale=1;this.ox=0;this.oy=0
  const corners=[]
  for(let z of [exploded?-24:-4,16])corners.push(...verts3(-1,-1,z,78,60))
  const q=corners.map(p=>this.point(p))
  const edges=[0,1].map(i=>[Math.min(...q.map(p=>p[i])),Math.max(...q.map(p=>p[i]))])
  this.scale=zoom*Math.min((w-16)/(edges[0][1]-edges[0][0]),(height-10)/(edges[1][1]-edges[1][0]))
  this.ox=x+w/2-(edges[0][0]+edges[0][1])*this.scale/2
  this.oy=y+height/2-(edges[1][0]+edges[1][1])*this.scale/2
  if(zoom>(mini?1.58:1.05))this.oy+=this.scale*9*this.up
  this.ledger=[]
 }
 point([x,y,z]){
  let u=(x-deckW/2)*this.cs-(y-deckH/2)*this.sn,v=(x-deckW/2)*this.sn+(y-deckH/2)*this.cs
  const depth=v*this.pitch+z*this.up,f=this.scale*265/(265-depth)
  return [this.ox+u*f,this.oy+(v*this.up-z*this.pitch)*f,depth]
 }
 poly(pts,fill,edge='none',size=0){
  this.g.path(path3(pts.map(q=>this.point(q))),edge,size,fill)
 }
 tube(pts,col,r,dark=true){
    const d=path3(pts.map(p=>this.point(p)),false)
    if(dark)this.g.path(d,rgb3(col,.56),Math.max(.7,this.scale*(2*r+.12)))
    this.g.path(d,col,Math.max(.5,this.scale*2*r))
    if(this.scale*r>.9)this.g.path(path3(pts.map(p=>this.point(move3(p,0,-r*.24,r*.38))),false),rgb3(col,1.38),this.scale*r*.48)
 }
 rect(x,y,z,w,h,col){this.poly(verts3(x,y,z,w,h),col)}
 block(x,y,z,w,d,h,col,side=null){
   const low=verts3(x,y,z,w,d),high=verts3(x,y,z+h,w,d)
   const faces=[[-this.cs,0], [this.sn,1],[this.cs,2],[-this.sn,3]]
   for(const [v,k] of faces)if(v>.00001){
     const j=(k+1)%4
     this.poly([low[k],low[j],high[j],high[k]],side||rgb3(col,k%2?.66:.81))
   }
   this.poly(high,col)
 }
 disk(x,y,z,r,col,edge='none',sw=0){
   const n=this.detail?14:9
   const points=Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*pi/n),y+r*Math.sin(i*2*pi/n),z])
   this.poly(points,col,edge,sw)
 }
 letter(text,x,y,z,size,col,bold=600){
   const p=this.point([x,y,z]),h=this.point([x+1,y,z]),v=this.point([x,y+1,z])
   const n=this.g
   const m=[h[0]-p[0],h[1]-p[1],v[0]-p[0],v[1]-p[1],p[0],p[1]]
   if(m[0]<0)for(let i=0;i<4;i++)m[i]*=-1
   n.add('<g transform="matrix('+m.map(q=>+q.toFixed(4)).join(' ')+')">')
   n.mid(0,0,text,size,col,bold,true);n.add('</g>')
 }
 cylinder(x,y,z,r,height,col){
    // Visible wall strips on a vertical circular body, with a directional highlight.
    const n=28
    let ring=i=>[x+r*Math.cos(i*2*pi/n),y+r*Math.sin(i*2*pi/n),z]
    for(let i=0;i<n;i++){
       const a=ring(i),b=ring(i+1),t=2*pi*(i+.5)/n
       if(Math.sin(t)*this.cs+Math.cos(t)*this.sn<0)continue
       const f=.67+.45*Math.pow(.5+.5*Math.cos(t-2),3)
       this.poly([a,b,move3(b,0,0,height),move3(a,0,0,height)],rgb3(col,f),rgb3(col,f),.38)
    }
    this.disk(x,y,z+height,r,col)
 }
}
function receiverMesh(v,z,name){
 v.block(0,0,z-1.6,deckW,deckH,1.6,'#11635a','#0b3b39')
 for(let [x,y] of [[3.175,3.175],[73.025,3.175],[3.175,54.61],[73.025,54.61]]){
    v.disk(x,y,z,2,'#dcb16b');v.disk(x,y,z+.05,1.45,'#152c2d')
 }
 for(let q of KIT.parts[name]){
    const {ref,x,y,package:t}=q
    if(ref[0]==='U'||ref[0]==='K'){
      const n=Number(t.split('-')[1])/2||7,rot=q.rotation===90
      const a=n===12?7.45:3.9,h=n*1.27
      for(let i=0;i<n;i++){
         if(rot)v.rect(x-h/2+.34+i*1.27,y-a/2-1,z+.1,.58,a+2,'#a6b8ac')
         else v.rect(x-a/2-1,y-h/2+.34+i*1.27,z+.1,a+2,.58,'#a6b8ac')
      }
      v.block(x-(rot?h:a)/2,y-(rot?a:h)/2,z+.2,rot?h:a,rot?a:h,1.45,'#293637')
      if(v.detail)v.letter(ref,x,y,z+1.7,1.15,'#bbc4be')
    }else if(t==='0603'||t==='SOT23'){
       v.block(x-.75,y-.42,z,1.5,.84,.55,ref[0]==='C'?'#b49162':'#34464a')
    }else v.disk(x,y,z,.76,'#d0af6c')
 }
}
function pico3(v){
 // Approximate component bodies fixed to the Pico's 2.54 mm grid.
 const x=3.05,y=31.35
 v.block(x,y,.5,51,21,1.2,'#197d68','#10473e')
 for(let k=0;k<20;k++)for(let j of [104,160]){
   const xx=(14+8*k)*PITCH,yy=j*PITCH
   v.rect(xx-.81,yy-.77,1.76,1.62,1.54,'#c5c7ae')
   v.disk(xx,yy,1.82,.47,'#163e3b')
   if(v.detail)v.disk(xx,yy,1.85,.24,'#abaaa0')
 }
 for(let i=0;i<9;i++){
    v.rect(25.2+i*.88,35.95,1.93,.46,9.5,'#99ada4')
    v.rect(24,37+i*.88,1.93,9.5,.46,'#99ada4')
 }
 v.block(24.6,36.65,1.87,8.36,8.4,1.3,'#213b3c')
 v.block(34.7,38.9,1.82,3.6,5.4,1.15,'#263b39')
 v.letter('RP2040',28.7,41,3.3,1.23,'#b8cecb')
 v.disk(25.65,37.68,3.25,.26,'#dfddc7')
 for(const [x,y] of [[19,36.4],[22,36.4],[20,45.5],[19,42.2],[16,45.5],[34,46],[38.8,36.6],[46,39],[46,42],[46,45],[48.5,41],[50,45],[50,37.5]]){
    v.rect(x-1,y-.52,1.88,2,1.04,'#b4c5b5')
    v.block(x-.65,y-.52,1.9,1.3,1.04,.49,'#c5ac7b')
 }
 v.block(8.5,35.65,1.83,4.1,3.2,1.15,'#c3cdc6')
 v.cylinder(10.55,37.25,3.0,1.22,.7,'#e6e2d2')
 v.block(14.7,39.5,1.88,3.25,3.6,1.18,'#202d30')
 v.letter('PICO',42,42,1.8,1.45,'#edf5e8')
 v.block(1.6,38.2,1.83,6.45,7.4,2.6,'#a0b3b5','#637d80')
 v.rect(2.2,38.55,4.48,4.8,6.7,'#d5dedc')
 for(let k of [39.5,43.3])v.rect(3.2,k,4.53,1,1.15,'#708485')
 v.letter('USB',10.9,43.4,1.9,1.3,'#e7f2ed')
}
function case3(v,lit,selected,stock=false){
 const g=v.g
 v.block(0,0,-1.6,deckW,deckH,1.6,'#144d4f','#0b3336')
 for(let [x,y] of [[3.175,3.175],[73.025,3.175],[3.175,54.61],[73.025,54.61]]){
    v.disk(x,y,.06,2.01,'#ccac74')
    v.disk(x,y,.13,1.55,'#91aaa3')
    v.disk(x,y,.2,1.12,'#223738')
 }
 for(let c=0;c<12;c++){
    const x=7.62+c*5.08
    for(let y of [3.81,6.35]){
       v.disk(x,y,.05,.88,'#cda467')
       v.disk(x,y,.08,.44,'#536d67')
    }
    v.rect(x+2.08,23.5,.12,.98,3.75,'#98b7b1')
    v.block(x+2.02,24.25,.2,1.05,2.12,.52,'#152d30')
    if(v.detail)v.letter('1k',x+2.54,25.27,.78,.58,'#ffffea')
    const p=[[x+2.54,27,.12],[x+2.54,28+c%3*.6,.12],[x+1,30.6,.12],[x+1,31.3,.12]]
    v.tube(p,'#337172',.09,false)
 }
 v.letter('D   /   60',67.8,4.7,.18,1.7,'#c6dcd6')
 for(let j=0;j<4;j++)v.rect(57.5,35+j*2.8,.2,11-j*1.8,.26,'#538987')
 v.letter('BENCH',63.8,47,.22,2.9,'#e6efeb')
 v.letter('GUIDE',63.8,50.3,.22,2.9,'#e6efeb')
 pico3(v)
 // The insulating face carries laser-cut address markings and 60 light windows.
 v.block(2.85,7.9,0,70.45,15.95,4.28,'#e3e4da','#a2b1a9')
 v.rect(2.85,7.9,4.64,70.45,15.95,'#faf9ed')
 for(let j=0;j<12;j++){
    const xx=7.62+5.08*j,on=lit.some(h=>column(h)===j+1)
    v.rect(xx-1.26,9.35,4.65,2.52,12.98,on?'#b6e6d5':'#daddd1')
    v.letter(String(j+1),xx+.12,8.86,4.66,1.55,on?'#006556':'#465c57')
    for(let i=0;i<5;i++){
      const name=rows[i]+(j+1),[a,b]=site3D(name)
      v.rect(a-1.12,b-1.1,4.67,2.24,2.2,'#38474a')
      v.disk(a,b,4.68,.925,'#d8bb83')
      v.disk(a,b,4.69,.73,'#785b39')
      v.disk(a,b,4.70,.53,'#1b2b2a')
      const warm=lit.includes(name)
      if(warm)v.disk(a+2.54,b,4.67,1.2,'#ffd69f')
      v.disk(a+2.54,b,4.68,.64,warm?'#ec732a':'#b7bdb4')
      v.disk(a+2.54,b,4.69,.47,warm?'#fff7c1':'#d4d6c8')
      if(name===selected)v.disk(a,b,4.71,1.46,'none','#e6561c',Math.max(1.3,v.scale*.23))
    }
 }
 for(let i=0;i<5;i++){
    v.letter(rows[i],4.56,10.795+i*2.54,4.72,1.75,'#334e4b')
    v.letter(rows[i],71.34,10.795+i*2.54,4.72,1.75,'#334e4b')
 }
}
function drawPiece3(v,p,sites,current=false,ghost=false){
 const g=v.g,ps=sites.map(h=>v.site(h,4.7))
 if(!ps.length)return
 const [a,b]=ps
 if(ghost)g.add('<g opacity=".62">')
 if(p.kind==='V'){
   ps.forEach((pt,i)=>{
      const color=i?'#24353d':'#d95037'
      const end=[i?61:15,5.5,6.7],c1=move3(pt,0,0,10),c2=move3(end,0,4,8)
      v.tube([pt,move3(pt,0,0,1.9)],'#b3aa8b',.27)
      v.tube(cubics3(move3(pt,0,0,1.9),c1,c2,end,15),color,.61)
      v.tube([end,move3(end,i?3:-3,0,0)],'#c8b995',.28)
   })
 }else if(p.kind==='E'){
   let cx=ps.reduce((a,b)=>a+b[0],0)/4,cy=ps.reduce((a,b)=>a+b[1],0)/4
   for(let pin of ps)v.tube([pin,move3(pin,0,0,3.5),[cx,cy,8]],'#a9ada6',.28)
   v.block(cx-4,cy-2.5,7.2,8,5,1.8,'#334347')
   v.letter('IDEAL',cx,cy,9.1,1.5,'#efefef')
 }else if(b){
   let d=Math.hypot(a[0]-b[0],a[1]-b[1]),center=mix3(a,b,.5)
   const top=6.65
   if(p.kind==='W'){
     v.tube(cubics3(a,move3(a,0,0,6.5),move3(b,0,0,6.5),b),'#dd8430',.42)
   }else if(p.kind==='C'){
     const [x,y]=center,pol=p.polar!==false,rad=Math.min(2.58,Math.max(1.4,d*.37))
     for(let q of [a,b])v.tube([q,move3(q,0,0,1.15),mix3(move3(q,0,0,2.6),[x,y,6.6],.65)],'#bdbab1',.27)
     if(pol){
       v.cylinder(x,y,5.85,rad,7.75,'#265993')
       const ux=(b[0]-x)*1.96/d,uy=(b[1]-y)*1.96/d
       v.tube([[x+ux*rad,y+uy*rad,6.3],[x+ux*rad,y+uy*rad,13.3]],'#d7e2e6',.51)
       v.disk(x,y,13.8,rad*.88,'#c1cfd1')
       v.tube([[x-1.1,y,13.9],[x+1.1,y,13.9]],'#6e8490',.09,false)
       v.tube([[x,y-1.1,13.9],[x,y+1.1,13.9]],'#6e8490',.09,false)
     }else{
       v.block(x-2.35,y-1.3,5.75,4.7,2.6,4.85,'#efae48','#bc792c')
       v.letter('C',x,y,10.7,1.85,'#6f4322')
     }
   }else{
     const lift=d<8?4:2.5,length=Math.min(d*.82,6.6)
     const axis=[(b[0]-a[0])/d,(b[1]-a[1])/d]
     function pnt(t){return [center[0]+axis[0]*t,center[1]+axis[1]*t,4.7+lift]}
     v.tube([a,move3(a,0,0,lift*.72),pnt(-length/2),pnt(length/2),move3(b,0,0,lift*.72),b],'#bfc6bd',.25)
     if(p.kind==='R'){
       v.tube([pnt(-length*.4),pnt(length*.4)],'#d6b479',1.08)
       const colors=stripeColorsD(p.value),stripes=colors.length===5?[-.34,-.225,-.11,.005,.325]:colors.length===4?[-.32,-.14,.04,.33]:[]
       for(let [i,f] of stripes.entries())v.tube([pnt((f-.025)*length),pnt((f+.025)*length)],colors[i],1.08,false)
       // Wrapped color bands are rings in a plane normal to the body.
       const ring=(t,q)=>{const m=pnt(t);return [m[0]-1.11*axis[1]*Math.cos(q),m[1]+1.11*axis[0]*Math.cos(q),m[2]+1.11*Math.sin(q)]}
       v.tube([pnt(-length*.4),pnt(length*.4)],'#e1bc80',1.08)
       for(let [i,f] of stripes.entries()){
          for(let j=0;j<16;j++){
           const q=pi*j/8,r=q+pi/8,normal=(axis[0]*v.cs-axis[1]*v.sn)*v.pitch
           if(Math.cos((q+r)/2)*normal+Math.sin((q+r)/2)*v.up<0)continue
           const t0=length*(f-.04),t1=length*(f+.04)
           v.poly([ring(t0,q),ring(t0,r),ring(t1,r),ring(t1,q)],colors[i],colors[i],.14)
          }
       }
     }else{
       const coil=[]
       for(let i=0;i<=140;i++){
          const t=i/140,q=t*14*pi,m=pnt((t-.5)*length)
          coil.push([m[0]-1.24*axis[1]*Math.cos(q),m[1]+1.24*axis[0]*Math.cos(q),m[2]+1.24*Math.sin(q)])
       }
       v.tube(coil,'#c47b42',.28)
     }
   }
 }
 if(ghost)g.add('</g>')
}
function modelView(g,s,x,y,w,h,flavor='design'){
 const full=flavor==='design'||flavor==='hardware',focus=activePart(s.w)
 const mini=s.w.surface==='mini'&&flavor!=='hardware',large=flavor!=='design',ex=s.explode&&large&&!mini,view=s.view
 const v=new Camera3(g,x,y,w,h,large?view.yaw:-16,large?view.tilt:47,(large?view.zoom:1.02)*(mini?1.48:1),ex,large,mini)
 v.site=mini?miniPoint:site3D
 const uid='stage'+(++g.seq)
 g.add('<defs><clipPath id="'+uid+'"><rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="10"/></clipPath></defs><g clip-path="url(#'+uid+')">')
 const slot=s.w.selected,hole=s.w.placed[slot]||s.w.plan.map[slot]
 const sites=pinsOf(focus).map(k=>s.w.placed[k]||s.w.plan.map[k])
 const lit=s.probes?s.probeSites:sites
 const drop=ex?-25:-3
 for(let i=0;i<5;i++)v.poly(mini?verts3(14-i*.4,12.8-i*.4,drop,48+i*.8,34+i*.8):verts3(.5-i*.4,1.2-i*.4,drop,75+i*.8,57+i*.8),'#d7dfdf')
 if(ex){
   receiverMesh(v,-22,s.layer||'scope')
   for(let [u,t] of [[3.175,3.175],[73.025,3.175],[3.175,54.61],[73.025,54.61]])v.cylinder(u,t,-22,1.5,20.2,'#cfb37e')
   for(let i=0;i<12;i++)v.tube([[7.62+5.08*i,3.81,-18],[7.62+5.08*i,3.81,-2]],'#cea250',.25)
 }
 if(mini)miniModel(v,lit,hole)
 else case3(v,lit,hole)
 const todo=[]
 for(let p of s.w.plan.pieces){
    const keys=pinsOf(p),hs=keys.map(k=>s.w.placed[k]||s.w.plan.map[k])
    const done=keys.every(k=>s.w.placed[k])
    if(!full&&!done&&focus!==p)continue
    const depth=hs.reduce((a,h)=>a+v.point(v.site(h))[2],0)/hs.length
    todo.push({p,hs,depth,ghost:!full&&!done})
 }
 todo.sort((a,b)=>a.depth-b.depth).forEach(item=>drawPiece3(v,item.p,item.hs,focus===item.p,item.ghost))
 if(large&&flavor!=='hardware'){
   let p=v.point(v.site(hole)),a=clip(p[0],x+27,x+w-27),b=clip(p[1]-52,y+19,y+h-20)
   if(p[0]>x&&p[0]<x+w&&p[1]>y&&p[1]<y+h){
     g.circle(p[0],p[1],Math.max(5,v.scale*1.5),'none','#df5b2a',2.2)
     g.line(a,b+9,p[0],p[1]-4,'#d95022',1.6,'4 3')
     g.rect(a-22,b-13,44,25,'#ad431e',7)
     g.mid(a,b-1,hole,14,'#fff',600,true)
   }
 }
 g.add('</g>')
 if(large){
    s.sceneRegion={x,y,w,h,holes:sockets.map(h=>[h,...v.point(v.site(h,4.7))]),scale:v.scale,flavor}
    g.hit(x,y,w,h,'orbit',flavor==='hardware'?'Drag to rotate the assembly':'Drag to orbit or select a socket',8)
 }else g.hit(x,y,w,h,'go:build','Explore the board in 3D')
}
