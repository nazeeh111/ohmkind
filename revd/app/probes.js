// Network values are sampled before the probe guard. The main scope follows the loaded input.
const netCache=new Map()
function networkTrace(d,kind,hz,windows,span=null){
 const k=stableKey([d.normalized,d.out,kind,hz,windows,span])
 if(netCache.has(k))return netCache.get(k)
 const sys=loadedModel(d),r=responseD(d,kind,hz,windows,span),names=sys.m.names
 requireBG(r.time,'Choose step, pulse or sine for instantaneous values.')
 const dt=r.span/180,snapshots=[zeros(sys.m.n)]
 if(kind==='step'){
   const tick=transitionD(sys,dt,1024,true)
   for(let i=0;i<180;i++)snapshots.push(tick(1))
 }else{
   const stim=kind==='pulse'?(t=>t*hz%1<.5?1:0):(t=>.5+.5*Math.sin(2*pi*t*hz))
   runSeries(sys,dt,180,8,stim,vector=>snapshots.push(vector.slice()))
 }
 const rows=r.x.map((t,i)=>{
    const vector=snapshots[i],prior=snapshots[i-1]||vector
    const read=(n,v=vector)=>n==='0'?0:v[names.indexOf(n)]
    const nodes=Object.fromEntries(d.nets.map(n=>[n,read(n)])),parts={}
    let branch=names.length
    for(let p of d.parts){
       const [a,b]=p.nets,v=read(a)-read(b)
       let current
       if(p.kind==='R')current=v/p.value
       if(p.kind==='C')current=p.value*(v-read(a,prior)+read(b,prior))/dt
       if(['V','E','L'].includes(p.kind))current=vector[branch++]
       const energy=p.kind==='C'?.5*p.value*v*v:p.kind==='L'?.5*p.value*current*current:null
       parts[p.ref]={v,current,energy,power:p.kind==='C'?null:current*v,mean:p.kind==='C'}
    }
    return {t,nodes,parts,measured:vector[sys.targets[d.out]]}
 })
 const record={rows,r}
 if(netCache.size>=10)netCache.delete(netCache.keys().next().value)
 netCache.set(k,record);return record
}
function instantD(s){
 const z=networkTrace(s.w.d,s.mode,s.hz,s.window,stepSpan(s))
 return z.rows[Math.round(s.cursor*(z.rows.length-1))]
}
function netCSV(s){
 const z=networkTrace(s.w.d,s.mode,s.hz,s.window,stepSpan(s)),parts=s.w.d.parts,ns=s.w.d.nets
 const titles=['seconds',...ns.map(n=>'V_'+n),'scope_V',...parts.flatMap(p=>[p.ref+'_drop_V',p.ref+(p.kind==='C'?'_average_A':'_A')])]
 return [titles.join(','),...z.rows.map(q=>[q.t,...Object.values(ns.map(n=>q.nodes[n])),q.measured,...parts.flatMap(p=>[q.parts[p.ref].v,q.parts[p.ref].current])].join(','))].join('\n')+'\n'
}
function probesPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<940,side=n?w:345,left=n?w:w-side-15,x=n?m:m+left+15
 const t=sectionTitle(g,s,m,y,w,'Signal explorer','Drag the time cursor or press Play. The node voltages, currents and stored energy all follow the same simulation.',true)
 let z,row,problem
 try{z=networkTrace(s.w.d,s.mode,s.hz,s.window,stepSpan(s));row=instantD(s)}catch(e){problem=e.message}
 if(!row){
    card(g,m,t,w,190);g.para(m+20,t+36,w-40,problem,15,22)
    act(g,m+20,t+110,Math.min(w-40,212),40,'kit:passive','Try a working filter','primary')
    return t+190
 }
 const d=s.w.d
 const trace=s.netProbe&&d.nets.includes(s.netProbe)?s.netProbe:d.out
 const q={...z.r,y:z.rows.map(p=>p.nodes[trace])}
 const other=s.overlayNet&&s.overlayNet!==trace&&d.nets.includes(s.overlayNet)?z.rows.map(p=>p.nodes[s.overlayNet]):null
 const h=scopeD(g,s,m,t,left,q,{title:'Node voltages',labels:['Input',trace],entries:SEG.slice(0,3),h:left<640?308:300,extra:other,extraLabel:'Dashed = '+s.overlayNet})
 const py=t+h+13
 act(g,m,py,96,39,'play',s.playing?'Pause':'Play','primary',s.playing?'pause':'play')
 act(g,m+104,py,65,39,'tick','Step','normal')
 act(g,m+178,py,Math.min(left-178,116),39,'restart','Reset','normal')
 if(left>520)act(g,m+left-177,py,177,39,'go:lab','Sweep a part','mint','graph')
 const title=left>520?'Select a part to edit it':'Component values'
 const start=py+55,narrow=left<560
 const ph=119+d.parts.length*(narrow?71:49)
 card(g,m,start,left,ph)
 g.label(m+18,start+32,title,16,D.ink,600)
 g.label(m+left-18,start+31,si(row.t,'s'),13,D.accent,550,'end',true)
 const cw=left-36,dx=m+18
 const align=[0,.37,.66,1]
 if(!narrow)['Component','Drop','Current','Energy or power'].forEach((v,i)=>g.label(dx+cw*align[i],start+66,v,12,D.quiet,500,i?'end':'start'))
 d.parts.forEach((p,j)=>{
   const curr=row.parts[p.ref],yy=start+(narrow?50:78)+j*(narrow?71:49)
   const info=[p.ref+'  '+partValue(p),si(curr.v,'V'),si(curr.current,'A')+(curr.mean?' *':''),curr.energy==null?si(curr.power,'W'):si(curr.energy,'J')]
   divider(g,dx,yy,cw)
   if(narrow){
     g.label(dx,yy+22,ellipsis(info[0],cw-96,14),14,D.accent,600)
     g.label(dx+cw,yy+22,info[1],14,D.ink,500,'end')
     g.label(dx,yy+49,info[2],13,D.ink,500);g.label(dx+cw,yy+49,info[3],13,D.ink,500,'end')
   }else info.forEach((q,i)=>g.label(dx+cw*align[i],yy+30,ellipsis(q,cw*[.23,.135,.24,.28][i],13),13,i?D.ink:D.accent,550,i?'end':'start',i>0))
   g.hit(dx,yy,cw,narrow?68:47,'spec-part:'+p.ref,'Edit '+info.join(', '))
 })
 const foot=g.para(dx,start+ph+27,cw,'Current is positive from pin 1 to pin 2. * Capacitor current is the average over the preceding interval. Negative power means the part delivers power.',13,18,D.quiet)
 const b=n?foot+16:t
 const a=x+18,sw=side-36,nh=183+d.nets.length*49
 card(g,x,b,side,nh)
 g.label(a,b+32,'Probe a node',17,D.ink,600)
 g.para(a,b+60,sw,'Select a name for the main trace. Pin a second node to compare.',13,18,D.quiet)
 d.nets.forEach((net,i)=>{
    const yy=b+111+49*i
    act(g,a,yy,sw-46,39,'probe-node:'+i,printableNet(net)+'   /   '+si(row.nodes[net],'V'),trace===net?'mint':'normal','probe')
    act(g,a+sw-39,yy,39,39,'overlay-node:'+i,'',s.overlayNet===net?'mint':'tile','pin','','Compare '+printableNet(net))
 })
 act(g,a,b+nh-59,sw,41,'file:nodes','Download all nodes','normal','save')
 const b2=b+nh+13,ex='At the circuit node '+d.out+' the voltage is '+si(row.nodes[d.out],'V',5)+'. The buffered input sees '+si(row.measured,'V',5)+'. Their difference is '+si(row.nodes[d.out]-row.measured,'V')+'.'
 const eh=88+wrap(ex,sw-4,14).length*20
 card(g,x,b2,side,eh);g.label(a,b2+33,'What the probe sees',16,D.ink,600)
 g.para(a,b2+62,sw,ex,14,20,D.quiet)
 return Math.max(b2+eh,foot+4)
}
function uiScalar(v,p){
 let input=String(v).trim()
 if(p.kind==='R')input=input.replace(/M(?:Ω|ohms?)?$/,'meg')
 return scalar(input.replace(/\s+(?=(?:meg|[kmunpfµμΩVHF]))/gi,''))
}
function designDeck(d){
 return d.parts.map(p=>{
   const display=editable(p)
   const use=Math.abs(scalar(display)/p.value-1)<1e-11?display:p.value.toString()
   return [p.ref,...p.nets,p.acOnly?'AC '+use:use].join(' ')+(p.kind==='C'&&!p.polar?' ; nonpolar':'')
 }).join('\n')+'\n.end'
}
