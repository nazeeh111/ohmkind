// Preserve fixed terminals, allowing only a declared reversible two-pin
// part to turn around. A placed lead chooses one of two logical strip
// groups. Pins sharing a column must choose the same group, pins in
// different columns must choose different groups. Solve those pairwise
// constraints before asking the existing planner to place the loose pins.
function anchoredLayoutBG(design,anchors,variant=0,prior=null){
 const {pieces,group,keys}=groupPins(design)
 const entries=Object.entries(anchors)
 requireBG(entries.every(([pin,site])=>keys.includes(pin)&&sockets.includes(site)),'Unsupported lead or address.')
 requireBG(new Set(Object.values(anchors)).size===entries.length,'Two leads cannot share a socket.')
 if(!entries.length)return planLayout(design,{},variant)
 const ids=new Map(pieces.map((p,i)=>[p.ref,i]))
 const leads=entries.map(([pin,site])=>{
    const j=ids.get(pinName(pin)),part=pieces[j],reverse=reversible(part)
    const other=reverse?tagKey(part.ref,1-pinNo(pin)):pin
    return {j,col:column(site),groups:[group.get(pin),group.get(other)]}
 })
 // Literal 2*i + direction represents a particular orientation. If a
 // pair of literals conflicts, each implies the complement of the other.
 const edges=Array.from({length:2*pieces.length},()=>[])
 for(let i=0;i<leads.length;i++){
    const a=leads[i]
    for(let j=0;j<i;j++){
       const b=leads[j]
       for(let x=0;x<2;x++)for(let y=0;y<2;y++){
          if((a.col===b.col)===(a.groups[x]===b.groups[y]))continue
          const p=2*a.j+x,q=2*b.j+y
          edges[p].push(q^1);edges[q].push(p^1)
       }
    }
 }
 const fixed=new Int8Array(pieces.length).fill(-1)
 function tryDirection(index,value){
    const next=fixed.slice(),stack=[2*index+value]
    while(stack.length){
       const code=stack.pop(),j=code>>1,d=code&1
       if(next[j]===d)continue
       if(next[j]!==-1||d&&!reversible(pieces[j]))return false
       next[j]=d
       for(const k of edges[code])stack.push(k)
    }
    fixed.set(next);return true
 }
 let assignment=null
 if(prior&&provePlan(design,prior.map))assignment=layoutNetsE(design,prior.map)
 const conflict='These positions put different signals on one strip or separate leads that must share it.'
 for(const [i,p] of pieces.entries())if(!reversible(p))requireBG(tryDirection(i,0),conflict)
 for(const [i,p] of pieces.entries()){
    if(fixed[i]!==-1)continue
    const flip=assignment&&assignment[tagKey(p.ref,0)]===p.nets[1]?1:0
    requireBG(tryDirection(i,flip)||tryDirection(i,flip^1),conflict)
 }
 const inverse=key=>{
    const ref=pinName(key)
    return fixed[ids.get(ref)]===1?tagKey(ref,1-pinNo(key)):key
 }
 const logical=Object.fromEntries(entries.map(([key,site])=>[inverse(key),site]))
 const proposal=planLayout(design,logical,variant)
 const map=Object.fromEntries(keys.map(k=>[k,proposal.map[inverse(k)]]))
 requireBG(entries.every(([k,h])=>map[k]===h)&&provePlan(design,map),conflict)
 return {...proposal,map}
}
// Screen a free hole against the projected paths of other parts and
// jumpers. Use the board pitch for distance, not the illustration scale.
// The 1.45 mm planning margin is also used by the layout comparison. No
// package dimensions, tip size or allowable clearances are inferred.
function spanScreenBG(w,layout){
 const sx=w.surface==='mini'?2.54:5.08
 const xy=h=>[column(h)*sx,rowOf(h)*2.54]
 const edges=w.plan.pieces.filter(p=>['R','C','L','W'].includes(p.kind)).map(p=>{
    const [a,b]=pinsOf(p),[x,y]=xy(layout[a]),[u,v]=xy(layout[b])
    return {x,y,dx:u-x,dy:v-y,n:(u-x)**2+(v-y)**2}
 })
 return h=>{
   const [x,y]=xy(h)
   return edges.some(e=>{
      if(!e.n)return true
      const t=((x-e.x)*e.dx+(y-e.y)*e.dy)/e.n
      return t>0&&t<1&&Math.hypot(x-e.x-t*e.dx,y-e.y-t*e.dy)<1.45
   })
 }
}
function adapt(design,seen,prior){
 const placed=Object.fromEntries(Object.entries(seen).filter(([,site])=>site))
 if(Object.entries(placed).every(([key,site])=>prior.map[key]===site))return prior
 if(provePlan(design,placed))return {...prior,map:{...placed}}
 // Moving within a strip does not require new columns. In particular,
 // keep the wider pitch chosen for an axial resistor on a mini board.
 const fixed=Object.entries(placed)
 if(fixed.every(([pin,h])=>sockets.includes(h)&&prior.map[pin]&&column(prior.map[pin])===column(h))&&
    new Set(Object.values(placed)).size===fixed.length){
    const map={...prior.map}
    for(const [pin,h] of fixed){
       if(map[pin]===h)continue
       const displaced=prior.keys.find(k=>map[k]===h)
       if(displaced)map[displaced]=map[pin]
       map[pin]=h
    }
    for(const [pin,h] of fixed){
       if(prior.map[pin]===h)continue
       const p=prior.pieces.find(part=>part.ref===pinName(pin))
       if(!['C','R','L','W'].includes(p.kind))continue
       const k=tagKey(p.ref,1-pinNo(pin))
       if(placed[k]||map[k][0]!==prior.map[pin][0])continue
       const aligned=h[0]+column(map[k])
       const other=prior.keys.find(t=>map[t]===aligned)
       if(!other){map[k]=aligned;continue}
       // A free two-lead part can change rows if neither end is anchored.
       // Keep both bodies straight, without changing either strip.
       const displaced=prior.pieces.find(q=>q.ref===pinName(other))
       if(!['C','R','L','W'].includes(displaced.kind)||pinsOf(displaced).some(t=>placed[t]))continue
       const end=tagKey(displaced.ref,1-pinNo(other))
       const spare=map[k][0]+column(map[end])
       if(map[end][0]!==aligned[0]||Object.values(map).includes(spare))continue
       map[other]=map[k];map[k]=aligned;map[end]=spare
    }
    if(provePlan(design,map)&&fixed.every(([k,h])=>map[k]===h))return {...prior,map}
 }
 return anchoredLayoutBG(design,placed,0,prior)
}
