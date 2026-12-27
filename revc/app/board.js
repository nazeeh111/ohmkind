function pinRole(p,i){
 if(p.kind==='V'||p.kind==='C'&&p.polar)return i?'Negative −':'Positive +'
 if(p.kind==='E')return ['Output +','Output −','Input +','Input −'][i]
 return 'Lead '+(i+1)
}
function activePart(w){return w.plan.pieces.find(p=>p.ref===pinName(w.selected))||w.plan.pieces[0]}
function cueFor(s){
 const w=s.w
 if(s.probes)return s.probeSites||[]
 if(!w||!['bench','inspect','repair','tour'].includes(s.page))return []
 if(s.page!=='bench'&&w.report?.finding==='healthy')return []
 const selected=w.selected
 const part=activePart(w),ks=pinsOf(part)
 const actual=w.placed[selected],want=w.plan.map[selected]
 return [...new Set([actual||want,...(actual&&actual!==want?[want]:[]),...ks.filter(k=>k!==selected).map(k=>w.placed[k]||w.plan.map[k])])].filter(Boolean).slice(0,4)
}
function boardStart(s){
 const h=s.w.placed[s.w.selected]||s.w.plan.map[s.w.selected],n=column(h)
 const sites=pinsOf(activePart(s.w)).map(k=>column(s.w.placed[k]||s.w.plan.map[k]))
 const choice=[4,1,7].find(j=>sites.every(v=>j<=v&&v<=j+5))
 return s.bank??choice??(n<=3?1:n<=9?4:7)
}
function drawBoard(g,s,x,y,w,h){
 const work=s.w,plan=work.plan,selected=work.selected
 const inspecting=s.page!=='bench',probes=s.probes,placed=work.placed
 const focus=placed[selected]||plan.map[selected],name=pinName(selected)
 const narrow=w<530
 const columns=narrow?6:12
 const start=narrow?boardStart(s):1
 const end=start+columns-1
 const ox=x+(narrow?8:20),oy=y+36,bw=w-(narrow?16:40),bh=h-70
 const inset=narrow?32:48,dx=(bw-inset*2)/columns,dy=(bh-52)/5
 const visible=site=>site&&column(site)>=start&&column(site)<=end
 const pt=site=>[ox+inset+(column(site)-start+.5)*dx,oy+32+(rowOf(site)+.5)*dy]
 const lit=cueFor(s),primary=lit[0],secondary=lit.slice(1)
 const active=activePart(work)
 const fault=work.currentContact?.leads?.length||work.conflict||work.report&&!['healthy','stale','unknown'].includes(work.report.finding)
 const lead=probes?C.blue:fault?C.bad:C.green
 const slot=Math.min(10,dx*.235,dy*.24)
 g.rect(ox+1,oy+5,bw,bh,'#b9c2bf',16,'#aab6b2',1)
 g.rect(ox,oy,bw,bh,'#f2f2ed',16,'#c2cbc6',1)
 g.line(ox+16,oy+2,ox+bw-16,oy+2,'#fff',1.5)
 for(const px of [ox+14,ox+bw-14])for(const py of [oy+15,oy+bh-14]){
    g.circle(px,py,4,'#e6e7e2','#b7c1bd',.8)
    g.line(px-2,py+2,px+2,py-2,'#99a49f',1.2)
 }
 for(let j=start;j<=end;j++){
   const px=pt('A'+j)[0],highlight=primary&&column(primary)===j,aux=secondary.some(h=>column(h)===j)
   g.mid(px,oy+18,j,13,highlight?lead:'#5b6969',highlight?600:500,true)
   g.rect(px-dx*.4,oy+31,dx*.8,dy*5+2,highlight?(fault?C.warm:'#d4eee4'):aux?'#e2e9e5':'#e6e8e2',8,highlight?lead:aux?'#adc6b9':'#d9ddd7',highlight?1.6:.7)
   g.line(px,oy+38,px,oy+dy*5+25,highlight?'#81b3a5':'#c3ccc6',1.3)
   for(let i=0;i<5;i++){
     const a=rows[i]+j,[u,v]=pt(a),hot=lit.includes(a),main=primary===a
     if(j===start)g.mid(ox+inset*.53,v,rows[i],13,main?lead:C.quiet,600,true)
     if(!narrow&&j===end)g.mid(ox+bw-inset*.53,v,rows[i],13,main?lead:C.quiet,600,true)
     g.rect(u-slot,v-slot,slot*2,slot*2,'#fefefa',4,'#c8cec8',.75)
     g.path('M'+(u-slot+1)+' '+(v+slot-2)+'v-'+(2*slot-4)+'l2-1h'+(slot*2-5)+'l-4 4H'+(u-slot+5)+'v'+(slot*2-9)+'Z','none',0,'#a4afa8')
     g.rect(u-slot*.58,v-slot*.58,slot*1.16,slot*1.16,'#253635',2)
     g.line(u-slot*.38,v+slot*.32,u-slot*.38,v-slot*.2,'#b59968',1.2)
     g.line(u+slot*.38,v+slot*.32,u+slot*.38,v-slot*.2,'#b59968',1.2)
     const offset=dx*.31
     if(main||hot)g.circle(u,v,slot+5,'none',main?lead:'#5a8780',main?2.4:1.2)
     g.circle(u+offset,v-9,hot?4:2.4,hot?'#db5728':'#c5cbc5',hot?'#fff6df':'#b1bcb4',hot?1.4:.5)
     if(s.page!=='tour')g.hit(u-dx*.49,v-dy*.49,dx*.98,dy*.98,'socket:'+a,'Socket '+a+(main?' · target':'')+(Object.values(placed).includes(a)?' · occupied':''),6)
   }
 }
 // Draw only inserted components plus a ghost of the next choice. Keep actual endpoints visible.
 const items=plan.pieces.filter(p=>p.ref!==name).concat(active)
 for(const p of items){
    const ks=pinsOf(p),real=ks.map(k=>placed[k]),ghost=real.some(h=>!h)
    if(ghost&&(inspecting||p.ref!==name||s.live)&&real.every(h=>!h))continue
    if(!real.length)continue
    const hs=ks.map((k,i)=>real[i]||((!inspecting&&!s.live&&p.ref===name)?plan.map[k]:null))
    const coords=hs.map(site=>site?pt(site):null)
    const color=p.ref===name?lead:'#596968'
    if(p.kind==='V'){
       if(probes)continue
       coords.forEach((q,i)=>{
          if(!q||!visible(hs[i]))return
          const [u,v]=q,toTop=rowOf(hs[i])<2,ex=u+(i?1:-1)*dx*.49,ey=toTop?oy-15:oy+bh+20
          const col=i===0?'#b64539':'#25333c'
          const d='M'+u+' '+v+' Q'+ex+' '+v+' '+ex+' '+(v+(toTop?-12:12))+' V'+ey
          g.path(d,col,real[i]?4:2,'none',real[i]?'':'4 5')
          g.circle(ex,ey,10,col);g.mid(ex,ey,i===0?'+':'−',14,'white',600)
       })
    }else if(p.kind==='E'){
       const points=coords.filter((q,i)=>q&&visible(hs[i]))
       if(!points.length)continue
       const u=points.reduce((a,b)=>a+b[0],0)/points.length,v=Math.max(...points.map(a=>a[1]))
       for(let q of points)g.line(...q,u,v,color,2)
       partArt(g,p,u,v,narrow?.58:.72,0,ghost)
    }else if(coords.every(Boolean)&&hs.some(visible)){
       const [a,b]=coords,theta=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI
       const cut=h=>[Math.min(ox+bw-8,Math.max(ox+8,h[0])),h[1]]
       const [u,v]=cut(a),[j,l]=cut(b),len=Math.hypot(j-u,l-v)
       const mx=(j+u)/2,my=(v+l)/2
       if(p.kind==='W'){
          const cy=Math.max(oy+14,my-42)
          g.path('M'+u+' '+v+' Q'+mx+' '+cy+' '+j+' '+l,'#1c7360',4,'none',ghost?'6 4':'')
       }else{
          if(!ghost)g.line(u,v+2,j,l+2,'#b1bcb7',4)
          g.line(u,v,j,l,ghost?lead:'#596568',ghost?2.2:4,ghost?'5 4':'')
          if(!ghost)g.line(u,v-1,j,l-1,'#a2aaab',1.5)
          if(hs.every(visible))partArt(g,p,mx,my,Math.min(.95,len/(p.kind==='C'?78:106)),theta,ghost)
       }
    }
    real.forEach((site,i)=>{
      if(!site||!visible(site))return
      const [u,v]=pt(site)
      g.circle(u,v,6,(work.report?.graph||work.currentContact?.graph)?.status[ks[i]]?.state==='poor'?C.bad:'#45524f','#f3f5ed',1.1)
      g.circle(u,v,2.7,'#d5dcd5')
    })
 }
 if(!probes&&work.report?.finding==='short'){
   const links=work.report.graph.conductors
   for(const [j,k] of links){
     const a='C'+j,b='C'+k
     if(!visible(a)||!visible(b))continue
     const [u,v]=pt(a),[p,q]=pt(b)
     g.path('M'+u+' '+v+'L'+p+' '+q,C.bad,3,'none','5 4')
     g.circle(u,v,6,C.bad,'white',1.5);g.circle(p,q,6,C.bad,'white',1.5)
     g.rect((u+p)/2-28,v-11,56,22,C.bad,6);g.mid((u+p)/2,v,'Bridge',11,'white',600)
   }
 }
 // Selected lead and probe callouts outside the socket hit areas.
 if(primary&&visible(primary)){
    const [u,v]=pt(primary),up=rowOf(primary)<=2
    const targetY=up?oy-15:oy+bh+20,shift=dx*.46*(active.kind==='V'?(pinNo(selected)===0?1:-1):column(primary)>6?-1:1)
    const label=probes?'CH1 '+primary:primary
    const cx=Math.max(ox+26,Math.min(ox+bw-26,u+shift))
    g.path('M'+(u+Math.sign(shift)*10)+' '+(v+(up?-10:10))+' L'+cx+' '+(v+(up?-22:22))+' V'+(targetY+(up?13:-13)),lead,1.5,'none','3 4')
    g.rect(cx-(probes?35:23),targetY-13,probes?70:46,26,lead,7)
    g.mid(cx,targetY,label,13,'white',600,true)
 }
 if(probes)secondary.forEach((a,i)=>{
    if(!visible(a))return
    const [u,v]=pt(a),cy=i?oy-15:oy+bh+20
    const tx=Math.max(ox+35,Math.min(ox+bw-35,u+(i?28:0)))
    g.line(u,v,tx,cy,C.blue,1.5,'3 4');g.rect(tx-34,cy-12,68,24,C.blue,7);g.mid(tx,cy,(i?'REF ':'CH2 ')+a,12,'white',550,true)
 })
}
