// A valid indication can exclude the printed value without excluding
// the tolerance band. Extend the frozen study only at these intersections.
// Keep a single value for each neighbor across all rows and all previews.
function pairTolerance(b,rows,answer=fxAnalyze(b,rows)){
 const result=pairStudy(b,rows,answer)
 result.normalAllowed=answer.groups.some(g=>!g.ref)
 if(result.screened)return result
 const bounds=[]
 for(const r of rows)if(r.part){
    const p=b.parts.find(p=>p.ref===r.part),[a,z]=fxLimits(p)
    if(p.value>=r.low&&p.value<=r.high)continue
    const l=Math.max(a,r.low),h=Math.min(z,r.high)
    if(l<=h)bounds.push([r.part,l,h])
 }
 if(!bounds.length)return result
 const list=passives(b.d)
 for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    const pair=[list[i],list[j]]
    const support=bounds.filter(([id])=>!pair.some(p=>p.ref===id))
    if(!support.length||pair.some(p=>!pairRanges(p,rows).length))continue
    for(const t of [.5,0,1]){
       const neighbors=Object.fromEntries(support.map(([id,l,h])=>[id,t===1?h:l+(h-l)*t]))
       const d=withValues(b.d,neighbors)
       try{
          const hit=pairWitness({...b,d,parts:fxParts(d).parts},rows,pair)
          if(hit){result.examples.push({...hit,neighbors});break}
       }catch{result.inconclusive++;break}
    }
 }
 return result
}
function pairContext(v,s,hit){
 const row=Object.entries(hit.neighbors||{}).map(([ref,n])=>ref+' at '+si(n,fxUnit(fxPart(v,ref)),4))
 return (s.normalAllowed?'<p class="fx-check">Ordinary tolerances also fit. No fault is required.</p>':'')+
    (row.length?'<p class="fx-near">'+esc('Within tolerance and the independent reading · '+row.join(', '))+'</p>':'')
}
