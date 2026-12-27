// Draw only observed occupancy. No plan address is copied into an empty hole.
function contactMapE(w){
 const raw=reportedE(w)
 if(!raw)return null
 const r=w.report,g=r.graph,d=w.evidence.decoded
 const at=Object.fromEntries(Object.entries(g.leads).map(([k,h])=>[h,k]))
 return sockets.map(site=>{
    const lead=at[site],known=lead&&r.assignment?.status!=='unresolved'&&!g.unresolved?.[pinName(lead)]
    const key=known?lead:null,occupied=!!d.occupied[site],uncertain=d.uncertain.includes(site)
    const contact=occupied&&!uncertain&&key?g.status[key]?.state||'unknown':'unknown'
    const node=contact==='good'&&g.full?g.nodes[key]:null
    return {site,occupied,uncertain,lead:key,contact,node}
 })
}
function renderContactMapE(g,w,x,y,span){
 const t=inkE,map=contactMapE(w)
 if(!map)return y
 const selected=map.find(q=>q.lead===w.selected),dx=(span-37)/12,dy=clip(dx*.91,22,35),r=clip(dx*.32,5.9,10)
 const h=dy*5+59
 g.rect(x,y,span,h,t.pale,11)
 const refX=x+29+dx/2,refY=y+39+dy/2
 for(let j=0;j<12;j++){
    const u=refX+dx*j
    if(selected&&column(selected.site)===j+1)g.rect(u-dx*.445,y+35,dx*.89,dy*5+8,'#d5e9df',6)
    g.mid(u,y+21,j+1,12,t.soft,550,true)
 }
 for(let i=0;i<5;i++)g.mid(x+15,refY+i*dy,rows[i],13,t.soft,600,true)
 for(let q of map){
    const cx=refX+(column(q.site)-1)*dx,cy=refY+rowOf(q.site)*dy
    if(!q.occupied){
       g.circle(cx,cy,r*.6,'#ffffff','#879a99',1.2)
       continue
    }
    const c=q.contact==='good'?t.green:q.contact==='poor'?t.red:'#5a6074'
    g.circle(cx,cy,r,q.contact==='unknown'?t.white:c,c,1.3)
    if(q.contact==='unknown')g.mid(cx,cy,'?',12,c,600)
    else g.icon(q.contact==='good'?'check':'close',cx,cy,Math.min(14,r*1.45),t.white)
    if(q===selected)g.circle(cx,cy,r+3.2,'none',c,1.7)
 }
 let xx=x
 for(let [label,icon,c] of [['Good','check',t.green],['Poor','close',t.red],['Unknown','?','#5a6074']]){
    g.circle(xx+9,y+h+19,8,icon==='?'?t.white:c,c,1.2)
    if(icon==='?')g.mid(xx+9,y+h+19,'?',12,c,600)
    else g.icon(icon,xx+9,y+h+19,13,t.white)
    g.label(xx+24,y+h+24,label,13,t.soft,500)
    xx+=Math.min(span/3,121)
 }
 const status=selected?selected.lead+' at '+selected.site+' · '+selected.contact+' contact'+(selected.node!=null?' · conductor N'+selected.node:' · conductor unknown'):
    'No confirmed location for this lead. Empty rings show no stable lead.'
 return g.para(x,y+h+54,span,status,14,20,t.ink,4,550)+6
}
function evidencePartE(w,p){
 const raw=reportedE(w),r=w.report,known=raw&&r.assignment?.status!=='unresolved'&&!r.graph.unresolved?.[p.ref]
 const item=known?r.graph.parts[p.ref]:null
 if(!item||item.kind!==p.kind||(!finite(item.value)&&item.kind!=='W'))return null
 return {...p,value:item.kind==='W'?0:item.value}
}
function benchPartsE(g,w,x,y,span){
 const t=inkE
 let a=sectionE(g,x,y,span,'Part values')
 for(const p of w.d.parts){
    const q=evidencePartE(w,p)
    const diff=q&&Math.abs(q.value/p.value-1)>p.tol+1e-9
    const label=partValue(p)+' planned · '+(q?partValue(q)+' reported':'unknown')
    g.line(x,a,x+span,a,t.line)
    g.label(x,a+24,p.ref,14,t.ink,600)
    a=g.para(x+Math.min(span*.28,102),a+24,span-Math.min(span*.28,102),label,14,20,diff?t.amber:t.soft)+5
 }
 return a
}
