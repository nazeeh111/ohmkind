// Layout is advisory. The evidence graph below never consults the requested hole map.
const rows='ABCDE'
const sockets=Array.from({length:60},(_,i)=>rows[i%5]+(1+Math.floor(i/5)))
const column=h=>Number(h.slice(1))
const rowOf=h=>rows.indexOf(h[0])
const holeID=h=>sockets.indexOf(h)
const distance=(x,y)=>Math.hypot(column(x)-column(y),(rowOf(x)-rowOf(y))*.67)
const tagKey=(r,p)=>r+'.'+(1+p)
const pinsOf=p=>p.nets.map((n,i)=>tagKey(p.ref,i))
const pinName=k=>k.split('.')[0], pinNo=k=>+k.split('.')[1]-1
const stripPins=col=>[...rows].map(s=>s+col)
const printableNet=s=>s==='0'?'Return':s
function groupPins(design){
 const group=new Map(),nets=new Map(),jumpers=[]
 const ordered=design.parts.slice().sort((a,b)=>'RCLVE'.indexOf(a.kind)-'RCLVE'.indexOf(b.kind))
 for(const p of ordered)for(const [i,n] of p.nets.entries()){
    if(!nets.has(n))nets.set(n,[])
    nets.get(n).push(tagKey(p.ref,i))
 }
 const groups=[]
 for(const [n,pins] of nets){
   let extra=0
   while(pins.length+extra>5+4*extra)extra++
   const segments=extra+1
   for(let j=0;j<segments;j++){
      const g={id:groups.length,n,keys:[]};groups.push(g)
      if(j)g.keys.push(tagKey(jumpers.at(-1).ref,1))
      g.keys.push(...pins.splice(0,5-g.keys.length-(j<extra?1:0)))
      if(j<extra){
        const ref='W'+(jumpers.length+1)
        jumpers.push({ref,kind:'W',nets:[n,n],value:0,polar:false})
        g.keys.push(tagKey(ref,0))
      }
      for(const k of g.keys)group.set(k,g.id)
   }
 }
 requireBG(groups.length<=12,'Too many terminals. Fan-out needs '+groups.length+' strips including jumpers.')
 const pieces=[...ordered,...jumpers],keys=pieces.flatMap(pinsOf)
 return {groups,pieces,keys,group,jumpers}
}
function unionFind(){
 const edges=new Map()
 function find(x){while(edges.has(x))x=edges.get(x);return x}
 const link=(a,b)=>{a=find(a);b=find(b);if(a!==b)edges.set(b,a)}
 return {link,find}
}
const reversible=p=>['R','L'].includes(p.kind)||p.kind==='C'&&p.polar===false
function mapNets(parts,nodeOf){
 // Only passive, non-polarized ends may swap. Maintain a bijection of partitions.
 const ordered=parts.slice().sort((a,b)=>Number(reversible(a))-Number(reversible(b)))
 function visit(i,assign){
    if(i===ordered.length)return assign
    const p=ordered[i],nodes=pinsOf(p).map(k=>nodeOf[k])
    if(nodes.includes(undefined)||nodes.includes(null))return null
    const seqs=reversible(p)?[nodes,nodes.slice().reverse()]:[nodes]
    for(const perm of seqs){
       const next=new Map(assign)
       if(perm.every((val,j)=>{
          const n=p.nets[j]
          if(next.has(n))return next.get(n)===val
          if([...next.values()].includes(val))return false
          next.set(n,val);return true
       })){
         const match=visit(i+1,next);if(match)return match
       }
    }
    return null
 }
 return visit(0,new Map())
}
function provePlan(design,plan){
 const {keys,jumpers}=groupPins(design)
 if(!keys.every(k=>sockets.includes(plan[k]))||Object.keys(plan).length!==keys.length||new Set(Object.values(plan)).size!==keys.length)return false
 const uf=unionFind()
 for(const j of jumpers)uf.link(...pinsOf(j).map(k=>column(plan[k])))
 const nodes=Object.fromEntries(keys.map(k=>[k,uf.find(column(plan[k]))]))
 const map=mapNets(design.parts,nodes)
 return !!map&&jumpers.every(j=>pinsOf(j).every(k=>nodes[k]===map.get(j.nets[0])))
}
function planLayout(design,anchors={},variant=0){
 const {groups,pieces,keys,group,jumpers}=groupPins(design)
 requireBG(Object.keys(anchors).every(k=>keys.includes(k)&&sockets.includes(anchors[k])),'Unsupported lead or address.')
 requireBG(new Set(Object.values(anchors)).size===Object.keys(anchors).length,'Two leads cannot share a socket.')
 const pinned=new Map(),blocks=new Map()
 for(const [k,h] of Object.entries(anchors)){
   let g=group.get(k),c=column(h)
   requireBG(!pinned.has(g)||pinned.get(g)===c,'This separates two leads that must share a strip.')
   requireBG(!blocks.has(c)||blocks.get(c)===g,'This strip already carries a different signal.')
   pinned.set(g,c);blocks.set(c,g)
 }
 const links=pieces.flatMap(p=>p.nets.length===4?[[0,1],[2,3]].map(pair=>pair.map(i=>group.get(tagKey(p.ref,i)))):[pinsOf(p).map(k=>group.get(k))])
 const score=columns=>{
    let span=Math.max(...columns)-Math.min(...columns)
    const mid=variant?8:6.5
    let cost=span*.35+Math.abs(columns.reduce((a,b)=>a+b,0)/columns.length-mid)*.16
    links.forEach(([a,b],i)=>{
      const d=Math.abs(columns[a]-columns[b])
      cost+=d*(pieces[i]?.kind==='V'?.25:1)
      if(!variant&&groups.length<=5&&d===1)cost+=pieces[i]?.kind==='V'?3:6
      for(let [u,v] of links.slice(0,i)){
         const [l,r]=[columns[a],columns[b]].sort((x,y)=>x-y)
         if((columns[u]>l&&columns[u]<r)!==(columns[v]>l&&columns[v]<r)&&![a,b].includes(u)&&![a,b].includes(v))cost+=2
      }
    })
    const hot=pieces.find(p=>p.kind==='V'),sense=groups.find(g=>g.n===design.out)
    if(hot&&sense&&Math.abs(columns[group.get(tagKey(hot.ref,0))]-columns[sense.id])===1)cost+=.65
    return cost
 }
 const open=groups.map(g=>g.id).filter(i=>!pinned.has(i))
 const free=Array.from({length:12},(_,i)=>i+1).filter(c=>!blocks.has(c))
 const center=pinned.size?[...pinned.values()].reduce((a,b)=>a+b)/pinned.size:variant?8.5:6.5
 free.sort((a,b)=>Math.abs(a-center)-Math.abs(b-center)||a-b)
 let cols=groups.map(g=>pinned.get(g.id)??free[open.indexOf(g.id)])
 let cost=score(cols)
 // Deterministic local search. Keep held columns fixed and try permutations plus vacant columns.
 for(let round=0;round<12;round++){
   let best=cost,move=null
   for(let i of open)for(let pos of free){
     let trial=cols.slice(),j=trial.indexOf(pos)
     if(j>=0)trial[j]=trial[i]
     trial[i]=pos
     const value=score(trial)
     if(value<best-1e-8){best=value;move=trial}
   }
   if(!move)break
   cols=move;cost=best
 }
 if(!pinned.size){
    const lo=Math.min(...cols),hi=Math.max(...cols)
    const left=1+Math.floor((12-(hi-lo+1))/2)
    cols=cols.map(x=>variant?left+hi-x:left+x-lo)
    if(!variant&&cols[0]>cols[1])cols=cols.map(x=>13-x)
    cost=score(cols)
 }
 const map={...anchors},used=new Set(Object.values(map))
 const preferences=variant?['D','B','E','A','C']:['B','D','A','E','C']
 for(let q of pieces){
   const ks=pinsOf(q)
   const want=q.kind==='V'?['A','E','C','B','D']:q.kind==='W'?['E','C','A','B','D']:preferences
   let common=want.find(r=>ks.every(k=>map[k]?map[k][0]===r:!used.has(r+cols[group.get(k)])))
   for(const k of ks){
      if(map[k])continue
      const c=cols[group.get(k)],row=common&&!used.has(common+c)?common:want.find(r=>!used.has(r+c))
      requireBG(row,'No free socket on strip '+c)
      map[k]=row+c;used.add(map[k])
   }
 }
 requireBG(provePlan(design,map),'Plan did not reproduce the requested netlist.')
 return {map,pieces,keys,jumpers,score:cost,span:Math.max(...cols)-Math.min(...cols)+1}
}
// Preserve a valid electrically equivalent variant including flipped non-polar passives.
function adapt(design,seen,prior){
 const filled=Object.fromEntries(Object.entries(seen).filter(([,h])=>h))
 if(provePlan(design,filled))return {...prior,map:{...filled}}
 const possible=design.parts.filter(p=>reversible(p)&&pinsOf(p).some(k=>filled[k]))
 const attempt=(anchors)=>{
   const candidates=[prior.map,anchors]
   if(Object.entries(anchors).every(([k,h])=>prior.map[k]===h))return prior
   return planLayout(design,anchors)
 }
 try{return attempt(filled)}catch(e){
    // Limit backtracking for large imports. The full partition proof above has no such orientation limit.
    for(let mask=1;mask<(1<<Math.min(7,possible.length));mask++){
      const a={...filled},swap=[]
      possible.slice(0,7).forEach((p,i)=>{
        if(mask&(1<<i)){
           let [x,y]=pinsOf(p),u=a[x],v=a[y];delete a[x];delete a[y]
           if(u)a[y]=u;if(v)a[x]=v;swap.push([x,y])
        }
      })
      try{let r=planLayout(design,a);for(const [x,y] of swap)[r.map[x],r.map[y]]=[r.map[y],r.map[x]]
          if(provePlan(design,r.map))return r}catch{}
    }
    throw e
 }
}
