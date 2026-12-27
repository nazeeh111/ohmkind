function symbol(g,p,cx,cy,theta,size,color){
 g.add('<g transform="translate('+cx+' '+cy+') rotate('+theta+') scale('+size+')">')
 g.rect(-29,-20,58,40,'white',4)
 if(p.kind==='R'){
   g.path('M-30 0h6l4 -7 8 14 8 -14 8 14 8 -14 8 14 4 -7h6',color,2.4)
 }else if(p.kind==='V'){
   g.line(-30,0,30,0,color,2)
   g.circle(0,0,17,'white',color,2.2);g.mid(-8,0,'+',14,color,600);g.line(8,-4,8,4,color,1.6)
 }else if(p.kind==='C'){
   g.path('M-30 0h25m0 -14v28M5 -14v28m0 -14h25',color,2.3)
   if(p.polar!==false)g.mid(-14,-9,'+',12,color,600)
 }else if(p.kind==='L')g.path('M-30 0h6a6 8 0 0 1 12 0a6 8 0 0 1 12 0a6 8 0 0 1 12 0a6 8 0 0 1 12 0h6',color,2.2)
 else if(p.kind==='E'){
   g.line(-30,0,30,0,color,2)
   g.path('M-21 -18v36L22 0Z',color,2.2,'white');g.mid(-10,-6,'+',11,color,600);g.mid(-10,8,'−',11,color,600)
 }else g.line(-30,0,30,0,color,2.2)
 g.add('</g>')
}
function drawSchematic(g,s,x,y,w,h){
 const work=s.w,d=work.d,focus=activePart(work)
 const non=d.nets.filter(n=>n!=='0'),v=d.parts.find(p=>p.kind==='V')
 const order=[]
 let first=v?.nets[0]||non[0]
 const ends=p=>p.kind==='E'?[p.nets[2],p.nets[0]]:p.nets.slice(0,2)
 while(order.length<non.length){
    order.push(first)
    first=d.parts.map(ends).filter(ns=>ns.includes(first)).flat().find(t=>t!=='0'&&!order.includes(t))||non.find(n=>!order.includes(n))
 }
 let edges=d.parts.map(p=>({p,ns:ends(p)})),branches=edges.filter(e=>!e.ns.includes('0'))
 const simple=edges.every(e=>e.p.kind!=='E'||e.p.nets[3]==='0'&&e.p.nets[1]==='0')&&edges.length<=7&&non.length<=4&&branches.every(({ns:[a,b]})=>Math.abs(order.indexOf(b)-order.indexOf(a))===1)
   &&new Set(edges.map(e=>e.ns.slice().sort().join(','))).size===edges.length
   &&(w>510||order.length<=2&&w>304)
 if(s.asBuilt){drawAsBuilt(g,s,x,y,w,h);return}
 if(!simple){
   const data=s.asBuilt?work.report?.graph:null
   const list=work.plan.pieces
   const perPage=Math.max(1,Math.floor(h/42)),maxPage=Math.ceil(list.length/perPage)
   const pg=Math.min(s.symPage||0,maxPage-1)
   list.slice(pg*perPage,(pg+1)*perPage).forEach((p,i)=>{
      const yy=y+i*42+20,fg=focus.ref===p.ref?C.green:C.ink
      if(p===focus)g.rect(x,yy-18,w,36,C.pale,6)
      symbol(g,p,x+28,yy,0,.65,fg)
      g.label(x+60,yy+5,p.ref,14,fg,600)
      const labels=p.nets.map((n,j)=>{
        const k=tagKey(p.ref,j)
        if(!s.asBuilt)return printableNet(n)
        if(data?.nodes[k]!=null)return data.full?'N'+data.nodes[k]:'S'+column(site)
        if(data?.status[k]?.state==='poor')return 'Poor'
        return work.placed[k]?work.placed[k]+' ?':'Open'
      })
      g.label(x+w-10,yy+4,ellipsis(labels.join(' — '),w-122,13),13,fg,450,'end')
      g.hit(x,yy-18,w,36,'part:'+p.ref,p.ref+' '+labels.join(', '))
   })
   if(maxPage>1)g.button(x+w-118,y+h+3,118,30,'sym-page','More '+(pg+1)+' / '+maxPage,'link','','right')
   return
 }
 const left=x+Math.min(w/5,68),right=x+w-Math.min(w/5,90)
 const px=n=>left+Math.max(order.indexOf(n),0)*(right-left)/Math.max(order.length-1,1)
 const top=y+42,base=y+h-16,mid=(top+base)/2
 const ground=edges.filter(e=>e.ns.includes('0')).map(e=>px(e.ns.find(n=>n!=='0')))
 if(ground.length){
   const lo=Math.min(...ground),hi=Math.max(...ground)
   g.line(lo,base,hi,base,C.quiet,1.8)
   const tx=(lo+hi)/2
   g.path('M'+tx+' '+base+'v5m-9 0h18m-15 4h12m-9 4h6',C.quiet,1.6)
 }
 for(const {p,ns:[a,b]} of edges){
    const on=p.ref===focus.ref,fg=on?C.green:C.quiet,wire=on?C.teal:'#6c8181',z=on?2.6:1.8
    if(a==='0'||b==='0'){
       const xx=px(a==='0'?b:a)
       g.line(xx,top,xx,base,wire,z)
       const sc=Math.min(1,(base-top)/65)
       symbol(g,p,xx,mid,a==='0'?-90:90,sc,fg)
       const anchor=xx>right-3&&w<460?'end':'start',sx=xx+(anchor==='start'?26:-24)
       g.label(sx,mid-2,p.ref,13,fg,600,anchor);g.label(sx,mid+15,partValue(p),12,C.quiet,400,anchor)
       if(s.page!=='tour')g.hit(xx-20,mid-25,40,50,'part:'+p.ref,'Select '+p.ref)
    }else{
       const aX=px(a),bX=px(b),u=(aX+bX)/2
       g.line(aX,top,bX,top,wire,z)
       symbol(g,p,u,top,aX>bX?180:0,Math.min(1,Math.abs(bX-aX)/100),fg)
       g.mid(u,top-24,p.ref+'  '+partValue(p),12,fg,550)
       if(s.page!=='tour')g.hit(u-40,top-35,80,60,'part:'+p.ref,'Select '+p.ref)
    }
 }
 order.forEach(n=>{
    const xx=px(n),on=focus.nets.includes(n)
    g.circle(xx,top,on?4.5:3.5,on?C.green:C.quiet)
    g.mid(xx,top-22,ellipsis(n.toUpperCase(),Math.max(50,w/8),11),11,on?C.green:C.quiet,550,true)
 })
}
function plot(g,x,y,w,h,base,observed,band,mode,dt=50e-6){
 const step=mode==='step',unit=step?'V':mode==='db'?'dBV':'°'
 const series=base[mode],o=observed?.[mode],b=band?.[mode]
 const samples=[...series,...(o||[]),...(b?.flat()||[])]
 const min=Math.min(...samples),max=Math.max(...samples),range=Math.max(.001,max-min)
 const size=range>10?0:range>1?1:range>.01?2:4
 const margin=57,W=w-margin-28,H=h-30,tx=x+margin
 const axis=j=>step?j/(series.length-1):Math.log10(tones[j]/10)/3
 const X=j=>tx+W*axis(j),Y=v=>y+(max-v)/range*H
 const path=a=>a.map((v,i)=>(i?'L':'M')+X(i)+' '+Y(v)).join(' ')
 for(let i=0;i<=4;i++){
   const py=y+i*H/4
   g.line(tx,py,tx+W,py,C.line)
   g.label(tx-9,py+4,Number((max-i*range/4).toFixed(size)).toFixed(size),11.5,C.quiet,450,'end',true)
 }
 const ticks=step?(w>500?[0,9,19,29,39,49,59]:[0,19,39,59]):(w>500?[0,1,2,3,4,5,6]:[0,2,4,6])
 ticks.forEach(j=>g.mid(X(j),y+H+18,step?String(+((j+1)*dt*1000).toFixed(2))+' ms':(tones[j]>=1000?tones[j]/1000+'k':tones[j])+' Hz',11,C.quiet,450,true))
 if(b){
   g.path(path(b.map(p=>p[0]))+' '+b.map((v,i)=>'L'+X(i)+' '+Y(v[1])).reverse().join(' ')+'Z','none',0,'#dce9e6')
 }
 g.path(path(series),'#456b72',1.8,'none','5 4')
 if(o){
   g.path(path(o),C.green,2.6)
   o.forEach((v,j)=>{
      if(step&&j%5!==0&&j!==o.length-1)return
      const fail=b&&(v<b[j][0]||v>b[j][1])
      g.circle(X(j),Y(v),step?2.7:4,fail?'#bc561c':C.green,'white',1)
   })
 }
 g.label(x,y-14,unit,12,C.quiet,500)
}
// Derived solely from observed pins. Nets are physical strip groups, never filled from the design.
function drawAsBuilt(g,s,x,y,w,h){
 const {w:work}=s,data=work.report?.graph||work.currentContact?.graph,parts=work.plan.pieces,focus=activePart(work)
 const pg=Math.min(s.symPage||0,Math.ceil(parts.length/4)-1),narrow=w<410
 const label=(k)=>{
   const site=data?.leads[k]||work.placed[k]
   if(!site)return 'Absent'
   if(data?.status[k]?.state==='poor')return 'Poor'
   if(data?.nodes[k]!=null)return data.full?'N'+data.nodes[k]:'S'+column(site)
   return site+' ?'
 }
 const list=parts.slice(pg*4,pg*4+4)
 list.forEach((p,i)=>{
    const yy=y+22+42*i,active=focus.ref===p.ref,fg=active?C.green:C.quiet
    const keys=pinsOf(p)
    const cx=x+w/2
    if(active)g.rect(x,yy-19,w,38,C.pale,7)
    const dx=Math.min(120,w*.255)
    if(keys.length===2){
      const [a,b]=keys.map(label)
      for(const [l,sign] of [[a,-1],[b,1]]){
        const confirmed=/^N\d+$/.test(l)
        g.line(cx+sign*20,yy,cx+sign*dx,yy,confirmed?fg:C.edge,1.8,confirmed?'':'4 4')
        g.circle(cx+sign*dx,yy,3.5,confirmed?fg:C.edge)
        g.label(cx+sign*(dx+9),yy+4,l,12,l==='Poor'?C.bad:fg,500,sign===1?'start':'end',true)
      }
      symbol(g,p,cx,yy,0,.54,fg)
      g.mid(cx,yy-12,p.ref,11,fg,600)
    }else{
      g.mid(cx,yy,p.ref+'  ·  '+keys.map(label).join(' / '),12,fg)
    }
    if(s.page!=='tour')g.hit(x,yy-19,w,38,'part:'+p.ref,'Select '+p.ref+' '+keys.map(label).join(' to '))
 })
 if(parts.length>4)g.button(x+w-118,y+h+3,118,30,'sym-page','More '+(pg+1)+' / '+Math.ceil(parts.length/4),'link','','right')
}
