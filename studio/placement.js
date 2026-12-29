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
function adapt(design,seen,prior){
 const placed=Object.fromEntries(Object.entries(seen).filter(([,site])=>site))
 if(Object.entries(placed).every(([key,site])=>prior.map[key]===site))return prior
 if(provePlan(design,placed))return {...prior,map:{...placed}}
 return anchoredLayoutBG(design,placed,0,prior)
}
