// Resolve the orientation the equivalence proof actually used. A physical lead
// number on a reversible part is not necessarily its netlist terminal number.
const mappingCacheE=new WeakMap()
function layoutNetsE(d,plan){
 const sig=JSON.stringify(plan),old=mappingCacheE.get(plan)
 if(old?.d===d&&old.sig===sig)return old.result
 requireBG(provePlan(d,plan),'The holes no longer describe the intended circuit.')
 const {jumpers,keys}=groupPins(d),uf=unionFind()
 for(const p of jumpers)uf.link(...pinsOf(p).map(k=>column(plan[k])))
 const nodes=Object.fromEntries(keys.map(k=>[k,uf.find(column(plan[k]))]))
 const nets=mapNets(d.parts,nodes),labels=new Map([...nets].map(([net,i])=>[i,net]))
 const result=Object.fromEntries(keys.map(k=>[k,labels.get(nodes[k])]))
 mappingCacheE.set(plan,{d,sig,result})
 return result
}
function netAtE(w,k,plan=w.plan.map){
 try{return layoutNetsE(w.d,plan)[k]||'?'}catch{return '?'}
}
function probePoints(w){
 requireBG(w.d.canSim&&!w.conflict&&!w.waitingE,'Use a consistent circuit with a grounded source and a distinct output.')
 if(w.readOnly||w.report){
    const status=benchFactsE(w)
    requireBG(status.current&&status.full&&status.matched&&status.netlist&&
       !['unknown','short','possible-short','occupancy','identity','polarity','contact','wiring'].includes(status.finding),
       'Unresolved physical observations. No probe positions are suggested.')
 }
 const source=w.d.parts.find(p=>p.kind==='V'),layout={...w.plan.map,...w.placed}
 const assignment=layoutNetsE(w.d,layout),occupied=new Set(Object.values(layout))
 const wanted=[source.nets[0],w.d.out,'0']
 requireBG(new Set(wanted).size===3,'Input, output and return must be distinct.')
 return wanted.map(net=>{
   const keys=w.plan.keys.filter(k=>assignment[k]===net)
   const site=keys.flatMap(k=>stripPins(column(layout[k]))).find(h=>!occupied.has(h))
   requireBG(site,'No free hole for '+net+'. Review a separate pickup.')
   occupied.add(site)
   return site
 })
}
function probeLabelsE(g,sites,camera,x,y,w,h){
 const placements=sites.map((site,i)=>({
    p:camera.point(camera.site(site,4.7)),text:['IN','OUT','0 V'][i]+' '+site,color:['#87421e','#184f86','#1c403b'][i]
 })).sort((a,b)=>a.p[0]-b.p[0])
 for(const [j,{p,text,color}] of placements.entries()){
   const left=x+w*(j+.5)/3,top=y+19
   if(p[0]<x||p[0]>x+w||p[1]<y||p[1]>y+h)continue
   g.line(left,top+11,p[0],p[1],'#ffffff',3.7)
   g.line(left,top+11,p[0],p[1],color,1.7,'4 3')
   g.circle(p[0],p[1],Math.max(5,camera.scale*1.44),'none',color,2.6)
   g.circle(p[0],p[1],3.4,color,'#ffffff',1.4)
   g.rect(left-36,top-13,72,26,color,6)
   g.mid(left,top-1,text,13,'#ffffff',600,true)
 }
}
