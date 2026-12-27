// Orthographic model in board millimetres. The diagram uses the routed segments,
// drill positions and square clearances from the same immutable card as the files.
function drawBoardF(g,b,options,x,y,w,h){
 const {yaw,tilt}=options.view,flat=options.face==='top',lift=flat?0:clip(options.lift??(options.exploded?5:0),0,5)
 const a=flat?0:yaw*Math.PI/180,t=flat?Math.PI/2:tilt*Math.PI/180
 const ca=Math.cos(a),sa=Math.sin(a),ct=Math.cos(t),st=Math.sin(t)
 const W=mmF(b.w),H=mmF(b.h),pad=flat?32:24,maxH=flat?0:10+lift+1.6
 const scale=Math.min((w-pad*2)/(Math.abs(ca)*W+Math.abs(sa)*H),(h-pad*2)/((Math.abs(ca)*H+Math.abs(sa)*W)*st+maxH*ct))
 const ax=x+w/2,ay=y+h/2+(maxH/2-1.6)*ct*scale
 function point(u,v,z=0){
    const A=u-W/2,B=v-H/2
    return [+(ax+scale*(A*ca-B*sa)).toFixed(2),+(ay+scale*((A*sa+B*ca)*st-z*ct)).toFixed(2)]
 }
 const color='#103f3a',inner='#2c7564',silver='#d7dcd1',edge='#1c4044'
 function polygon(pts,fill,line=edge,sz=1){
    g.path('M'+pts.map(p=>point(...p).join(' ')).join('L')+'Z',line,sz,fill)
 }
 function seg(a,b,ink,n=1,dash=''){g.line(...point(...a),...point(...b),ink,n,dash)}
 function box(u,v,z,X,Y,Z,top,front,side,outline=edge){
    const q=u-X/2,p=u+X/2,r=v-Y/2,s=v+Y/2,zd=z+Z
    const nearX=sa>0?p:q,nearY=ca>0?s:r
    polygon([[q,nearY,z],[p,nearY,z],[p,nearY,zd],[q,nearY,zd]],front,outline)
    polygon([[nearX,r,z],[nearX,s,z],[nearX,s,zd],[nearX,r,zd]],side,outline)
    polygon([[q,r,zd],[q,s,zd],[p,s,zd],[p,r,zd]],top,outline)
 }
 const ellipse=(u,v,z,r,ink,border='none',n=1)=>{
    const [a,b]=point(u,v,z);ellipseE(g,a,b,r*scale,r*scale*st,ink,border,n)
 }
 const rings=(u,v,z,R,height,fill,top)=>{
    const [a,b]=point(u,v,z),r=R*scale,k=R*scale*st
    const h0=scale*ct*height
    ellipse(u,v,z,R,fill,edge,1.4)
    g.rect(a-r,b-h0,2*r,h0+.4,fill)
    g.line(a-r,b-h0,a-r,b,edge,1.4);g.line(a+r,b-h0,a+r,b,edge,1.4)
    if(h0>4)g.line(a+r*.5,b-h0,a+r*.5,b,'#9ebfb9',r*.33)
    ellipse(u,v,z+height,R,top,edge,1.6)
 }
 const picks=[]
 let selected=null
 stageE(g,x,y,w,h)
 g.rect(x,y,w,h,'#e8eeea')
 for(let i=x+14;i<x+w;i+=19)for(let j=y+14;j<y+h;j+=19)g.circle(i,j,.85,'#c4d5cd')
 if(!flat){
    const ground=[[0,0,-2.2],[W,0,-2.2],[W,H,-2.2],[0,H,-2.2]]
    polygon(ground,'#c0ccc2','none',0)
 }
 box(W/2,H/2,-1.6,W,H,1.6,inner,'#19493e','#0c5148',color)
 for(const side of [1,0]){
    if((side===1&&options.layer==='front')||(side===0&&options.layer==='back'))continue
    for(const t of b.tracks)if(t.side===side){
       const start=[mmF(t.x1),mmF(t.y1)],end=[mmF(t.x2),mmF(t.y2)]
       if(!side&&options.lane!=null&&t.net.startsWith(addressF(options.lane)+'_'))
           seg(start,end,'#b9fce2',Math.max(4,(trackF+.52)*scale))
       seg(start,end,color,Math.max(3,(trackF+.24)*scale))
       seg(start,end,side?'#8ac6e5':'#ffcb78',Math.max(1.9,t.width*scale),side&&options.layer==='both'?'6 3':'')
    }
 }
 for(const p of b.pads){
    const u=mmF(p.x),v=mmF(p.y)
    ellipse(u,v,.01,.96,'#194438')
    ellipse(u,v,.02,padF/2,'#fcd181')
    ellipse(u,v,.04,holeF/2,'#10252c')
 }
 function depth(p){return p.mx*sa+p.my*ca}
 for(const p of [...b.parts].sort((a,b)=>depth(a)-depth(b))){
    const x0=mmF(p.x),y0=mmF(p.y),u=mmF(p.mx),v=mmF(p.my),w0=mmF(p.w),h0=mmF(p.h),sel=p.ref===options.ref
    if(sel||flat||options.lane===p.i&&options.ref){
       const z=.07
       const pts=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([a,b])=>point(u+a*w0/2,v+b*h0/2,z))
       g.path('M'+pts.map(p=>p.join(' ')).join('L'),sel?'#ffffba':options.lane===p.i?'#9bffe1':'#c4ead2',sel?2.8:options.lane===p.i?1.7:1,'none',sel?'':'3 3')
    }
    const top=p.type==='capacitor'?10:p.type==='resistor'?2.5:8.5
    const [cx,cy]=point(u,v,flat?0:lift+top/2)
    picks.push({ref:p.ref,cx,cy,r:Math.max(16,scale*2.9)})
    if(flat){
       g.mid(cx,point(u,v-h0/2-1.2)[1],p.ref,clip(scale*1.1,10,15),'#fffce8',600,true)
       const [dx,dy]=point(x0-1.39,y0)
       g.circle(dx,dy,Math.max(1.4,scale*.19),'#fdf2c6')
       continue
    }
    if(lift){
       for(let pad of p.pads){
          const u=mmF(pad.x),v=mmF(pad.y)
          seg([u,v,.04],[u,v,lift+.55],'#163e3c',Math.max(2.4,.56*scale))
          seg([u,v,.04],[u,v,lift+.55],p.type==='header'?'#e9bb68':silver,Math.max(1.3,.39*scale))
       }
    }
    if(p.type==='header'){
       box(u,v,lift,2.54,5.08,2.6,'#425452','#283b3c','#172e30')
       for(let pin of p.pads){
          const uu=mmF(pin.x),vv=mmF(pin.y)
          box(uu,vv,lift+2.6,.63,.63,5.9,'#ffe3a1','#dfae60','#a5783f','#715e39')
       }
    }else if(p.type==='capacitor'){
       const z=lift+10
       rings(u,v,lift,2.5,10,p.i?'#295678':'#164858','#c3dfd6')
       ellipse(u,v,z,1.99,'#a7c4bf','#edf6ed',1)
       for(let i=0;i<3;i++){
          const t=i*2*Math.PI/3
          seg([u,v,z],[u+Math.cos(t)*1.75,v+Math.sin(t)*1.75,z],'#647873',1.35)
       }
       if(p.detail.includes('positive')){
          const pad=p.pads[1]
          seg([u-.65,mmF(pad.y),z],[u+.65,mmF(pad.y),z],'#284753',2.4)
       }
    }else{
       for(const pin of p.pads){
          const u0=mmF(pin.x)
          seg([u0,v,lift],[u0,v,lift+1.2],silver,scale*.43)
          seg([u0,v,lift+1.2],[u,v,lift+1.2],silver,scale*.43)
       }
       const A=point(u-1.98,v,lift+1.23),B=point(u+1.98,v,lift+1.23)
       g.line(...A,...B,'#5b4937',2.6*scale)
       g.line(...A,...B,'#f1d5a0',2.44*scale)
       const colors=['#6c4322','#1e282a','#a94236','#72462f']
       const value=options.d?.lanes[p.i].r||10000
       const exponent=Math.floor(Math.log10(value))-1,digits=Math.round(value/10**exponent)
       const scales=['#172321','#72462f','#ad3d35','#e57738','#ffda64','#439868','#395b99','#674388','#888a8a','#fcfdeb']
       colors.splice(0,3,scales[Math.floor(digits/10)],scales[digits%10],scales[exponent])
       // Body stripes are diagrammatic. Draw only values represented exactly.
       if(digits*10**exponent===value&&digits<=99){
          const dir=Math.atan2(B[1]-A[1],B[0]-A[0])+Math.PI/2
          for(const [i,col] of colors.entries()){
             const [a,b]=point(u+[-1.7,-.65,.45,1.83][i],v,lift+1.23)
             const dx=Math.cos(dir)*scale,dy=Math.sin(dir)*scale
             g.line(a-dx,b-dy,a+dx,b+dy,col,Math.max(1,scale*.37))
          }
       }
    }
    if(sel){
       const pts=[]
       for(const z of [lift-.2,lift+top+.24]){
          if(p.type==='capacitor'){
             for(let j=0;j<28;j++)pts.push(point(u+2.74*Math.cos(Math.PI*j/14),v+2.74*Math.sin(Math.PI*j/14),z))
          }else{
             const radius=p.type==='resistor'?3.52:w0/2+.23
             for(const a of [-1,1])for(const b of [-1,1])pts.push(point(u+a*radius,v+b*(h0/2+.21),z))
          }
       }
       selected=[pts,p.ref]
    }
 }
 if(selected)markPartF(g,...selected,[x,y,w,h])
 endE(g)
 return picks
}
function printCardF(d,b){
 const g=new Canvas(740),h=580
 drawBoardF(g,b,{view:{yaw:0,tilt:90},layer:'both',face:'top',d},0,0,740,h)
 return g.svg(h,true)
}
function cardPageF(g,s,z,y){
 const f=s.e.product,d=f.d,t=toneF,b=boardForF(f),p=b.parts.find(q=>q.ref===f.ref)
 return splitF(g,z,y,(x,y,w)=>{
    y=tabsBarF(g,x,y,w,[['f-face:3d','3D','cube'],['f-face:top','Top'],['f-explode',f.exploded&&f.face==='3d'?'Assemble':'Lift parts']],'f-face:'+f.face)+9
    const h=clip(w*.68,306,528)
    const refs=drawBoardF(g,b,{...f,d},x,y,w,h)
    s.sceneRegion={refs}
    g.hit(x,y,w,h,'orbit','Select a part on the board. Drag to rotate in 3D. Arrow keys rotate.',12)
    y+=h+9
    if(f.face==='3d'){
       buttonF(g,x,y,46,'f-turn:-25','','normal','leftF','Turn left')
       g.mid(x+w/2,y+22,'Drag to rotate',14,t.muted,500)
       buttonF(g,x+w-46,y,46,'f-turn:25','','normal','arrowF','Turn right')
       y+=48
    }
    y=tabsBarF(g,x,y,w,[['f-layer:both','Both'],['f-layer:front','Front'],['f-layer:back','Back']],'f-layer:'+f.layer)
    y=teeF(g,x,y+7,w,f.face==='3d'&&f.exploded?'Lifted view. The extended leads show where each pin lands. Gold traces are on the front, blue on the back.':'Gold for front traces, blue for rear. Both are shown from above. Pin 1 has a dot in Top view.',14,400,t.muted)+14
    y=statLineF(g,x,y,w,'Board size',mmF(b.w)+' × '+mmF(b.h)+' mm')
    y=statLineF(g,x,y,w,'Trace length',b.length+' mm')
    return statLineF(g,x,y,w,'Estimated parts only','$'+b.cost.toFixed(2))
 },(x,y,w)=>{
    y=routeStripF(g,f,x,y,w)
    y=titleBarF(g,x,y,w,'Move a part','0.635 mm step')
    for(let i=0;i<d.lanes.length;i++)y=tabsBarF(g,x,y,w,b.parts.filter(q=>q.i===i).map(q=>['f-part:'+q.ref,q.ref,'',q.ref+' '+q.value]),'f-part:'+f.ref)+4
    y=teeF(g,x,y+9,w,p.ref+' · '+p.value,16,600)+4
    y=teeF(g,x,y,w,p.detail,14,400,t.muted)+4
    y=statLineF(g,x,y,w,'Pin 1 → 2',p.pads[0].net+' → '+p.pads[1].net)
    if(!p.locked)y=tabsBarF(g,x,y,w,[['f-move:-1:0','←','','Move left'],['f-move:0:-1','↑','','Move up'],['f-move:0:1','↓','','Move down'],['f-move:1:0','→','','Move right']])+3
    y=actionButtonF(g,x,y,w,'f-lock',p.locked?'Unlock '+p.ref:'Lock '+p.ref,'quiet','lock')+5
    y=noteF(g,x,y,w,b.passed?'Draft routes connected':'Review the routing',b.issues[0]||'Grid checks cover copper and estimated body spacing. Confirm packages and actual fit.',b.passed?'plain':'bad')+10
    y=actionButtonF(g,x,y,w,'f-route','Find shorter routes','normal','pcbF')
    y=actionButtonF(g,x,y,w,'f-size:'+(d.size==='small'?'wide':'small'),'Try '+(d.size==='small'?'a wider card':'a smaller card'),'link')
    y=ruleLineF(g,x,y,w,9)
    y=actionButtonF(g,x,y,w,'f-test','Check this revision','main','testsF')
    return actionButtonF(g,x,y,w,'f-page:files','Parts and CAD files','link','folder')
 })
}

// The outline encloses the projected body, including both faces at high tilt.
// A label uses the same projected location as hit testing.
function markPartF(g,points,label,frame){
 const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
 const edge=pts=>{
    const hull=[]
    for(let p of pts){
       while(hull.length>1&&turn(hull.at(-2),hull.at(-1),p)<=0)hull.pop()
       hull.push(p)
    }
    return hull.slice(0,-1)
 }
 const ordered=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 const line=path3([...edge(ordered),...edge(ordered.slice().reverse())])
 g.path(line,'#093938',5.5);g.path(line,'#ffdc77',3)
 const [x,y,w,h]=frame
 const top=points.reduce((old,p)=>p[1]<old[1]?p:old)
 const ax=clip(top[0],x+32,x+w-32),ay=top[1]>y+42?top[1]-21:clip(Math.max(...points.map(p=>p[1]))+25,y+17,y+h-18)
 const end=ay>top[1]?points.reduce((p,q)=>q[1]>p[1]?q:p):top
 g.line(ax,ay,end[0],end[1],'#123834',2.5)
 g.rect(ax-22,ay-13,44,26,'#123834',7,'#ffdc77',1.65)
 g.mid(ax,ay,label,14,'#fff7cc',600,true)
}
